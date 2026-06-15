// ============================================================
// js/services/poles.service.js
// Description : Toutes les opérations CRUD sur les pôles.
// Accessible uniquement au super_admin (enforced par RLS).
// ============================================================

const PolesService = (() => {

  // ─── LECTURE ─────────────────────────────────
  // Récupère tous les pôles avec leur pays et stats
  async function getAll() {
    const { data, error } = await db
      .from('poles')
      .select(`
        id, nom, description, emoji, couleur, actif, created_at,
        pays:pays_id ( id, nom, code, emoji )
      `)
      .eq('actif', true)
      .order('nom');
    if (error) throw error;
    return data || [];
  }

  async function getById(id) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');
    const { data, error } = await db
      .from('poles')
      .select(`id, nom, description, emoji, couleur, actif, pays:pays_id(id, nom, code, emoji)`)
      .eq('id', id)
      .single();
    if (error) throw error;
    return data;
  }

  async function getByPays(paysId) {
    if (!Security.isValidUUID(paysId)) throw new Error('ID invalide');
    const { data, error } = await db
      .from('poles')
      .select(`id, nom, description, emoji, couleur, pays:pays_id(id, nom, code, emoji)`)
      .eq('pays_id', paysId)
      .eq('actif', true)
      .order('nom');
    if (error) throw error;
    return data || [];
  }

  // ─── ARBORESCENCE COMPLÈTE (public) ──────────
  async function getArborescence() {
    const { data, error } = await db.rpc('get_arborescence_publique');
    if (error) throw error;
    return data || [];
  }

  // ─── CRÉATION (super_admin) ───────────────────
  async function create(payload) {
    const clean = {
      pays_id:     payload.pays_id,
      nom:         Security.sanitizeString(payload.nom, 150),
      description: Security.sanitizeString(payload.description || '', 500),
      emoji:       Security.sanitizeString(payload.emoji || '🏫', 10),
      couleur:     payload.couleur || '#2d5a8e',
    };
    if (!clean.nom) throw new Error('Le nom du pôle est obligatoire');
    if (!Security.isValidUUID(clean.pays_id)) throw new Error('Pays invalide');

    const { data, error } = await db.from('poles').insert(clean).select().single();
    if (error) throw error;

    await db.rpc('log_action', { p_action:'INSERT', p_table_name:'poles', p_record_id:data.id, p_details:{nom:clean.nom} });
    return data;
  }

  // ─── MODIFICATION (super_admin) ───────────────
  async function update(id, payload) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');
    const clean = {
      nom:         Security.sanitizeString(payload.nom, 150),
      description: Security.sanitizeString(payload.description || '', 500),
      emoji:       Security.sanitizeString(payload.emoji || '🏫', 10),
      couleur:     payload.couleur || '#2d5a8e',
    };
    if (!clean.nom) throw new Error('Le nom du pôle est obligatoire');

    const { data, error } = await db.from('poles').update(clean).eq('id', id).select().single();
    if (error) throw error;
    await db.rpc('log_action', { p_action:'UPDATE', p_table_name:'poles', p_record_id:id, p_details:clean });
    return data;
  }

  // ─── SUPPRESSION LOGIQUE (super_admin) ────────
  // Soft delete : on passe actif=false au lieu de supprimer.
  async function remove(id) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');
    const { error } = await db.from('poles').update({ actif: false }).eq('id', id);
    if (error) throw error;
    await db.rpc('log_action', { p_action:'DELETE', p_table_name:'poles', p_record_id:id, p_details:{} });
  }

  return { getAll, getById, getByPays, getArborescence, create, update, remove };
})();


// ============================================================
// js/services/filieres.service.js
// Description : Opérations CRUD sur les filières.
// - super_admin : tout
// - admin_pole  : filières de son pôle uniquement (RLS)
// ============================================================

const FilieresService = (() => {

  async function getByPole(poleId) {
    if (!Security.isValidUUID(poleId)) throw new Error('ID invalide');
    const { data, error } = await db
      .from('filieres')
      .select('id, nom, description, partagee, filiere_ref, actif, created_at')
      .eq('pole_id', poleId)
      .eq('actif', true)
      .order('nom');
    if (error) throw error;
    return data || [];
  }

  async function getById(id) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');
    const { data, error } = await db
      .from('filieres')
      .select(`id, nom, description, partagee, actif, pole:pole_id(id, nom, emoji, couleur, pays:pays_id(id, nom, code, emoji))`)
      .eq('id', id)
      .single();
    if (error) throw error;
    return data;
  }

  async function create(payload) {
    const clean = {
      pole_id:     payload.pole_id,
      nom:         Security.sanitizeString(payload.nom, 150),
      description: Security.sanitizeString(payload.description || '', 500),
      partagee:    Boolean(payload.partagee),
      filiere_ref: payload.filiere_ref || null,
    };
    if (!clean.nom) throw new Error('Le nom de la filière est obligatoire');
    if (!Security.isValidUUID(clean.pole_id)) throw new Error('Pôle invalide');
    if (clean.filiere_ref && !Security.isValidUUID(clean.filiere_ref)) clean.filiere_ref = null;

    const { data, error } = await db.from('filieres').insert(clean).select().single();
    if (error) throw error;
    await db.rpc('log_action', { p_action:'INSERT', p_table_name:'filieres', p_record_id:data.id, p_details:{nom:clean.nom} });
    return data;
  }

  async function update(id, payload) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');
    const clean = {
      nom:         Security.sanitizeString(payload.nom, 150),
      description: Security.sanitizeString(payload.description || '', 500),
      partagee:    Boolean(payload.partagee),
    };
    if (!clean.nom) throw new Error('Le nom de la filière est obligatoire');

    const { data, error } = await db.from('filieres').update(clean).eq('id', id).select().single();
    if (error) throw error;
    await db.rpc('log_action', { p_action:'UPDATE', p_table_name:'filieres', p_record_id:id, p_details:clean });
    return data;
  }

  async function remove(id) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');
    const { error } = await db.from('filieres').update({ actif: false }).eq('id', id);
    if (error) throw error;
    await db.rpc('log_action', { p_action:'DELETE', p_table_name:'filieres', p_record_id:id, p_details:{} });
  }

  return { getByPole, getById, create, update, remove };
})();


// ============================================================
// js/services/epreuves.service.js
// Description : Opérations sur les épreuves (documents PDF).
// - Lecture : publique
// - Ajout/Suppression : super_admin + admin du pôle concerné
// - Upload/Delete fichier : Supabase Storage
// ============================================================

const EpreuvesService = (() => {

  // ─── RECHERCHE PUBLIQUE ───────────────────────
  async function search(filters = {}) {
    const { data, error } = await db.rpc('search_epreuves', {
      p_query:      filters.query      || null,
      p_pays_id:    filters.pays_id    || null,
      p_pole_id:    filters.pole_id    || null,
      p_filiere_id: filters.filiere_id || null,
      p_annee:      filters.annee      || null,
      p_session:    filters.session    || null,
    });
    if (error) throw error;
    return data || [];
  }

  async function getByFiliere(filiereId) {
    if (!Security.isValidUUID(filiereId)) throw new Error('ID invalide');
    const { data, error } = await db
      .from('epreuves')
      .select('id, titre, matiere, annee_etude, session, annee_academique, fichier_url, fichier_nom, fichier_taille, created_at, ajoute_par')
      .eq('filiere_id', filiereId)
      .eq('actif', true)
      .order('annee_etude')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  // ─── AJOUT AVEC UPLOAD PDF ────────────────────
  async function create(payload, fichier) {
    // 1. Validation du fichier
    const fileValidation = await Security.validatePdfFile(fichier);
    if (!fileValidation.valid) {
      throw new Error(fileValidation.errors.join(', '));
    }

    // 2. Validation des métadonnées
    const clean = {
      filiere_id:      payload.filiere_id,
      titre:           Security.sanitizeString(payload.titre, 255),
      matiere:         Security.sanitizeString(payload.matiere, 150),
      annee_etude:     parseInt(payload.annee_etude),
      session:         payload.session,
      annee_academique: Security.sanitizeString(payload.annee_academique, 9),
    };

    if (!clean.titre)     throw new Error('Le titre est obligatoire');
    if (!clean.matiere)   throw new Error('La matière est obligatoire');
    if (!Security.isValidUUID(clean.filiere_id)) throw new Error('Filière invalide');
    if (![1,2,3,4,5].includes(clean.annee_etude)) throw new Error('Année invalide');
    if (!['Normale','Rattrapage'].includes(clean.session)) throw new Error('Session invalide');
    if (!Security.validateAnneeAcademique(clean.annee_academique)) throw new Error('Année académique invalide (format: 2023-2024)');

    // 3. Upload du fichier dans Supabase Storage
    const safeName   = Security.generateSafeFilename(fichier.name);
    const storagePath = `${clean.filiere_id}/${safeName}`;

    const { error: uploadError } = await db.storage
      .from(APP_CONFIG.storageBucket)
      .upload(storagePath, fichier, {
        contentType: 'application/pdf',
        cacheControl: '3600',
        upsert: false // pas d'écrasement silencieux
      });

    if (uploadError) throw new Error('Erreur upload : ' + uploadError.message);

    // 4. Récupère l'URL publique du fichier
    const { data: urlData } = db.storage
      .from(APP_CONFIG.storageBucket)
      .getPublicUrl(storagePath);

    // 5. Insertion en base avec l'URL
    const { data, error } = await db.from('epreuves').insert({
      ...clean,
      fichier_url:    urlData.publicUrl,
      fichier_nom:    fichier.name,
      fichier_taille: fichier.size,
    }).select().single();

    if (error) {
      // Si l'insertion échoue, supprime le fichier uploadé
      await db.storage.from(APP_CONFIG.storageBucket).remove([storagePath]);
      throw error;
    }

    await db.rpc('log_action', {
      p_action:'INSERT', p_table_name:'epreuves',
      p_record_id:data.id, p_details:{ titre:clean.titre, filiere_id:clean.filiere_id }
    });
    return data;
  }

  // ─── SUPPRESSION ─────────────────────────────
  async function remove(id) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');

    // Récupère d'abord l'URL pour supprimer le fichier Storage
    const { data: epreuve } = await db.from('epreuves').select('fichier_url, filiere_id').eq('id', id).single();

    // Soft delete en base
    const { error } = await db.from('epreuves').update({ actif: false }).eq('id', id);
    if (error) throw error;

    // Suppression physique du fichier PDF dans Storage
    if (epreuve?.fichier_url) {
      const path = _extractStoragePath(epreuve.fichier_url);
      if (path) {
        await db.storage.from(APP_CONFIG.storageBucket).remove([path]);
      }
    }

    await db.rpc('log_action', { p_action:'DELETE', p_table_name:'epreuves', p_record_id:id, p_details:{} });
  }

  // ─── MISE À JOUR MÉTADONNÉES UNIQUEMENT ───────
  async function updateMeta(id, payload) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');
    const clean = {
      titre:   Security.sanitizeString(payload.titre, 255),
      matiere: Security.sanitizeString(payload.matiere, 150),
      session: payload.session,
      annee_etude: parseInt(payload.annee_etude),
      annee_academique: Security.sanitizeString(payload.annee_academique, 9),
    };
    if (!clean.titre) throw new Error('Le titre est obligatoire');
    const { data, error } = await db.from('epreuves').update(clean).eq('id', id).select().single();
    if (error) throw error;
    await db.rpc('log_action', { p_action:'UPDATE', p_table_name:'epreuves', p_record_id:id, p_details:clean });
    return data;
  }

  // Extrait le chemin relatif depuis une URL Supabase Storage publique
  function _extractStoragePath(url) {
    try {
      const marker = `/object/public/${APP_CONFIG.storageBucket}/`;
      const idx = url.indexOf(marker);
      return idx !== -1 ? url.substring(idx + marker.length) : null;
    } catch { return null; }
  }

  return { search, getByFiliere, create, remove, updateMeta };
})();


// ============================================================
// js/services/admins.service.js
// Description : Gestion des comptes administrateurs.
// Réservé au super_admin (enforced par RLS).
// ============================================================

const AdminsService = (() => {

  async function getAll() {
    const { data, error } = await db
      .from('admin_profiles')
      .select(`id, nom, email, role, actif, derniere_connexion, created_at, pole:pole_id(id, nom, emoji, pays:pays_id(id, nom, code))`)
      .order('role')
      .order('nom');
    if (error) throw error;
    return data || [];
  }

  // Crée un compte admin : d'abord dans Supabase Auth, puis admin_profiles
  async function create(payload) {
    const cleanEmail = Security.sanitizeString(payload.email, 255).toLowerCase();
    const cleanNom   = Security.sanitizeString(payload.nom, 150);

    if (!Security.validateEmail(cleanEmail)) throw new Error('Email invalide');
    if (!cleanNom) throw new Error('Le nom est obligatoire');
    if (payload.role === ROLES.ADMIN_POLE && !payload.pole_id) throw new Error('Un pôle doit être assigné');

    const pwdValidation = Security.validatePassword(payload.password);
    if (!pwdValidation.valid) throw new Error(pwdValidation.errors.join(', '));

    // Utilise la fonction Admin Supabase pour créer l'utilisateur
    // Note : nécessite la service_role key côté serveur.
    // Pour le MVP, on utilise l'invitation par email.
    const { data, error } = await db.auth.admin.createUser({
      email:    cleanEmail,
      password: payload.password,
      email_confirm: true, // pas de confirmation email requise
    });
    if (error) throw new Error(Helpers.parseSupabaseError(error));

    // Insère le profil admin
    const { error: profileError } = await db.from('admin_profiles').insert({
      id:      data.user.id,
      nom:     cleanNom,
      email:   cleanEmail,
      role:    payload.role || ROLES.ADMIN_POLE,
      pole_id: payload.pole_id || null,
    });

    if (profileError) throw profileError;

    await db.rpc('log_action', {
      p_action:'INSERT', p_table_name:'admin_profiles',
      p_record_id:data.user.id, p_details:{ email:cleanEmail, role:payload.role }
    });
    return data.user;
  }

  async function toggleActif(id, actif) {
    if (!Security.isValidUUID(id)) throw new Error('ID invalide');
    const { error } = await db.from('admin_profiles').update({ actif }).eq('id', id);
    if (error) throw error;
    await db.rpc('log_action', { p_action: actif ? 'ACTIVATE' : 'DEACTIVATE', p_table_name:'admin_profiles', p_record_id:id, p_details:{} });
  }

  async function getPaysAndPoles() {
    const { data, error } = await db
      .from('poles')
      .select('id, nom, emoji, couleur, pays:pays_id(id, nom, code, emoji)')
      .eq('actif', true)
      .order('nom');
    if (error) throw error;
    return data || [];
  }

  return { getAll, create, toggleActif, getPaysAndPoles };
})();
