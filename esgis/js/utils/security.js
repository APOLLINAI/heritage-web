// ============================================================
// js/utils/security.js
// Description : Toutes les fonctions de sécurité frontend.
// - Validation et sanitisation des entrées utilisateur
// - Protection contre XSS (Cross-Site Scripting)
// - Protection brute-force login (rate limiting côté client)
// - Validation des fichiers uploadés
// IMPORTANT : La vraie sécurité est dans les RLS Supabase.
// Ce fichier est une couche de défense supplémentaire.
// ============================================================

const Security = (() => {

  // ─────────────────────────────────────────────
  // PROTECTION XSS
  // Échappe les caractères HTML dangereux avant
  // d'insérer du contenu dans le DOM.
  // À utiliser partout où on affiche des données
  // venant de la base ou de l'utilisateur.
  // ─────────────────────────────────────────────
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g,  '&amp;')
      .replace(/</g,  '&lt;')
      .replace(/>/g,  '&gt;')
      .replace(/"/g,  '&quot;')
      .replace(/'/g,  '&#039;')
      .replace(/\//g, '&#x2F;');
  }

  // ─────────────────────────────────────────────
  // SANITISATION DES CHAÎNES
  // Supprime les espaces inutiles et les caractères
  // de contrôle invisibles.
  // ─────────────────────────────────────────────
  function sanitizeString(str, maxLength = 255) {
    if (!str || typeof str !== 'string') return '';
    return str
      .trim()
      // Supprime les caractères de contrôle (sauf espaces normaux)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      .substring(0, maxLength);
  }

  // ─────────────────────────────────────────────
  // VALIDATION EMAIL
  // Vérifie le format d'une adresse email.
  // ─────────────────────────────────────────────
  function validateEmail(email) {
    const regex = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
    return regex.test(String(email).toLowerCase().trim());
  }

  // ─────────────────────────────────────────────
  // VALIDATION MOT DE PASSE
  // Règles : min 8 caractères, au moins 1 majuscule,
  // 1 minuscule, 1 chiffre.
  // ─────────────────────────────────────────────
  function validatePassword(password) {
    const errors = [];
    if (!password || password.length < 8)
      errors.push('Minimum 8 caractères');
    if (!/[A-Z]/.test(password))
      errors.push('Au moins 1 majuscule');
    if (!/[a-z]/.test(password))
      errors.push('Au moins 1 minuscule');
    if (!/[0-9]/.test(password))
      errors.push('Au moins 1 chiffre');
    return { valid: errors.length === 0, errors };
  }

  // ─────────────────────────────────────────────
  // VALIDATION FICHIER PDF
  // Vérifie le type MIME réel (pas juste l'extension)
  // et la taille du fichier avant upload.
  // ─────────────────────────────────────────────
  async function validatePdfFile(file) {
    const errors = [];

    if (!file) {
      errors.push('Aucun fichier sélectionné');
      return { valid: false, errors };
    }

    // Vérification de la taille (max 10 Mo)
    if (file.size > APP_CONFIG.maxFileSize) {
      const maxMb = APP_CONFIG.maxFileSize / (1024 * 1024);
      errors.push(`Fichier trop volumineux (max ${maxMb} Mo)`);
    }

    // Vérification de l'extension
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      errors.push('Seuls les fichiers PDF sont acceptés');
    }

    // Vérification du type MIME déclaré
    if (file.type !== 'application/pdf') {
      errors.push('Le fichier doit être un PDF valide');
    }

    // Vérification de la signature "magic bytes" du PDF
    // Un vrai PDF commence toujours par "%PDF-"
    if (errors.length === 0) {
      const isRealPdf = await checkPdfMagicBytes(file);
      if (!isRealPdf) {
        errors.push('Le contenu du fichier ne correspond pas à un PDF valide');
      }
    }

    return { valid: errors.length === 0, errors };
  }

  // Vérifie les 4 premiers octets du fichier (%PDF)
  async function checkPdfMagicBytes(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const arr = new Uint8Array(e.target.result);
        // %PDF = 0x25 0x50 0x44 0x46
        const isPdf = arr[0] === 0x25 && arr[1] === 0x50 &&
                      arr[2] === 0x44 && arr[3] === 0x46;
        resolve(isPdf);
      };
      reader.onerror = () => resolve(false);
      // Lit seulement les 4 premiers octets
      reader.readAsArrayBuffer(file.slice(0, 4));
    });
  }

  // ─────────────────────────────────────────────
  // PROTECTION BRUTE-FORCE (côté client)
  // Limite les tentatives de connexion échouées.
  // Stocke les tentatives dans sessionStorage
  // (effacées à la fermeture de l'onglet).
  // La vraie protection est dans Supabase Auth.
  // ─────────────────────────────────────────────
  const LOCKOUT_KEY = 'esgis_login_attempts';

  function recordFailedAttempt() {
    const data = getAttemptData();
    data.count += 1;
    data.lastAttempt = Date.now();
    sessionStorage.setItem(LOCKOUT_KEY, JSON.stringify(data));
    return data.count;
  }

  function resetAttempts() {
    sessionStorage.removeItem(LOCKOUT_KEY);
  }

  function getAttemptData() {
    try {
      const raw = sessionStorage.getItem(LOCKOUT_KEY);
      return raw ? JSON.parse(raw) : { count: 0, lastAttempt: null };
    } catch {
      return { count: 0, lastAttempt: null };
    }
  }

  function isLockedOut() {
    const data = getAttemptData();
    if (data.count < APP_CONFIG.maxLoginAttempts) return false;

    // Vérifie si la durée de blocage est écoulée
    const elapsed = Date.now() - (data.lastAttempt || 0);
    if (elapsed >= APP_CONFIG.lockoutDuration) {
      resetAttempts(); // Déverrouille après la durée
      return false;
    }
    return true;
  }

  function getRemainingLockoutTime() {
    const data = getAttemptData();
    if (data.count < APP_CONFIG.maxLoginAttempts) return 0;
    const elapsed = Date.now() - (data.lastAttempt || 0);
    const remaining = APP_CONFIG.lockoutDuration - elapsed;
    return Math.max(0, Math.ceil(remaining / 1000 / 60)); // en minutes
  }

  // ─────────────────────────────────────────────
  // GÉNÉRATION NOM DE FICHIER SÉCURISÉ
  // Génère un nom unique et safe pour le stockage
  // (évite les path traversal, caractères spéciaux, etc.)
  // ─────────────────────────────────────────────
  function generateSafeFilename(originalName) {
    const timestamp = Date.now();
    const random    = Math.random().toString(36).substring(2, 8);
    // Supprime tout sauf lettres, chiffres, tirets, underscores
    const safeName  = originalName
      .toLowerCase()
      .replace(/[^a-z0-9\-_\.]/g, '_')
      .replace(/\.pdf$/i, '');
    return `${timestamp}_${random}_${safeName}.pdf`;
  }

  // ─────────────────────────────────────────────
  // VALIDATION UUID
  // Vérifie qu'une chaîne est bien un UUID valide
  // avant de l'envoyer à Supabase.
  // ─────────────────────────────────────────────
  function isValidUUID(str) {
    const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return regex.test(str);
  }

  // ─────────────────────────────────────────────
  // VALIDATION ANNÉE ACADÉMIQUE
  // Format attendu : "2023-2024"
  // ─────────────────────────────────────────────
  function validateAnneeAcademique(str) {
    const regex = /^\d{4}-\d{4}$/;
    if (!regex.test(str)) return false;
    const [debut, fin] = str.split('-').map(Number);
    return fin === debut + 1; // ex: 2023-2024 ✓ / 2023-2025 ✗
  }

  // ─────────────────────────────────────────────
  // CONTENU TEXTE SÉCURISÉ POUR LE DOM
  // Alternative sûre à innerHTML — utilise textContent.
  // ─────────────────────────────────────────────
  function setTextContent(element, text) {
    if (element) element.textContent = text || '';
  }

  // API publique du module Security
  return {
    escapeHtml,
    sanitizeString,
    validateEmail,
    validatePassword,
    validatePdfFile,
    generateSafeFilename,
    isValidUUID,
    validateAnneeAcademique,
    setTextContent,
    // Brute-force protection
    recordFailedAttempt,
    resetAttempts,
    isLockedOut,
    getRemainingLockoutTime,
  };

})();
