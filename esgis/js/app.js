// ============================================================
// js/app.js
// Description : Point d'entrée de l'application admin.
// Orchestre la session, la navigation sidebar et le rendu
// des pages selon le rôle de l'administrateur connecté.
// ============================================================

const AdminApp = (() => {

  // Admin connecté (profil complet depuis admin_profiles)
  let _admin = null;

  // Section active dans la sidebar
  let _activeSection = 'dashboard';

  // ─────────────────────────────────────────────
  // BOOTSTRAP ADMIN
  // Appelé au chargement de admin.html.
  // Vérifie si une session existe déjà (refresh de page).
  // ─────────────────────────────────────────────
  async function boot() {
    // Affiche un spinner pendant la vérification
    document.getElementById('app').innerHTML = `
      <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;gap:12px;color:var(--text-muted)">
        <div class="spinner"></div> Vérification de la session…
      </div>`;

    try {
      const session = await AuthService.getSession();
      if (session) {
        // Session valide → affiche l'interface admin directement
        init(session);
      } else {
        // Pas de session → affiche le login
        PageLogin.render();
      }
    } catch (err) {
      console.error('[AdminApp] Erreur boot:', err);
      PageLogin.render();
    }
  }

  // ─────────────────────────────────────────────
  // INITIALISATION APRÈS LOGIN
  // Construit le layout complet (topbar + sidebar + contenu).
  // ─────────────────────────────────────────────
  function init(admin) {
    _admin = admin;
    const isSA = AuthService.isSuperAdmin(admin);

    document.getElementById('app').innerHTML = `
      <!-- Topbar fixe -->
      <div class="topbar" id="topbar">
        <div class="topbar-brand">
          <div class="topbar-logo">E</div>
          <div>
            <div class="topbar-name">ESGIS Examens</div>
            <div class="topbar-sub">Espace Administrateur</div>
          </div>
        </div>
        <div class="topbar-right">
          <!-- Badge rôle -->
          <span class="role-badge ${isSA ? 'role-super' : 'role-pole'}">
            ${isSA ? '👑 Super Admin' : `🏫 ${Security.escapeHtml(admin.pole?.nom || 'Admin Pôle')}`}
          </span>
          <!-- Nom de l'admin -->
          <span class="admin-name">${Security.escapeHtml(admin.nom)}</span>
          <!-- Lien vers le site public -->
          <a href="index.html" class="btn btn-ghost btn-sm" title="Voir le site étudiant">🌐 Site</a>
          <!-- Déconnexion -->
          <button class="btn btn-secondary btn-sm" id="btn-logout">⬅ Déconnexion</button>
        </div>
      </div>

      <!-- Layout principal : sidebar + contenu -->
      <div class="admin-layout">

        <!-- Sidebar de navigation -->
        <aside class="admin-sidebar" id="admin-sidebar">
          <!-- Info pôle pour admin_pole -->
          ${!isSA ? `
            <div class="sidebar-pole-info">
              <div class="sidebar-pole-icon" style="background:${Security.escapeHtml(admin.pole?.couleur || '#2d5a8e')}22">
                ${Security.escapeHtml(admin.pole?.emoji || '🏫')}
              </div>
              <div>
                <div class="sidebar-pole-name">${Security.escapeHtml(admin.pole?.nom || '')}</div>
                <div class="sidebar-pole-pays">${Security.escapeHtml(admin.pole?.pays?.emoji || '')} ${Security.escapeHtml(admin.pole?.pays?.nom || '')}</div>
              </div>
            </div>
            <div class="sidebar-divider"></div>
          ` : ''}

          <!-- Navigation commune -->
          <nav class="sidebar-nav">
            <div class="sidebar-section-label">Navigation</div>
            <div class="nav-item ${_activeSection==='dashboard'?'active':''}" data-section="dashboard">
              📊 Tableau de bord
            </div>
            <div class="nav-item ${_activeSection==='epreuves'?'active':''}" data-section="epreuves">
              📄 Épreuves
            </div>

            <!-- Filières : super_admin peut tout gérer, admin_pole peut voir les siennes -->
            <div class="nav-item ${_activeSection==='filieres'?'active':''}" data-section="filieres">
              📚 Filières
            </div>

            <!-- Sections réservées au super_admin -->
            ${isSA ? `
              <div class="sidebar-section-label" style="margin-top:16px">Super Admin</div>
              <div class="nav-item ${_activeSection==='poles'?'active':''}" data-section="poles">
                🏫 Pôles
              </div>
              <div class="nav-item ${_activeSection==='admins'?'active':''}" data-section="admins">
                👤 Administrateurs
              </div>
              <div class="nav-item ${_activeSection==='audit'?'active':''}" data-section="audit">
                📋 Journal d'audit
              </div>
            ` : ''}
          </nav>

          <div class="sidebar-divider"></div>
          <div class="sidebar-footer">
            <div class="text-xs text-muted">Connecté depuis</div>
            <div class="text-xs">${Helpers.formatDateTime(admin.derniere_connexion) || 'maintenant'}</div>
          </div>
        </aside>

        <!-- Zone de contenu principal -->
        <main class="admin-content" id="router-content"></main>
      </div>`;

    // Initialise le router dans la zone de contenu
    Router.init('router-content');

    // Enregistre les routes admin
    _registerRoutes();

    // Lie les événements UI
    _bindEvents();

    // Affiche le dashboard par défaut
    navigate('dashboard');
  }

  // ─────────────────────────────────────────────
  // ENREGISTREMENT DES ROUTES ADMIN
  // Chaque section de la sidebar est une "route".
  // Les vérifications de rôle sont faites ici ET
  // dans les RLS Supabase (double protection).
  // ─────────────────────────────────────────────
  function _registerRoutes() {
    const isSA = AuthService.isSuperAdmin(_admin);

    // Dashboard : accessible à tous les admins
    Router.register('dashboard', () => PageDashboard.render(_admin));

    // Épreuves : tous les admins (RLS filtre selon le pôle)
    Router.register('epreuves', () => PageEpreuvesAdmin.render(_admin));

    // Filières : tous les admins (admin_pole voit seulement son pôle)
    Router.register('filieres', () => PageFilieresAdmin.render(_admin));

    // ── Sections super_admin uniquement ──
    Router.register('poles', () => {
      if (!isSA) { Toast.error('Accès non autorisé'); navigate('dashboard'); return; }
      PagePolesAdmin.render(_admin);
    });

    Router.register('admins', () => {
      if (!isSA) { Toast.error('Accès non autorisé'); navigate('dashboard'); return; }
      PageAdminsAdmin.render(_admin);
    });

    Router.register('audit', () => {
      if (!isSA) { Toast.error('Accès non autorisé'); navigate('dashboard'); return; }
      PageAudit.render(_admin);
    });
  }

  // ─────────────────────────────────────────────
  // NAVIGATION ENTRE SECTIONS
  // Met à jour la sidebar et charge la page.
  // ─────────────────────────────────────────────
  function navigate(section) {
    _activeSection = section;

    // Met à jour les items actifs dans la sidebar
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.section === section);
    });

    // Navigue via le router (hash change)
    Router.navigate(section);
  }

  // ─────────────────────────────────────────────
  // ÉVÉNEMENTS UI
  // ─────────────────────────────────────────────
  function _bindEvents() {
    // Clics sur les items de la sidebar
    document.querySelectorAll('.nav-item[data-section]').forEach(el => {
      el.addEventListener('click', () => navigate(el.dataset.section));
    });

    // Déconnexion
    document.getElementById('btn-logout')?.addEventListener('click', async () => {
      const ok = await Confirm.ask({
        title:        'Déconnexion',
        message:      'Voulez-vous vous déconnecter ?',
        confirmLabel: 'Déconnexion',
        confirmClass: 'btn-secondary',
      });
      if (!ok) return;
      await AuthService.logout();
      // Redirige vers le login
      window.location.hash = '';
      PageLogin.render();
      _admin = null;
    });
  }

  return { boot, init, navigate };

})();


// ============================================================
// js/app.public.js
// Description : Bootstrap de l'interface publique (index.html).
// Enregistre les routes et démarre la navigation.
// ============================================================

const PublicApp = (() => {

  function boot() {
    // Initialise le router dans le conteneur principal
    Router.init('router-content');

    // Enregistre les routes publiques
    Router.register('home',         ()  => PageHome.render());
    Router.register('pole/:id',     (p) => PagePole.render(p));
    Router.register('filiere/:id',  (p) => PageFiliere.render(p));

    // La topbar est statique dans index.html
    // Lien vers l'espace admin
    document.getElementById('btn-admin')?.addEventListener('click', () => {
      window.location.href = 'admin.html';
    });

    // Démarre sur la page d'accueil si pas de hash
    if (!window.location.hash || window.location.hash === '#') {
      Router.navigate('home');
    }
  }

  return { boot };

})();


// ============================================================
// js/admin/audit.js
// Description : Journal d'audit (super admin uniquement).
// Affiche les 100 dernières actions enregistrées.
// ============================================================

const PageAudit = (() => {

  async function render(admin) {
    Router.showLoading('Chargement du journal…');
    try {
      const { data, error } = await db
        .from('audit_logs')
        .select('id, user_email, action, table_name, record_id, details, created_at')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      Router.render(_buildHtml(data || []));
    } catch (err) {
      Router.render(`<div class="alert alert-error">${Security.escapeHtml(err.message)}</div>`);
    }
  }

  function _buildHtml(logs) {
    // Badge couleur selon l'action
    const actionBadge = (action) => {
      const map = {
        'INSERT':     'badge-green',
        'UPDATE':     'badge-blue',
        'DELETE':     'badge-danger',
        'LOGIN':      'badge-purple',
        'LOGOUT':     'badge-neutral',
        'ACTIVATE':   'badge-green',
        'DEACTIVATE': 'badge-amber',
      };
      return `<span class="badge ${map[action] || 'badge-neutral'}">${Security.escapeHtml(action)}</span>`;
    };

    const rows = logs.map(log => `
      <tr>
        <td>${Helpers.formatDateTime(log.created_at)}</td>
        <td>${Security.escapeHtml(log.user_email || '—')}</td>
        <td>${actionBadge(log.action)}</td>
        <td>${Security.escapeHtml(log.table_name || '—')}</td>
        <td class="text-xs text-muted">${Security.escapeHtml(log.details ? JSON.stringify(log.details).substring(0, 60) : '—')}</td>
      </tr>`).join('');

    return `
      <div class="mb-24">
        <h1 class="page-title">Journal d'audit</h1>
        <p class="page-sub">100 dernières actions enregistrées. Ce journal est immuable.</p>
      </div>
      <div class="card" style="padding:0;overflow:hidden">
        <div class="table-wrap">
          <table>
            <thead><tr>
              <th>Date / Heure</th><th>Administrateur</th>
              <th>Action</th><th>Table</th><th>Détails</th>
            </tr></thead>
            <tbody>${rows || `<tr><td colspan="5" class="text-center text-muted" style="padding:32px">Aucune action enregistrée</td></tr>`}</tbody>
          </table>
        </div>
      </div>`;
  }

  return { render };

})();
