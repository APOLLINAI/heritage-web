// ============================================================
// js/services/auth.service.js
// Description : Tout ce qui concerne l'authentification.
// - Connexion / déconnexion des admins
// - Lecture et vérification de la session active
// - Récupération du profil admin (rôle, pôle assigné)
// Utilise Supabase Auth (JWT) côté serveur.
// ============================================================

const AuthService = (() => {

  // ─────────────────────────────────────────────
  // CONNEXION ADMIN
  // Vérifie d'abord le rate-limiting côté client,
  // puis authentifie via Supabase Auth.
  // Retourne { success, admin, error }
  // ─────────────────────────────────────────────
  async function login(email, password) {
    // 1. Vérification brute-force (protection côté client)
    if (Security.isLockedOut()) {
      const minutes = Security.getRemainingLockoutTime();
      return {
        success: false,
        error: `Trop de tentatives. Réessayez dans ${minutes} minute(s).`
      };
    }

    // 2. Validation des entrées avant envoi
    const cleanEmail = Security.sanitizeString(email, 255).toLowerCase();
    if (!Security.validateEmail(cleanEmail)) {
      return { success: false, error: 'Adresse email invalide' };
    }
    if (!password || password.length < 6) {
      return { success: false, error: 'Mot de passe trop court' };
    }

    try {
      // 3. Authentification via Supabase Auth
      const { data, error } = await db.auth.signInWithPassword({
        email:    cleanEmail,
        password: password
      });

      if (error) {
        // Enregistre la tentative échouée
        const attempts = Security.recordFailedAttempt();
        const remaining = APP_CONFIG.maxLoginAttempts - attempts;
        const msg = Helpers.parseSupabaseError(error);
        return {
          success: false,
          error: remaining > 0
            ? `${msg} (${remaining} tentative(s) restante(s))`
            : msg
        };
      }

      // 4. Récupère le profil admin depuis admin_profiles
      const profile = await getAdminProfile(data.user.id);

      if (!profile) {
        // L'utilisateur existe dans Auth mais n'est pas admin
        await db.auth.signOut();
        Security.recordFailedAttempt();
        return {
          success: false,
          error: 'Accès non autorisé. Ce compte n\'a pas les droits administrateur.'
        };
      }

      if (!profile.actif) {
        await db.auth.signOut();
        return { success: false, error: 'Ce compte est désactivé.' };
      }

      // 5. Mise à jour de la dernière connexion (fire & forget)
      db.rpc('update_derniere_connexion').then(() => {});

      // 6. Log de l'action dans audit_logs
      db.rpc('log_action', {
        p_action:     'LOGIN',
        p_table_name: 'admin_profiles',
        p_record_id:  profile.id,
        p_details:    { email: cleanEmail }
      }).then(() => {});

      // 7. Réinitialise le compteur de tentatives
      Security.resetAttempts();

      return { success: true, admin: profile };

    } catch (err) {
      console.error('[AuthService] Erreur login:', err);
      return { success: false, error: 'Erreur de connexion. Vérifiez votre connexion internet.' };
    }
  }

  // ─────────────────────────────────────────────
  // DÉCONNEXION
  // ─────────────────────────────────────────────
  async function logout() {
    try {
      // Log avant déconnexion (la session sera invalide après)
      const session = await getSession();
      if (session) {
        await db.rpc('log_action', {
          p_action:     'LOGOUT',
          p_table_name: 'admin_profiles',
          p_record_id:  session.id,
          p_details:    {}
        });
      }
      await db.auth.signOut();
      return { success: true };
    } catch (err) {
      console.error('[AuthService] Erreur logout:', err);
      // Force la déconnexion même en cas d'erreur
      return { success: true };
    }
  }

  // ─────────────────────────────────────────────
  // SESSION ACTIVE
  // Retourne le profil admin si une session valide
  // existe, null sinon.
  // ─────────────────────────────────────────────
  async function getSession() {
    try {
      const { data: { user } } = await db.auth.getUser();
      if (!user) return null;

      const profile = await getAdminProfile(user.id);
      if (!profile || !profile.actif) return null;

      return profile;
    } catch {
      return null;
    }
  }

  // ─────────────────────────────────────────────
  // PROFIL ADMIN
  // Récupère les données admin_profiles pour un user_id.
  // ─────────────────────────────────────────────
  async function getAdminProfile(userId) {
    try {
      const { data, error } = await db
        .from('admin_profiles')
        .select(`
          id, nom, email, role, actif, derniere_connexion,
          pole:pole_id (
            id, nom, emoji, couleur,
            pays:pays_id ( id, nom, code, emoji )
          )
        `)
        .eq('id', userId)
        .single();

      if (error || !data) return null;
      return data;
    } catch {
      return null;
    }
  }

  // ─────────────────────────────────────────────
  // VÉRIFICATION RÔLE
  // Fonctions helper pour vérifier les droits
  // dans les composants UI sans répétition.
  // ─────────────────────────────────────────────
  function isSuperAdmin(admin) {
    return admin && admin.role === ROLES.SUPER_ADMIN;
  }

  function isAdminPole(admin) {
    return admin && admin.role === ROLES.ADMIN_POLE;
  }

  function canManagePole(admin, poleId) {
    if (isSuperAdmin(admin)) return true;
    return isAdminPole(admin) && admin.pole?.id === poleId;
  }

  // ─────────────────────────────────────────────
  // CHANGEMENT DE MOT DE PASSE
  // ─────────────────────────────────────────────
  async function changePassword(newPassword) {
    const validation = Security.validatePassword(newPassword);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(', ') };
    }
    const { error } = await db.auth.updateUser({ password: newPassword });
    if (error) return { success: false, error: Helpers.parseSupabaseError(error) };
    return { success: true };
  }

  return {
    login,
    logout,
    getSession,
    getAdminProfile,
    isSuperAdmin,
    isAdminPole,
    canManagePole,
    changePassword,
  };

})();
