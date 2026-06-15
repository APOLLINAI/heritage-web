// ============================================================
// js/utils/router.js
// Description : Routeur SPA (Single Page Application) léger.
// Gère la navigation entre les vues sans rechargement de page,
// en utilisant le hash de l'URL (#home, #pole/id, etc.)
// ============================================================

const Router = (() => {

  // Registre des routes : { hash: handlerFn }
  const _routes = {};

  // Route active actuellement
  let _currentRoute = null;

  // Conteneur principal où le contenu est rendu
  let _container = null;

  // ─────────────────────────────────────────────
  // INITIALISATION
  // À appeler une fois au démarrage de l'app.
  // containerId : ID de l'élément DOM cible
  // ─────────────────────────────────────────────
  function init(containerId) {
    _container = document.getElementById(containerId);
    if (!_container) {
      console.error(`[Router] Conteneur #${containerId} introuvable`);
      return;
    }

    // Écoute les changements de hash dans l'URL
    window.addEventListener('hashchange', _handleHashChange);

    // Gère la navigation au chargement initial
    _handleHashChange();
  }

  // ─────────────────────────────────────────────
  // ENREGISTREMENT D'UNE ROUTE
  // pattern : chemin hash (ex: 'home', 'pole/:id')
  // handler : fonction(params) appelée à la navigation
  // ─────────────────────────────────────────────
  function register(pattern, handler) {
    _routes[pattern] = handler;
  }

  // ─────────────────────────────────────────────
  // NAVIGATION VERS UNE ROUTE
  // Modifie l'URL sans rechargement.
  // ─────────────────────────────────────────────
  function navigate(path) {
    window.location.hash = path;
  }

  // ─────────────────────────────────────────────
  // GESTION DU CHANGEMENT DE HASH
  // Analyse l'URL et appelle le bon handler.
  // ─────────────────────────────────────────────
  function _handleHashChange() {
    // Récupère le hash sans le "#" (ex: "pole/abc123")
    const hash   = window.location.hash.slice(1) || 'home';
    const parts  = hash.split('/');
    const base   = parts[0]; // ex: "pole"
    const params = parts.slice(1); // ex: ["abc123"]

    // Cherche une route correspondante
    // D'abord la correspondance exacte
    if (_routes[hash]) {
      _currentRoute = hash;
      _routes[hash]({});
      return;
    }

    // Puis les routes avec paramètres (ex: "pole/:id")
    for (const [pattern, handler] of Object.entries(_routes)) {
      const match = _matchPattern(pattern, hash);
      if (match) {
        _currentRoute = hash;
        handler(match);
        return;
      }
    }

    // Route non trouvée → redirection vers home
    console.warn(`[Router] Route introuvable : "${hash}". Redirection vers home.`);
    navigate('home');
  }

  // ─────────────────────────────────────────────
  // CORRESPONDANCE DE PATTERN
  // Vérifie si un hash correspond à un pattern
  // et extrait les paramètres.
  // ex: pattern "pole/:id" + hash "pole/abc123"
  //     → { id: "abc123" }
  // ─────────────────────────────────────────────
  function _matchPattern(pattern, hash) {
    const patternParts = pattern.split('/');
    const hashParts    = hash.split('/');

    if (patternParts.length !== hashParts.length) return null;

    const params = {};
    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i].startsWith(':')) {
        // Paramètre dynamique → extrait la valeur
        const key = patternParts[i].slice(1);
        // Valide que le paramètre ressemble à un UUID ou slug
        params[key] = decodeURIComponent(hashParts[i]);
      } else if (patternParts[i] !== hashParts[i]) {
        // Partie fixe qui ne correspond pas
        return null;
      }
    }
    return params;
  }

  // ─────────────────────────────────────────────
  // RENDU DANS LE CONTENEUR
  // Remplace le contenu du conteneur principal.
  // ─────────────────────────────────────────────
  function render(html) {
    if (!_container) return;
    // Scroll en haut à chaque changement de vue
    window.scrollTo({ top: 0, behavior: 'smooth' });
    _container.innerHTML = html;
  }

  // ─────────────────────────────────────────────
  // AFFICHAGE ÉTAT DE CHARGEMENT
  // ─────────────────────────────────────────────
  function showLoading(message = 'Chargement...') {
    render(Helpers.spinnerHtml(message));
  }

  // Route courante (pour les liens actifs)
  function getCurrentRoute() {
    return _currentRoute;
  }

  return {
    init,
    register,
    navigate,
    render,
    showLoading,
    getCurrentRoute,
  };

})();
