-- ============================================================
-- ESGIS EXAMENS — 03_functions.sql
-- Description : Fonctions PostgreSQL sécurisées pour les
-- opérations critiques (audit, stats, recherche).
-- Toutes les fonctions utilisent SECURITY DEFINER pour
-- s'exécuter avec des droits contrôlés.
-- Exécuter en TROISIÈME dans l'éditeur SQL Supabase.
-- ============================================================

-- ─────────────────────────────────────────────
-- FONCTION : log_action
-- Enregistre une action dans audit_logs.
-- Appelée depuis le backend après chaque opération sensible.
-- Paramètres :
--   p_action     : type d'action ("INSERT", "DELETE", etc.)
--   p_table_name : table concernée
--   p_record_id  : UUID de l'enregistrement
--   p_details    : données JSON supplémentaires
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION log_action(
  p_action      VARCHAR,
  p_table_name  VARCHAR,
  p_record_id   UUID,
  p_details     JSONB DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
  v_email VARCHAR;
BEGIN
  -- Récupère l'email de l'utilisateur connecté
  SELECT email INTO v_email
  FROM admin_profiles
  WHERE id = auth.uid();

  INSERT INTO audit_logs (user_id, user_email, action, table_name, record_id, details)
  VALUES (auth.uid(), v_email, p_action, p_table_name, p_record_id, p_details);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ─────────────────────────────────────────────
-- FONCTION : get_stats_super_admin
-- Retourne les statistiques globales pour le dashboard
-- du super_admin. Accessible uniquement par le super_admin.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_stats_super_admin()
RETURNS JSON AS $$
BEGIN
  -- Vérifie que l'appelant est bien super_admin
  IF NOT is_super_admin() THEN
    RAISE EXCEPTION 'Accès non autorisé';
  END IF;

  RETURN (
    SELECT json_build_object(
      'total_pays',      (SELECT COUNT(*) FROM pays WHERE actif = TRUE),
      'total_poles',     (SELECT COUNT(*) FROM poles WHERE actif = TRUE),
      'total_filieres',  (SELECT COUNT(*) FROM filieres WHERE actif = TRUE),
      'total_epreuves',  (SELECT COUNT(*) FROM epreuves WHERE actif = TRUE),
      'total_admins',    (SELECT COUNT(*) FROM admin_profiles WHERE actif = TRUE),
      'epreuves_recentes', (
        SELECT json_agg(e)
        FROM (
          SELECT ep.id, ep.titre, ep.annee_etude, ep.session,
                 ep.created_at, f.nom AS filiere, p.nom AS pole
          FROM epreuves ep
          JOIN filieres f ON f.id = ep.filiere_id
          JOIN poles p    ON p.id = f.pole_id
          WHERE ep.actif = TRUE
          ORDER BY ep.created_at DESC
          LIMIT 10
        ) e
      )
    )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ─────────────────────────────────────────────
-- FONCTION : get_stats_admin_pole
-- Retourne les statistiques du pôle de l'admin connecté.
-- Accessible uniquement par un admin_pole authentifié.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_stats_admin_pole()
RETURNS JSON AS $$
DECLARE
  v_pole_id UUID;
BEGIN
  -- Récupère le pôle de l'admin connecté
  v_pole_id := get_my_pole_id();

  IF v_pole_id IS NULL THEN
    RAISE EXCEPTION 'Accès non autorisé ou aucun pôle assigné';
  END IF;

  RETURN (
    SELECT json_build_object(
      'pole', (SELECT json_build_object('id', p.id, 'nom', p.nom, 'emoji', p.emoji)
               FROM poles p WHERE p.id = v_pole_id),
      'total_filieres', (
        SELECT COUNT(*) FROM filieres
        WHERE pole_id = v_pole_id AND actif = TRUE
      ),
      'total_epreuves', (
        SELECT COUNT(*) FROM epreuves ep
        JOIN filieres f ON f.id = ep.filiere_id
        WHERE f.pole_id = v_pole_id AND ep.actif = TRUE
      ),
      'epreuves_recentes', (
        SELECT json_agg(e)
        FROM (
          SELECT ep.id, ep.titre, ep.annee_etude, ep.session,
                 ep.created_at, f.nom AS filiere
          FROM epreuves ep
          JOIN filieres f ON f.id = ep.filiere_id
          WHERE f.pole_id = v_pole_id AND ep.actif = TRUE
          ORDER BY ep.created_at DESC
          LIMIT 8
        ) e
      )
    )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ─────────────────────────────────────────────
-- FONCTION : search_epreuves
-- Recherche full-text dans les épreuves (usage public).
-- Paramètres :
--   p_query      : terme de recherche (peut être vide)
--   p_pole_id    : filtre par pôle (optionnel)
--   p_filiere_id : filtre par filière (optionnel)
--   p_annee      : filtre par année d'étude (optionnel)
--   p_session    : filtre par session (optionnel)
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION search_epreuves(
  p_query       TEXT    DEFAULT NULL,
  p_pays_id     UUID    DEFAULT NULL,
  p_pole_id     UUID    DEFAULT NULL,
  p_filiere_id  UUID    DEFAULT NULL,
  p_annee       SMALLINT DEFAULT NULL,
  p_session     TEXT    DEFAULT NULL
)
RETURNS TABLE (
  id              UUID,
  titre           TEXT,
  matiere         TEXT,
  annee_etude     SMALLINT,
  session         TEXT,
  annee_academique TEXT,
  fichier_url     TEXT,
  fichier_nom     TEXT,
  created_at      TIMESTAMPTZ,
  filiere_nom     TEXT,
  pole_nom        TEXT,
  pays_nom        TEXT,
  pays_code       TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ep.id,
    ep.titre::TEXT,
    ep.matiere::TEXT,
    ep.annee_etude,
    ep.session::TEXT,
    ep.annee_academique::TEXT,
    ep.fichier_url::TEXT,
    ep.fichier_nom::TEXT,
    ep.created_at,
    f.nom::TEXT   AS filiere_nom,
    po.nom::TEXT  AS pole_nom,
    pa.nom::TEXT  AS pays_nom,
    pa.code::TEXT AS pays_code
  FROM epreuves ep
  JOIN filieres f  ON f.id  = ep.filiere_id
  JOIN poles    po ON po.id = f.pole_id
  JOIN pays     pa ON pa.id = po.pays_id
  WHERE ep.actif = TRUE
    AND f.actif  = TRUE
    AND po.actif = TRUE
    AND pa.actif = TRUE
    -- Filtre par recherche textuelle (insensible à la casse)
    AND (
      p_query IS NULL OR p_query = '' OR
      ep.titre   ILIKE '%' || p_query || '%' OR
      ep.matiere ILIKE '%' || p_query || '%' OR
      f.nom      ILIKE '%' || p_query || '%'
    )
    -- Filtres optionnels
    AND (p_pays_id    IS NULL OR pa.id            = p_pays_id)
    AND (p_pole_id    IS NULL OR po.id            = p_pole_id)
    AND (p_filiere_id IS NULL OR ep.filiere_id    = p_filiere_id)
    AND (p_annee      IS NULL OR ep.annee_etude   = p_annee)
    AND (p_session    IS NULL OR ep.session       = p_session)
  ORDER BY ep.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ─────────────────────────────────────────────
-- FONCTION : update_derniere_connexion
-- Met à jour le timestamp de dernière connexion d'un admin.
-- Appelée après chaque login réussi.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_derniere_connexion()
RETURNS VOID AS $$
BEGIN
  UPDATE admin_profiles
  SET derniere_connexion = NOW()
  WHERE id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ─────────────────────────────────────────────
-- FONCTION : get_arborescence_publique
-- Retourne l'arborescence complète pays > pôles > filières
-- pour l'interface publique étudiant.
-- Optimisé : 1 seule requête au lieu de N requêtes.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_arborescence_publique()
RETURNS JSON AS $$
BEGIN
  RETURN (
    SELECT json_agg(
      json_build_object(
        'id',    pa.id,
        'nom',   pa.nom,
        'code',  pa.code,
        'emoji', pa.emoji,
        'poles', (
          SELECT json_agg(
            json_build_object(
              'id',          po.id,
              'nom',         po.nom,
              'description', po.description,
              'emoji',       po.emoji,
              'couleur',     po.couleur,
              'nb_filieres', (SELECT COUNT(*) FROM filieres f WHERE f.pole_id = po.id AND f.actif = TRUE),
              'nb_epreuves', (
                SELECT COUNT(*) FROM epreuves ep
                JOIN filieres f ON f.id = ep.filiere_id
                WHERE f.pole_id = po.id AND ep.actif = TRUE
              )
            )
          )
          FROM poles po
          WHERE po.pays_id = pa.id AND po.actif = TRUE
          ORDER BY po.nom
        )
      )
    )
    FROM pays pa
    WHERE pa.actif = TRUE
    ORDER BY pa.nom
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;
