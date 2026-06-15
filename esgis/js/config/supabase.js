// ============================================================
// js/config/supabase.js
// Description : Configuration et initialisation du client
// Supabase. C'est le SEUL endroit où les clés API sont
// définies. Ne jamais dupliquer ces valeurs ailleurs.
// ============================================================

// ─────────────────────────────────────────────
// CONFIGURATION
// Remplacez ces valeurs par celles de votre projet Supabase :
// Supabase > Settings > API > Project URL & anon key
// ─────────────────────────────────────────────
const SUPABASE_CONFIG = {
  url:    'VOTRE_SUPABASE_URL',   // ex: https://xyzabc.supabase.co
  anonKey:'VOTRE_SUPABASE_ANON_KEY'
};

// ─────────────────────────────────────────────
// CONSTANTES GLOBALES DE L'APPLICATION
// ─────────────────────────────────────────────
const APP_CONFIG = {
  nom:           'ESGIS Examens',
  description:   'Bibliothèque des épreuves ESGIS',
  // Nom du bucket Supabase Storage pour les PDFs
  storageBucket: 'epreuves-pdf',
  // Taille max d'un fichier PDF en octets (10 Mo)
  maxFileSize:   10 * 1024 * 1024,
  // Types MIME acceptés pour les uploads
  allowedTypes:  ['application/pdf'],
  // Durée de session admin en secondes (8 heures)
  sessionTimeout: 8 * 60 * 60,
  // Nombre de tentatives de connexion avant blocage temporaire
  maxLoginAttempts: 5,
  // Durée de blocage après trop de tentatives (en ms) : 15 minutes
  lockoutDuration: 15 * 60 * 1000,
};

// ─────────────────────────────────────────────
// RÔLES ADMIN (miroir des valeurs en base)
// Utilisés partout dans le code pour éviter les typos.
// ─────────────────────────────────────────────
const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN_POLE:  'admin_pole',
};

// ─────────────────────────────────────────────
// ANNÉES D'ÉTUDE disponibles
// ─────────────────────────────────────────────
const ANNEES_ETUDE = [
  { value: 1, label: 'Licence 1 (L1)' },
  { value: 2, label: 'Licence 2 (L2)' },
  { value: 3, label: 'Licence 3 (L3)' },
  { value: 4, label: 'Master 1 (M1)'  },
  { value: 5, label: 'Master 2 (M2)'  },
];

// ─────────────────────────────────────────────
// SESSIONS disponibles
// ─────────────────────────────────────────────
const SESSIONS = ['Normale', 'Rattrapage'];

// ─────────────────────────────────────────────
// INITIALISATION DU CLIENT SUPABASE
// Le client est un singleton — une seule instance
// partagée dans toute l'application.
// ─────────────────────────────────────────────
let _supabaseClient = null;

function getSupabaseClient() {
  if (_supabaseClient) return _supabaseClient;

  // Vérification que la librairie Supabase est chargée
  if (typeof supabase === 'undefined') {
    throw new Error('[Config] Librairie Supabase non chargée. Vérifiez le script dans votre HTML.');
  }

  // Vérification que les clés sont configurées
  if (
    SUPABASE_CONFIG.url     === 'VOTRE_SUPABASE_URL' ||
    SUPABASE_CONFIG.anonKey === 'VOTRE_SUPABASE_ANON_KEY'
  ) {
    console.error('[Config] ⚠️ Clés Supabase non configurées ! Voir js/config/supabase.js');
  }

  _supabaseClient = supabase.createClient(
    SUPABASE_CONFIG.url,
    SUPABASE_CONFIG.anonKey,
    {
      auth: {
        // Stocke la session dans localStorage (persistance entre onglets)
        storage:          window.localStorage,
        autoRefreshToken: true,
        persistSession:   true,
        // Détecte la session depuis l'URL (pour les magic links)
        detectSessionInUrl: true,
      }
    }
  );

  return _supabaseClient;
}

// Export du client pour usage dans les services
const db = getSupabaseClient();
