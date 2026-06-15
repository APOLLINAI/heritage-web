// ============================================================
// js/pages/home.js
// Description : Page d'accueil publique.
// Affiche les pays puis les pôles de chaque pays.
// ============================================================

const PageHome = (() => {

  async function render() {
    Router.showLoading('Chargement des pôles...');
    try {
      const arborescence = await PolesService.getArborescence();
      Router.render(_buildHtml(arborescence));
      _bindEvents();
    } catch (err) {
      console.error('[PageHome]', err);
      Router.render(`<div class="alert alert-error">Erreur de chargement. ${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml(arborescence) {
    if (!arborescence || arborescence.length === 0) {
      return Helpers.emptyStateHtml('🏫', 'Aucun contenu disponible', 'Revenez bientôt.');
    }

    const paysBlocs = arborescence.map(pays => {
      const polesHtml = (pays.poles || []).map(pole => `
        <div class="pole-card card" data-pole-id="${pole.id}" role="button" tabindex="0"
             aria-label="Pôle ${Security.escapeHtml(pole.nom)}">
          <div class="pole-icon" style="background:${Security.escapeHtml(pole.couleur)}22">
            ${Security.escapeHtml(pole.emoji || '🏫')}
          </div>
          <h3 class="pole-title">${Security.escapeHtml(pole.nom)}</h3>
          <p class="pole-desc">${Security.escapeHtml(pole.description || '')}</p>
          <div class="pole-meta">
            <span>${pole.nb_filieres || 0} filière(s)</span>
            <span class="sep">·</span>
            <span>${pole.nb_epreuves || 0} épreuve(s)</span>
          </div>
        </div>`).join('');

      return `
        <section class="pays-section">
          <div class="pays-header">
            <span class="pays-flag">${Security.escapeHtml(pays.emoji || '')}</span>
            <h2 class="pays-nom">${Security.escapeHtml(pays.nom)}</h2>
            <span class="badge badge-blue">${(pays.poles || []).length} pôle(s)</span>
          </div>
          <div class="grid-3">${polesHtml || '<p class="text-muted">Aucun pôle actif.</p>'}</div>
        </section>`;
    }).join('');

    return `
      <div class="hero-banner">
        <div class="hero-content">
          <div class="hero-eyebrow">Bibliothèque des épreuves</div>
          <h1 class="hero-title">ESGIS — Examens passés</h1>
          <p class="hero-sub">Retrouvez toutes les épreuves classées par pôle, filière et année d'étude.</p>
        </div>
      </div>
      <div class="home-content">
        <h2 class="section-title">Choisissez votre pôle</h2>
        <p class="section-sub">Togo · Bénin · Gabon</p>
        ${paysBlocs}
      </div>`;
  }

  function _bindEvents() {
    // Navigation vers un pôle au clic ou à la touche Entrée
    document.querySelectorAll('.pole-card[data-pole-id]').forEach(card => {
      const navigate = () => Router.navigate(`pole/${card.dataset.poleId}`);
      card.addEventListener('click', navigate);
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') navigate(); });
    });
  }

  return { render };
})();


// ============================================================
// js/pages/pole.js
// Description : Page d'un pôle — affiche ses filières.
// ============================================================

const PagePole = (() => {

  async function render({ id }) {
    if (!id || !Security.isValidUUID(id)) { Router.navigate('home'); return; }

    Router.showLoading();
    try {
      const [pole, filieres] = await Promise.all([
        PolesService.getById(id),
        FilieresService.getByPole(id)
      ]);
      if (!pole) { Router.navigate('home'); return; }
      Router.render(_buildHtml(pole, filieres));
      _bindEvents(filieres);
    } catch (err) {
      console.error('[PagePole]', err);
      Router.render(`<div class="alert alert-error">Erreur. ${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml(pole, filieres) {
    const filieresHtml = filieres.length === 0
      ? Helpers.emptyStateHtml('📂', 'Aucune filière', 'Ce pôle ne contient pas encore de filières.')
      : filieres.map(f => `
          <div class="filiere-row" data-filiere-id="${f.id}" role="button" tabindex="0">
            <div class="filiere-info">
              <div class="filiere-icon">📖</div>
              <div>
                <div class="filiere-name">${Security.escapeHtml(f.nom)}</div>
                <div class="filiere-sub">${Security.escapeHtml(f.description || '')}</div>
              </div>
            </div>
            <span class="chevron">›</span>
          </div>`).join('');

    return `
      <div class="back-link" data-nav="home">‹ Tous les pôles</div>
      <div class="page-header">
        <div class="page-header-icon" style="background:${Security.escapeHtml(pole.couleur)}22">
          ${Security.escapeHtml(pole.emoji || '🏫')}
        </div>
        <div>
          <div class="page-eyebrow">
            ${Security.escapeHtml(pole.pays?.emoji || '')} ${Security.escapeHtml(pole.pays?.nom || '')}
          </div>
          <h1 class="page-title">${Security.escapeHtml(pole.nom)}</h1>
          <p class="page-sub">${Security.escapeHtml(pole.description || '')}</p>
        </div>
      </div>
      <h2 class="section-title">Filières disponibles</h2>
      <div class="filieres-list">${filieresHtml}</div>`;
  }

  function _bindEvents(filieres) {
    document.querySelector('[data-nav="home"]')
      ?.addEventListener('click', () => Router.navigate('home'));

    document.querySelectorAll('.filiere-row[data-filiere-id]').forEach(row => {
      const go = () => Router.navigate(`filiere/${row.dataset.filiereId}`);
      row.addEventListener('click', go);
      row.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  }

  return { render };
})();


// ============================================================
// js/pages/filiere.js
// Description : Page d'une filière — affiche ses épreuves
// avec filtres par année et session.
// ============================================================

const PageFiliere = (() => {

  // Garde l'état des filtres en mémoire lors de la navigation
  let _filters = { query: '', annee: '', session: '' };
  let _filiere  = null;
  let _allEpreuves = [];

  async function render({ id }) {
    if (!id || !Security.isValidUUID(id)) { Router.navigate('home'); return; }

    Router.showLoading();
    try {
      _filiere = await FilieresService.getById(id);
      if (!_filiere) { Router.navigate('home'); return; }

      _allEpreuves = await EpreuvesService.getByFiliere(id);
      Router.render(_buildHtml());
      _bindEvents();
    } catch (err) {
      console.error('[PageFiliere]', err);
      Router.render(`<div class="alert alert-error">Erreur. ${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml() {
    const filtered = _applyFilters(_allEpreuves);
    const pole     = _filiere.pole || {};
    const pays     = pole.pays    || {};

    const epreuvesHtml = filtered.length === 0
      ? Helpers.emptyStateHtml('🔍', 'Aucune épreuve trouvée', 'Modifiez les filtres ou revenez plus tard.')
      : filtered.map(ep => `
          <div class="epreuve-card">
            <div class="epreuve-header">
              <div>
                <div class="epreuve-title">${Security.escapeHtml(ep.titre)}</div>
                <div class="epreuve-matiere">${Security.escapeHtml(ep.matiere)}</div>
              </div>
              <span class="badge ${Helpers.classBadgeAnnee(ep.annee_etude)}">${Helpers.labelAnnee(ep.annee_etude)}</span>
            </div>
            <div class="epreuve-tags">
              <span class="badge badge-blue">${Security.escapeHtml(ep.session)}</span>
              <span class="badge badge-neutral">${Security.escapeHtml(ep.annee_academique)}</span>
              ${ep.fichier_taille ? `<span class="badge badge-neutral">${Helpers.formatFileSize(ep.fichier_taille)}</span>` : ''}
            </div>
            <div class="epreuve-footer">
              <span class="epreuve-date">Ajouté le ${Helpers.formatDate(ep.created_at)}</span>
              <div class="epreuve-actions">
                ${ep.fichier_url
                  ? `<a href="${Security.escapeHtml(ep.fichier_url)}" target="_blank" rel="noopener noreferrer"
                        class="btn btn-secondary btn-sm">👁 Consulter</a>
                     <a href="${Security.escapeHtml(ep.fichier_url)}" download="${Security.escapeHtml(ep.fichier_nom || 'epreuve.pdf')}"
                        class="btn btn-primary btn-sm">⬇ Télécharger</a>`
                  : `<span class="text-muted text-sm">Fichier non disponible</span>`}
              </div>
            </div>
          </div>`).join('');

    return `
      <div class="breadcrumb">
        <span class="bc-link" data-nav="home">${Security.escapeHtml(pays.emoji || '')} ${Security.escapeHtml(pays.nom || '')}</span>
        <span class="bc-sep">›</span>
        <span class="bc-link" data-nav="pole/${pole.id}">${Security.escapeHtml(pole.nom || '')}</span>
        <span class="bc-sep">›</span>
        <span>${Security.escapeHtml(_filiere.nom)}</span>
      </div>

      <div class="page-header">
        <h1 class="page-title">${Security.escapeHtml(_filiere.nom)}</h1>
        <p class="page-sub">${Security.escapeHtml(_filiere.description || '')}</p>
      </div>

      <div class="search-bar">
        <div class="search-input-wrap">
          <span class="search-icon">🔍</span>
          <input id="filter-query" class="input" placeholder="Rechercher une épreuve..."
                 value="${Security.escapeHtml(_filters.query)}" autocomplete="off"/>
        </div>
        <select id="filter-annee" class="input input-select">
          <option value="">Toutes les années</option>
          ${ANNEES_ETUDE.map(a =>
            `<option value="${a.value}" ${_filters.annee == a.value ? 'selected' : ''}>${Security.escapeHtml(a.label)}</option>`
          ).join('')}
        </select>
        <select id="filter-session" class="input input-select">
          <option value="">Toutes sessions</option>
          ${SESSIONS.map(s =>
            `<option value="${s}" ${_filters.session === s ? 'selected' : ''}>${Security.escapeHtml(s)}</option>`
          ).join('')}
        </select>
      </div>

      <div class="result-count">${filtered.length} épreuve(s) trouvée(s)</div>
      <div class="epreuves-grid" id="epreuves-list">${epreuvesHtml}</div>`;
  }

  function _applyFilters(list) {
    return list.filter(ep => {
      const q = _filters.query.toLowerCase();
      const matchQuery   = !q || ep.titre.toLowerCase().includes(q) || ep.matiere.toLowerCase().includes(q);
      const matchAnnee   = !_filters.annee   || ep.annee_etude == _filters.annee;
      const matchSession = !_filters.session || ep.session === _filters.session;
      return matchQuery && matchAnnee && matchSession;
    });
  }

  // Re-render seulement la liste (sans recharger depuis Supabase)
  function _refreshList() {
    const listEl = document.getElementById('epreuves-list');
    const countEl = document.querySelector('.result-count');
    const filtered = _applyFilters(_allEpreuves);
    if (listEl) {
      listEl.innerHTML = filtered.length === 0
        ? Helpers.emptyStateHtml('🔍', 'Aucune épreuve trouvée', 'Modifiez les filtres.')
        : filtered.map(ep => `
            <div class="epreuve-card">
              <div class="epreuve-header">
                <div>
                  <div class="epreuve-title">${Security.escapeHtml(ep.titre)}</div>
                  <div class="epreuve-matiere">${Security.escapeHtml(ep.matiere)}</div>
                </div>
                <span class="badge ${Helpers.classBadgeAnnee(ep.annee_etude)}">${Helpers.labelAnnee(ep.annee_etude)}</span>
              </div>
              <div class="epreuve-tags">
                <span class="badge badge-blue">${Security.escapeHtml(ep.session)}</span>
                <span class="badge badge-neutral">${Security.escapeHtml(ep.annee_academique)}</span>
                ${ep.fichier_taille ? `<span class="badge badge-neutral">${Helpers.formatFileSize(ep.fichier_taille)}</span>` : ''}
              </div>
              <div class="epreuve-footer">
                <span class="epreuve-date">Ajouté le ${Helpers.formatDate(ep.created_at)}</span>
                <div class="epreuve-actions">
                  ${ep.fichier_url
                    ? `<a href="${Security.escapeHtml(ep.fichier_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">👁 Consulter</a>
                       <a href="${Security.escapeHtml(ep.fichier_url)}" download class="btn btn-primary btn-sm">⬇ Télécharger</a>`
                    : '<span class="text-muted text-sm">Non disponible</span>'}
                </div>
              </div>
            </div>`).join('');
    }
    if (countEl) countEl.textContent = `${filtered.length} épreuve(s) trouvée(s)`;
  }

  function _bindEvents() {
    // Breadcrumb navigation
    document.querySelectorAll('.bc-link[data-nav]').forEach(el => {
      el.addEventListener('click', () => Router.navigate(el.dataset.nav));
    });

    // Filtres avec debounce sur la recherche
    const debouncedRefresh = Helpers.debounce(() => _refreshList(), 300);

    document.getElementById('filter-query')?.addEventListener('input', e => {
      _filters.query = e.target.value;
      debouncedRefresh();
    });
    document.getElementById('filter-annee')?.addEventListener('change', e => {
      _filters.annee = e.target.value;
      _refreshList();
    });
    document.getElementById('filter-session')?.addEventListener('change', e => {
      _filters.session = e.target.value;
      _refreshList();
    });
  }

  return { render };
})();
