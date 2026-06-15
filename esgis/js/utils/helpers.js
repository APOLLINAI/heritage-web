// ============================================================
// js/utils/helpers.js
// Description : Fonctions utilitaires pures, sans effets
// de bord. Formatage, manipulation de données, etc.
// ============================================================

const Helpers = (() => {

  // ─────────────────────────────────────────────
  // FORMATAGE DATE
  // Convertit un timestamp ISO en date lisible
  // selon la locale française.
  // ─────────────────────────────────────────────
  function formatDate(isoString) {
    if (!isoString) return '—';
    try {
      return new Date(isoString).toLocaleDateString('fr-FR', {
        day:   '2-digit',
        month: 'long',
        year:  'numeric'
      });
    } catch { return '—'; }
  }

  function formatDateTime(isoString) {
    if (!isoString) return '—';
    try {
      return new Date(isoString).toLocaleString('fr-FR', {
        day:    '2-digit',
        month:  '2-digit',
        year:   'numeric',
        hour:   '2-digit',
        minute: '2-digit'
      });
    } catch { return '—'; }
  }

  // ─────────────────────────────────────────────
  // FORMATAGE TAILLE FICHIER
  // Convertit des octets en unité lisible (Ko, Mo).
  // ─────────────────────────────────────────────
  function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '—';
    if (bytes < 1024)        return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  }

  // ─────────────────────────────────────────────
  // LABEL ANNÉE D'ÉTUDE
  // Convertit un chiffre en libellé lisible.
  // ─────────────────────────────────────────────
  function labelAnnee(annee) {
    const map = { 1: 'L1', 2: 'L2', 3: 'L3', 4: 'M1', 5: 'M2' };
    return map[annee] || `Année ${annee}`;
  }

  function labelAnneeComplet(annee) {
    const map = {
      1: 'Licence 1 (L1)',
      2: 'Licence 2 (L2)',
      3: 'Licence 3 (L3)',
      4: 'Master 1 (M1)',
      5: 'Master 2 (M2)'
    };
    return map[annee] || `Année ${annee}`;
  }

  // ─────────────────────────────────────────────
  // CLASSE CSS PAR ANNÉE (pour les badges colorés)
  // ─────────────────────────────────────────────
  function classBadgeAnnee(annee) {
    const map = {
      1: 'badge-annee-1',
      2: 'badge-annee-2',
      3: 'badge-annee-3',
      4: 'badge-annee-4',
      5: 'badge-annee-5'
    };
    return map[annee] || 'badge-annee-1';
  }

  // ─────────────────────────────────────────────
  // DEBOUNCE
  // Retarde l'exécution d'une fonction pour éviter
  // de surcharger Supabase lors des recherches.
  // Usage : const search = debounce(fn, 400)
  // ─────────────────────────────────────────────
  function debounce(fn, delay = 400) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // ─────────────────────────────────────────────
  // GÉNÉRATION HTML OPTION SELECT
  // Génère les <option> d'un <select> depuis un tableau.
  // ─────────────────────────────────────────────
  function buildSelectOptions(items, valueKey, labelKey, selectedValue = '') {
    return items.map(item => {
      const val      = item[valueKey];
      const label    = item[labelKey];
      const selected = val === selectedValue ? 'selected' : '';
      return `<option value="${Security.escapeHtml(val)}" ${selected}>${Security.escapeHtml(label)}</option>`;
    }).join('');
  }

  // ─────────────────────────────────────────────
  // SPINNER HTML
  // Retourne le HTML d'un spinner de chargement.
  // ─────────────────────────────────────────────
  function spinnerHtml(message = 'Chargement...') {
    return `
      <div class="loading-state">
        <div class="spinner"></div>
        <span>${Security.escapeHtml(message)}</span>
      </div>`;
  }

  // ─────────────────────────────────────────────
  // EMPTY STATE HTML
  // Retourne le HTML d'un état vide.
  // ─────────────────────────────────────────────
  function emptyStateHtml(icon, title, subtitle = '', actionHtml = '') {
    return `
      <div class="empty-state">
        <div class="empty-icon">${icon}</div>
        <h3>${Security.escapeHtml(title)}</h3>
        ${subtitle ? `<p>${Security.escapeHtml(subtitle)}</p>` : ''}
        ${actionHtml}
      </div>`;
  }

  // ─────────────────────────────────────────────
  // TRUNCATE
  // Tronque un texte long avec "..."
  // ─────────────────────────────────────────────
  function truncate(str, max = 60) {
    if (!str) return '';
    return str.length <= max ? str : str.substring(0, max) + '…';
  }

  // ─────────────────────────────────────────────
  // PARSE ERREUR SUPABASE
  // Extrait un message lisible depuis une erreur Supabase.
  // ─────────────────────────────────────────────
  function parseSupabaseError(error) {
    if (!error) return 'Une erreur inconnue est survenue';
    // Codes d'erreur Supabase Auth courants
    const messages = {
      'Invalid login credentials':           'Email ou mot de passe incorrect',
      'Email not confirmed':                 'Email non confirmé. Vérifiez votre boîte mail.',
      'User already registered':             'Cet email est déjà utilisé',
      'Password should be at least 6 characters': 'Le mot de passe doit faire au moins 6 caractères',
      'JWT expired':                         'Session expirée. Veuillez vous reconnecter.',
      'new row violates row-level security': 'Action non autorisée',
    };
    const msg = error.message || error.error_description || String(error);
    for (const [key, val] of Object.entries(messages)) {
      if (msg.includes(key)) return val;
    }
    return msg || 'Une erreur est survenue';
  }

  // ─────────────────────────────────────────────
  // COULEUR CONTRASTÉE
  // Détermine si du texte blanc ou noir est plus
  // lisible sur une couleur de fond donnée.
  // ─────────────────────────────────────────────
  function contrastColor(hexColor) {
    const hex = hexColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    // Formule de luminosité relative
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#1a1917' : '#ffffff';
  }

  return {
    formatDate,
    formatDateTime,
    formatFileSize,
    labelAnnee,
    labelAnneeComplet,
    classBadgeAnnee,
    debounce,
    buildSelectOptions,
    spinnerHtml,
    emptyStateHtml,
    truncate,
    parseSupabaseError,
    contrastColor,
  };

})();
