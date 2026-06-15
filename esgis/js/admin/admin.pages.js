// ============================================================
// js/admin/login.js
// Description : Page de connexion de l'espace admin.
// ============================================================

const PageLogin = (() => {

  function render() {
    // Affiche directement dans le body (pas dans le router)
    document.getElementById('app').innerHTML = `
      <div class="login-screen">
        <div class="login-card">
          <div class="login-logo">E</div>
          <h1 class="login-title">Espace Administrateur</h1>
          <p class="login-sub">ESGIS — Gestion des épreuves</p>
          <div id="login-error" class="alert alert-error" style="display:none"></div>
          <form id="login-form" class="login-form" novalidate autocomplete="off">
            <div class="field">
              <label for="login-email">Email administrateur</label>
              <input id="login-email" class="input" type="email" required
                     placeholder="admin@esgis.tg" autocomplete="username"/>
            </div>
            <div class="field">
              <label for="login-password">Mot de passe</label>
              <input id="login-password" class="input" type="password" required
                     placeholder="••••••••" autocomplete="current-password"/>
            </div>
            <button type="submit" class="btn btn-primary w-full btn-submit" id="login-btn">
              Se connecter
            </button>
          </form>
          <p class="login-back">
            <a href="index.html">‹ Retour au site étudiant</a>
          </p>
        </div>
      </div>`;

    _bindEvents();
  }

  function _bindEvents() {
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email    = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const btn      = document.getElementById('login-btn');
      const errEl    = document.getElementById('login-error');

      // État de chargement
      btn.disabled   = true;
      btn.textContent = 'Connexion en cours…';
      errEl.style.display = 'none';

      const result = await AuthService.login(email, password);

      if (result.success) {
        // Redirige vers le dashboard selon le rôle
        AdminApp.init(result.admin);
      } else {
        errEl.textContent   = result.error;
        errEl.style.display = 'flex';
        btn.disabled        = false;
        btn.textContent     = 'Se connecter';
      }
    });
  }

  return { render };
})();


// ============================================================
// js/admin/dashboard.js
// Description : Tableau de bord selon le rôle de l'admin.
// Super admin : stats globales. Admin pôle : stats de son pôle.
// ============================================================

const PageDashboard = (() => {

  async function render(admin) {
    Router.showLoading('Chargement du tableau de bord…');
    try {
      const stats = AuthService.isSuperAdmin(admin)
        ? await db.rpc('get_stats_super_admin').then(r => { if (r.error) throw r.error; return r.data; })
        : await db.rpc('get_stats_admin_pole').then(r => { if (r.error) throw r.error; return r.data; });

      Router.render(_buildHtml(admin, stats));
      _bindNavEvents();
    } catch (err) {
      Router.render(`<div class="alert alert-error">Erreur tableau de bord : ${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml(admin, stats) {
    const isSA = AuthService.isSuperAdmin(admin);

    // Cartes de statistiques
    const statCards = isSA
      ? [
          { val: stats.total_pays,     label: 'Pays',      icon: '🌍', nav: 'pays'     },
          { val: stats.total_poles,    label: 'Pôles',     icon: '🏫', nav: 'poles'    },
          { val: stats.total_filieres, label: 'Filières',  icon: '📚', nav: 'filieres' },
          { val: stats.total_epreuves, label: 'Épreuves',  icon: '📄', nav: 'epreuves' },
        ]
      : [
          { val: stats.total_filieres, label: 'Filières de mon pôle',  icon: '📚' },
          { val: stats.total_epreuves, label: 'Épreuves de mon pôle',  icon: '📄' },
        ];

    const statCardsHtml = statCards.map(s => `
      <div class="stat-card ${s.nav ? 'stat-card-link' : ''}" ${s.nav ? `data-admin-nav="${s.nav}"` : ''}>
        <div class="stat-icon">${s.icon}</div>
        <div class="stat-value">${s.val ?? 0}</div>
        <div class="stat-label">${Security.escapeHtml(s.label)}</div>
      </div>`).join('');

    const recentHtml = (stats.epreuves_recentes || []).map(ep => `
      <tr>
        <td>${Security.escapeHtml(Helpers.truncate(ep.titre, 50))}</td>
        <td>${Security.escapeHtml(ep.filiere || '—')}</td>
        ${isSA ? `<td>${Security.escapeHtml(ep.pole || '—')}</td>` : ''}
        <td><span class="badge ${Helpers.classBadgeAnnee(ep.annee_etude)}">${Helpers.labelAnnee(ep.annee_etude)}</span></td>
        <td>${Helpers.formatDate(ep.created_at)}</td>
      </tr>`).join('');

    const poleBadge = !isSA && stats.pole
      ? `<div class="pole-badge-admin">
           <span>${Security.escapeHtml(stats.pole.emoji || '🏫')}</span>
           <span>${Security.escapeHtml(stats.pole.nom)}</span>
         </div>`
      : '';

    return `
      <div class="dashboard-header">
        <div>
          <h1 class="page-title">Tableau de bord</h1>
          <p class="page-sub">Bienvenue, ${Security.escapeHtml(admin.nom)} ${poleBadge}</p>
        </div>
      </div>
      <div class="stat-row">${statCardsHtml}</div>
      ${(stats.epreuves_recentes || []).length > 0 ? `
        <div class="card">
          <h2 class="section-title-sm">Épreuves récentes</h2>
          <div class="table-wrap">
            <table>
              <thead><tr>
                <th>Titre</th><th>Filière</th>
                ${isSA ? '<th>Pôle</th>' : ''}
                <th>Année</th><th>Date</th>
              </tr></thead>
              <tbody>${recentHtml}</tbody>
            </table>
          </div>
        </div>` : ''}`;
  }

  function _bindNavEvents() {
    document.querySelectorAll('[data-admin-nav]').forEach(el => {
      el.addEventListener('click', () => AdminApp.navigate(el.dataset.adminNav));
    });
  }

  return { render };
})();


// ============================================================
// js/admin/epreuves.admin.js
// Description : Gestion des épreuves.
// - super_admin : voit tout, filtre par pôle/filière
// - admin_pole  : voit uniquement son pôle, ajoute/supprime
// ============================================================

const PageEpreuvesAdmin = (() => {

  let _admin     = null;
  let _epreuves  = [];
  let _filieres  = [];
  let _poleId    = null;

  async function render(admin) {
    _admin  = admin;
    _poleId = admin.pole?.id || null;
    Router.showLoading('Chargement des épreuves…');
    try {
      if (AuthService.isSuperAdmin(admin)) {
        // Super admin : charge toutes les épreuves via search sans filtre
        _epreuves = await EpreuvesService.search({});
        // Toutes les filières pour le filtre
        const { data } = await db.from('filieres').select('id, nom, pole:pole_id(id, nom)').eq('actif', true).order('nom');
        _filieres = data || [];
      } else {
        // Admin pôle : seulement son pôle
        _filieres = await FilieresService.getByPole(_poleId);
        _epreuves = await EpreuvesService.search({ pole_id: _poleId });
      }
      Router.render(_buildHtml());
      _bindEvents();
    } catch (err) {
      Router.render(`<div class="alert alert-error">${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml() {
    const rows = _epreuves.map(ep => `
      <tr>
        <td>
          <div class="font-500">${Security.escapeHtml(Helpers.truncate(ep.titre, 55))}</div>
          <div class="text-xs text-muted">${Security.escapeHtml(ep.matiere)}</div>
        </td>
        <td>${Security.escapeHtml(ep.filiere_nom || '—')}</td>
        ${AuthService.isSuperAdmin(_admin) ? `<td>${Security.escapeHtml(ep.pole_nom || '—')}</td>` : ''}
        <td><span class="badge ${Helpers.classBadgeAnnee(ep.annee_etude)}">${Helpers.labelAnnee(ep.annee_etude)}</span></td>
        <td><span class="badge badge-blue">${Security.escapeHtml(ep.session)}</span></td>
        <td>${Security.escapeHtml(ep.annee_academique)}</td>
        <td>${ep.fichier_url
          ? `<a href="${Security.escapeHtml(ep.fichier_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">📄</a>`
          : '<span class="text-muted">—</span>'}</td>
        <td class="actions-cell">
          <button class="btn btn-danger btn-sm btn-delete-ep" data-id="${ep.id}"
                  data-titre="${Security.escapeHtml(ep.titre)}">🗑</button>
        </td>
      </tr>`).join('');

    const emptyRow = `<tr><td colspan="8" class="text-center text-muted" style="padding:32px">Aucune épreuve trouvée</td></tr>`;

    return `
      <div class="flex-between mb-24">
        <div>
          <h1 class="page-title">Épreuves</h1>
          <p class="page-sub">${_epreuves.length} document(s) au total</p>
        </div>
        <button class="btn btn-primary" id="btn-add-epreuve">+ Ajouter une épreuve</button>
      </div>

      <div class="card" style="padding:0;overflow:hidden">
        <div class="table-wrap">
          <table>
            <thead><tr>
              <th>Titre / Matière</th><th>Filière</th>
              ${AuthService.isSuperAdmin(_admin) ? '<th>Pôle</th>' : ''}
              <th>Année</th><th>Session</th><th>Année acad.</th><th>Fichier</th><th>Actions</th>
            </tr></thead>
            <tbody>${_epreuves.length ? rows : emptyRow}</tbody>
          </table>
        </div>
      </div>`;
  }

  function _bindEvents() {
    document.getElementById('btn-add-epreuve')?.addEventListener('click', _openAddModal);

    document.querySelectorAll('.btn-delete-ep').forEach(btn => {
      btn.addEventListener('click', async () => {
        const confirmed = await Confirm.deleteConfirm(btn.dataset.titre);
        if (!confirmed) return;
        try {
          await EpreuvesService.remove(btn.dataset.id);
          Toast.success('Épreuve supprimée');
          await render(_admin); // recharge
        } catch (err) {
          Toast.error('Erreur : ' + err.message);
        }
      });
    });
  }

  function _openAddModal() {
    // Construit les options filières (groupées par pôle si super_admin)
    let filiereOptions = '';
    if (AuthService.isSuperAdmin(_admin)) {
      // Groupe par pôle
      const byPole = {};
      _filieres.forEach(f => {
        const pNom = f.pole?.nom || 'Autre';
        if (!byPole[pNom]) byPole[pNom] = [];
        byPole[pNom].push(f);
      });
      filiereOptions = Object.entries(byPole).map(([pNom, items]) =>
        `<optgroup label="${Security.escapeHtml(pNom)}">
          ${items.map(f => `<option value="${f.id}">${Security.escapeHtml(f.nom)}</option>`).join('')}
        </optgroup>`
      ).join('');
    } else {
      filiereOptions = _filieres.map(f =>
        `<option value="${f.id}">${Security.escapeHtml(f.nom)}</option>`
      ).join('');
    }

    const anneesOptions = ANNEES_ETUDE.map(a =>
      `<option value="${a.value}">${Security.escapeHtml(a.label)}</option>`
    ).join('');

    Modal.open({
      title: 'Ajouter une épreuve',
      size: 'lg',
      body: `
        <form id="form-epreuve" novalidate>
          <div class="form-grid">
            <div class="field" style="grid-column:1/-1">
              <label for="ep-filiere">Filière *</label>
              <select id="ep-filiere" class="input input-select" required>
                <option value="">— Sélectionner —</option>
                ${filiereOptions}
              </select>
            </div>
            <div class="field" style="grid-column:1/-1">
              <label for="ep-titre">Titre de l'épreuve *</label>
              <input id="ep-titre" class="input" required placeholder="ex: Algorithmes et structures de données"/>
            </div>
            <div class="field">
              <label for="ep-matiere">Matière *</label>
              <input id="ep-matiere" class="input" required placeholder="ex: Algorithmique"/>
            </div>
            <div class="field">
              <label for="ep-annee">Année d'étude *</label>
              <select id="ep-annee" class="input input-select" required>${anneesOptions}</select>
            </div>
            <div class="field">
              <label for="ep-session">Session *</label>
              <select id="ep-session" class="input input-select" required>
                <option value="Normale">Session Normale</option>
                <option value="Rattrapage">Rattrapage</option>
              </select>
            </div>
            <div class="field">
              <label for="ep-annee-acad">Année académique *</label>
              <input id="ep-annee-acad" class="input" required placeholder="ex: 2023-2024"
                     pattern="\\d{4}-\\d{4}" value="${new Date().getFullYear()-1}-${new Date().getFullYear()}"/>
            </div>
            <div class="field" style="grid-column:1/-1">
              <label for="ep-fichier">Fichier PDF * (max 10 Mo)</label>
              <input id="ep-fichier" class="input" type="file" accept=".pdf,application/pdf" required/>
              <div id="ep-fichier-error" class="field-error" style="display:none"></div>
            </div>
          </div>
          <div id="form-epreuve-error" class="alert alert-error mt-16" style="display:none"></div>
        </form>`,
      footer: `
        <button class="btn btn-secondary" onclick="Modal.close()">Annuler</button>
        <button class="btn btn-success btn-submit" id="btn-save-epreuve">Enregistrer</button>`,
    });

    document.getElementById('btn-save-epreuve').addEventListener('click', _handleSaveEpreuve);
  }

  async function _handleSaveEpreuve() {
    const errEl   = document.getElementById('form-epreuve-error');
    const fichier = document.getElementById('ep-fichier').files[0];

    errEl.style.display = 'none';
    Modal.setLoading(true, '#btn-save-epreuve');

    try {
      await EpreuvesService.create({
        filiere_id:       document.getElementById('ep-filiere').value,
        titre:            document.getElementById('ep-titre').value,
        matiere:          document.getElementById('ep-matiere').value,
        annee_etude:      document.getElementById('ep-annee').value,
        session:          document.getElementById('ep-session').value,
        annee_academique: document.getElementById('ep-annee-acad').value,
      }, fichier);

      Modal.close();
      Toast.success('Épreuve ajoutée avec succès');
      await render(_admin);
    } catch (err) {
      errEl.textContent   = err.message;
      errEl.style.display = 'flex';
      Modal.setLoading(false, '#btn-save-epreuve');
    }
  }

  return { render };
})();


// ============================================================
// js/admin/poles.admin.js + filieres.admin.js + admins.admin.js
// (Super admin uniquement)
// ============================================================

const PagePolesAdmin = (() => {
  let _admin = null;

  async function render(admin) {
    _admin = admin;
    Router.showLoading();
    try {
      const poles = await PolesService.getAll();
      const { data: pays } = await db.from('pays').select('id, nom, code, emoji').eq('actif', true).order('nom');
      Router.render(_buildHtml(poles, pays || []));
      _bindEvents(poles, pays || []);
    } catch (err) {
      Router.render(`<div class="alert alert-error">${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml(poles, pays) {
    // Grouper les pôles par pays
    const byPays = {};
    poles.forEach(p => {
      const paysNom = p.pays?.nom || 'Autre';
      if (!byPays[paysNom]) byPays[paysNom] = [];
      byPays[paysNom].push(p);
    });

    const grid = Object.entries(byPays).map(([paysNom, items]) => `
      <div class="pays-group">
        <div class="pays-group-header">
          <span>${pays.find(p => p.nom === paysNom)?.emoji || ''} ${Security.escapeHtml(paysNom)}</span>
        </div>
        <div class="grid-3">
          ${items.map(pole => `
            <div class="card">
              <div class="pole-icon" style="background:${Security.escapeHtml(pole.couleur)}22">${Security.escapeHtml(pole.emoji)}</div>
              <div class="pole-title">${Security.escapeHtml(pole.nom)}</div>
              <p class="pole-desc">${Security.escapeHtml(pole.description || '')}</p>
              <div class="flex gap-8 mt-16">
                <button class="btn btn-secondary btn-sm btn-edit-pole" data-id="${pole.id}" style="flex:1">✏ Modifier</button>
                <button class="btn btn-danger btn-sm btn-del-pole" data-id="${pole.id}" data-nom="${Security.escapeHtml(pole.nom)}" style="flex:1">🗑 Supprimer</button>
              </div>
            </div>`).join('')}
        </div>
      </div>`).join('');

    return `
      <div class="flex-between mb-24">
        <div><h1 class="page-title">Pôles</h1><p class="page-sub">${poles.length} pôle(s) actif(s)</p></div>
        <button class="btn btn-primary" id="btn-add-pole">+ Nouveau pôle</button>
      </div>
      ${grid || Helpers.emptyStateHtml('🏫', 'Aucun pôle', 'Ajoutez le premier pôle.')}`;
  }

  function _openModal(pole, pays) {
    const paysOptions = pays.map(p =>
      `<option value="${p.id}" ${pole?.pays_id === p.id ? 'selected' : ''}>${Security.escapeHtml(p.emoji || '')} ${Security.escapeHtml(p.nom)}</option>`
    ).join('');
    const emojis = ['🏫','🔬','📚','⚖️','💻','🌍','🏗️','💡','🌿','🎨','🏥','🔧'];

    Modal.open({
      title: pole ? 'Modifier le pôle' : 'Nouveau pôle',
      body: `
        <form id="form-pole">
          <div class="form-grid">
            <div class="field" style="grid-column:1/-1">
              <label>Pays *</label>
              <select id="pole-pays" class="input input-select" required>
                <option value="">— Sélectionner —</option>${paysOptions}
              </select>
            </div>
            <div class="field" style="grid-column:1/-1">
              <label>Nom du pôle *</label>
              <input id="pole-nom" class="input" required value="${Security.escapeHtml(pole?.nom || '')}"/>
            </div>
            <div class="field" style="grid-column:1/-1">
              <label>Description</label>
              <textarea id="pole-desc" class="input textarea">${Security.escapeHtml(pole?.description || '')}</textarea>
            </div>
            <div class="field">
              <label>Emoji</label>
              <div class="emoji-picker">
                ${emojis.map(em => `<span class="emoji-opt ${(pole?.emoji || '🏫') === em ? 'selected' : ''}" data-em="${em}">${em}</span>`).join('')}
              </div>
              <input type="hidden" id="pole-emoji" value="${Security.escapeHtml(pole?.emoji || '🏫')}"/>
            </div>
            <div class="field">
              <label>Couleur</label>
              <input id="pole-color" type="color" class="color-input" value="${Security.escapeHtml(pole?.couleur || '#2d5a8e')}"/>
            </div>
          </div>
          <div id="form-pole-error" class="alert alert-error mt-16" style="display:none"></div>
        </form>`,
      footer: `
        <button class="btn btn-secondary" onclick="Modal.close()">Annuler</button>
        <button class="btn btn-success btn-submit" id="btn-save-pole">Enregistrer</button>`,
    });

    // Sélection emoji
    document.querySelectorAll('.emoji-opt').forEach(el => {
      el.addEventListener('click', () => {
        document.querySelectorAll('.emoji-opt').forEach(e => e.classList.remove('selected'));
        el.classList.add('selected');
        document.getElementById('pole-emoji').value = el.dataset.em;
      });
    });

    document.getElementById('btn-save-pole').addEventListener('click', async () => {
      const errEl = document.getElementById('form-pole-error');
      errEl.style.display = 'none';
      Modal.setLoading(true, '#btn-save-pole');
      try {
        const payload = {
          pays_id:     document.getElementById('pole-pays').value,
          nom:         document.getElementById('pole-nom').value,
          description: document.getElementById('pole-desc').value,
          emoji:       document.getElementById('pole-emoji').value,
          couleur:     document.getElementById('pole-color').value,
        };
        if (pole) await PolesService.update(pole.id, payload);
        else      await PolesService.create(payload);
        Modal.close();
        Toast.success(pole ? 'Pôle modifié' : 'Pôle créé');
        await render(_admin);
      } catch (err) {
        errEl.textContent = err.message; errEl.style.display = 'flex';
        Modal.setLoading(false, '#btn-save-pole');
      }
    });
  }

  function _bindEvents(poles, pays) {
    document.getElementById('btn-add-pole')?.addEventListener('click', () => _openModal(null, pays));
    document.querySelectorAll('.btn-edit-pole').forEach(btn => {
      btn.addEventListener('click', () => {
        const pole = poles.find(p => p.id === btn.dataset.id);
        _openModal(pole, pays);
      });
    });
    document.querySelectorAll('.btn-del-pole').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ok = await Confirm.deleteConfirm(btn.dataset.nom);
        if (!ok) return;
        try { await PolesService.remove(btn.dataset.id); Toast.success('Pôle supprimé'); await render(_admin); }
        catch (err) { Toast.error(err.message); }
      });
    });
  }

  return { render };
})();


const PageFilieresAdmin = (() => {
  let _admin = null;

  async function render(admin) {
    _admin = admin;
    Router.showLoading();
    try {
      let filieres, poles;
      if (AuthService.isSuperAdmin(admin)) {
        const { data } = await db.from('filieres')
          .select('id, nom, description, partagee, actif, created_at, pole:pole_id(id, nom, emoji, couleur, pays:pays_id(nom, emoji))')
          .eq('actif', true).order('nom');
        filieres = data || [];
        poles    = await PolesService.getAll();
      } else {
        filieres = await FilieresService.getByPole(admin.pole.id);
        // Pour la modale, on n'a que son pôle
        poles = [admin.pole];
      }
      Router.render(_buildHtml(filieres, AuthService.isSuperAdmin(admin)));
      _bindEvents(filieres, poles);
    } catch (err) {
      Router.render(`<div class="alert alert-error">${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml(filieres, isSA) {
    const rows = filieres.map(f => `
      <tr>
        <td class="font-500">${Security.escapeHtml(f.nom)}</td>
        ${isSA ? `<td>${Security.escapeHtml(f.pole?.pays?.emoji || '')} ${Security.escapeHtml(f.pole?.nom || '—')}</td>` : ''}
        <td>${Security.escapeHtml(f.description || '—')}</td>
        <td>${f.partagee ? '<span class="badge badge-amber">Partagée</span>' : '<span class="badge badge-neutral">Propre</span>'}</td>
        <td class="actions-cell">
          <button class="btn btn-secondary btn-sm btn-edit-fil" data-id="${f.id}">✏</button>
          <button class="btn btn-danger btn-sm btn-del-fil" data-id="${f.id}" data-nom="${Security.escapeHtml(f.nom)}">🗑</button>
        </td>
      </tr>`).join('');

    return `
      <div class="flex-between mb-24">
        <div><h1 class="page-title">Filières</h1><p class="page-sub">${filieres.length} filière(s)</p></div>
        <button class="btn btn-primary" id="btn-add-fil">+ Nouvelle filière</button>
      </div>
      <div class="card" style="padding:0;overflow:hidden">
        <div class="table-wrap"><table>
          <thead><tr><th>Nom</th>${isSA ? '<th>Pôle</th>' : ''}<th>Description</th><th>Type</th><th>Actions</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="5" class="text-center text-muted" style="padding:32px">Aucune filière</td></tr>`}</tbody>
        </table></div>
      </div>`;
  }

  function _bindEvents(filieres, poles) {
    const poleOptions = poles.map(p =>
      `<option value="${p.id}">${Security.escapeHtml(p.emoji || '')} ${Security.escapeHtml(p.nom)}</option>`
    ).join('');

    const openModal = (f) => {
      Modal.open({
        title: f ? 'Modifier la filière' : 'Nouvelle filière',
        body: `<form id="form-fil">
          <div class="form-grid">
            ${AuthService.isSuperAdmin(_admin) ? `
            <div class="field" style="grid-column:1/-1">
              <label>Pôle *</label>
              <select id="fil-pole" class="input input-select" required>
                <option value="">— Sélectionner —</option>${poleOptions}
              </select>
            </div>` : `<input type="hidden" id="fil-pole" value="${poles[0]?.id || ''}">`}
            <div class="field" style="grid-column:1/-1">
              <label>Nom *</label>
              <input id="fil-nom" class="input" required value="${Security.escapeHtml(f?.nom || '')}"/>
            </div>
            <div class="field" style="grid-column:1/-1">
              <label>Description</label>
              <textarea id="fil-desc" class="input textarea">${Security.escapeHtml(f?.description || '')}</textarea>
            </div>
            <div class="field">
              <label>
                <input id="fil-partagee" type="checkbox" ${f?.partagee ? 'checked' : ''}/> Filière partagée entre pôles
              </label>
            </div>
          </div>
          <div id="form-fil-error" class="alert alert-error mt-16" style="display:none"></div>
        </form>`,
        footer: `<button class="btn btn-secondary" onclick="Modal.close()">Annuler</button>
                 <button class="btn btn-success btn-submit" id="btn-save-fil">Enregistrer</button>`,
      });
      // Pré-sélection pôle à la modification
      if (f && AuthService.isSuperAdmin(_admin)) {
        const selEl = document.getElementById('fil-pole');
        if (selEl) selEl.value = f.pole?.id || '';
      }
      document.getElementById('btn-save-fil').addEventListener('click', async () => {
        const errEl = document.getElementById('form-fil-error');
        errEl.style.display = 'none';
        Modal.setLoading(true, '#btn-save-fil');
        try {
          const payload = {
            pole_id:     document.getElementById('fil-pole').value,
            nom:         document.getElementById('fil-nom').value,
            description: document.getElementById('fil-desc').value,
            partagee:    document.getElementById('fil-partagee').checked,
          };
          if (f) await FilieresService.update(f.id, payload);
          else   await FilieresService.create(payload);
          Modal.close(); Toast.success(f ? 'Filière modifiée' : 'Filière créée');
          await render(_admin);
        } catch (err) {
          errEl.textContent = err.message; errEl.style.display = 'flex';
          Modal.setLoading(false, '#btn-save-fil');
        }
      });
    };

    document.getElementById('btn-add-fil')?.addEventListener('click', () => openModal(null));
    document.querySelectorAll('.btn-edit-fil').forEach(btn => {
      btn.addEventListener('click', () => openModal(filieres.find(f => f.id === btn.dataset.id)));
    });
    document.querySelectorAll('.btn-del-fil').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!await Confirm.deleteConfirm(btn.dataset.nom)) return;
        try { await FilieresService.remove(btn.dataset.id); Toast.success('Filière supprimée'); await render(_admin); }
        catch (err) { Toast.error(err.message); }
      });
    });
  }

  return { render };
})();


const PageAdminsAdmin = (() => {
  let _admin = null;

  async function render(admin) {
    _admin = admin;
    Router.showLoading();
    try {
      const [admins, poles] = await Promise.all([
        AdminsService.getAll(),
        AdminsService.getPaysAndPoles(),
      ]);
      Router.render(_buildHtml(admins));
      _bindEvents(admins, poles);
    } catch (err) {
      Router.render(`<div class="alert alert-error">${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml(admins) {
    const rows = admins.map(a => `
      <tr>
        <td class="font-500">${Security.escapeHtml(a.nom)}</td>
        <td>${Security.escapeHtml(a.email)}</td>
        <td>${a.role === ROLES.SUPER_ADMIN
          ? '<span class="badge badge-purple">Super Admin</span>'
          : '<span class="badge badge-blue">Admin Pôle</span>'}</td>
        <td>${a.pole ? `${Security.escapeHtml(a.pole.emoji || '')} ${Security.escapeHtml(a.pole.nom)}` : '—'}</td>
        <td>${a.derniere_connexion ? Helpers.formatDateTime(a.derniere_connexion) : '<span class="text-muted">Jamais</span>'}</td>
        <td>
          ${a.id !== _admin.id ? `
            <button class="btn btn-sm ${a.actif ? 'btn-danger' : 'btn-success'} btn-toggle-admin"
                    data-id="${a.id}" data-actif="${a.actif}" data-nom="${Security.escapeHtml(a.nom)}">
              ${a.actif ? 'Désactiver' : 'Activer'}
            </button>` : '<span class="badge badge-green">Vous</span>'}
        </td>
      </tr>`).join('');

    return `
      <div class="flex-between mb-24">
        <div><h1 class="page-title">Administrateurs</h1><p class="page-sub">Gérer les accès</p></div>
        <button class="btn btn-primary" id="btn-add-admin">+ Ajouter un admin</button>
      </div>
      <div class="card" style="padding:0;overflow:hidden">
        <div class="table-wrap"><table>
          <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Pôle</th><th>Dernière connexion</th><th>Actions</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>`;
  }

  function _bindEvents(admins, poles) {
    const poleOptions = poles.map(p =>
      `<option value="${p.id}">${Security.escapeHtml(p.pays?.emoji || '')} ${Security.escapeHtml(p.pays?.nom || '')} — ${Security.escapeHtml(p.emoji || '')} ${Security.escapeHtml(p.nom)}</option>`
    ).join('');

    document.getElementById('btn-add-admin')?.addEventListener('click', () => {
      Modal.open({
        title: 'Nouveau compte administrateur',
        body: `<form id="form-admin">
          <div class="form-grid">
            <div class="field" style="grid-column:1/-1">
              <label>Nom complet *</label>
              <input id="adm-nom" class="input" required placeholder="Prénom Nom"/>
            </div>
            <div class="field" style="grid-column:1/-1">
              <label>Email *</label>
              <input id="adm-email" class="input" type="email" required placeholder="admin@esgis.tg"/>
            </div>
            <div class="field">
              <label>Mot de passe *</label>
              <input id="adm-pwd" class="input" type="password" required placeholder="Min. 8 caractères"/>
            </div>
            <div class="field">
              <label>Rôle *</label>
              <select id="adm-role" class="input input-select" required>
                <option value="admin_pole">Admin de pôle</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
            <div class="field" style="grid-column:1/-1" id="adm-pole-wrap">
              <label>Pôle assigné *</label>
              <select id="adm-pole" class="input input-select">
                <option value="">— Sélectionner un pôle —</option>${poleOptions}
              </select>
            </div>
          </div>
          <div id="form-admin-error" class="alert alert-error mt-16" style="display:none"></div>
        </form>`,
        footer: `<button class="btn btn-secondary" onclick="Modal.close()">Annuler</button>
                 <button class="btn btn-success btn-submit" id="btn-save-admin">Créer le compte</button>`,
      });
      // Cache/Montre le champ pôle selon le rôle
      document.getElementById('adm-role')?.addEventListener('change', e => {
        document.getElementById('adm-pole-wrap').style.display =
          e.target.value === ROLES.ADMIN_POLE ? 'block' : 'none';
      });
      document.getElementById('btn-save-admin').addEventListener('click', async () => {
        const errEl = document.getElementById('form-admin-error');
        errEl.style.display = 'none'; Modal.setLoading(true, '#btn-save-admin');
        try {
          await AdminsService.create({
            nom:      document.getElementById('adm-nom').value,
            email:    document.getElementById('adm-email').value,
            password: document.getElementById('adm-pwd').value,
            role:     document.getElementById('adm-role').value,
            pole_id:  document.getElementById('adm-pole').value || null,
          });
          Modal.close(); Toast.success('Compte créé'); await render(_admin);
        } catch (err) {
          errEl.textContent = err.message; errEl.style.display = 'flex';
          Modal.setLoading(false, '#btn-save-admin');
        }
      });
    });

    document.querySelectorAll('.btn-toggle-admin').forEach(btn => {
      btn.addEventListener('click', async () => {
        const newActif = btn.dataset.actif === 'true' ? false : true;
        const msg = newActif ? `Activer le compte "${btn.dataset.nom}" ?` : `Désactiver "${btn.dataset.nom}" ?`;
        if (!await Confirm.ask({ title: 'Confirmer', message: msg, confirmLabel: newActif ? 'Activer' : 'Désactiver', confirmClass: newActif ? 'btn-success' : 'btn-danger' })) return;
        try {
          await AdminsService.toggleActif(btn.dataset.id, newActif);
          Toast.success(newActif ? 'Compte activé' : 'Compte désactivé');
          await render(_admin);
        } catch (err) { Toast.error(err.message); }
      });
    });
  }

  return { render };
})();
