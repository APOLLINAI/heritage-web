-- ============================================================
-- ESGIS EXAMENS — 02_rls_policies.sql
-- Description : Politiques de sécurité Row Level Security (RLS).
-- RLS garantit que chaque utilisateur ne voit et ne modifie
-- QUE les données auxquelles il a le droit d'accéder,
-- même si quelqu'un contourne le frontend.
-- Exécuter en DEUXIÈME dans l'éditeur SQL Supabase.
-- ============================================================

-- ─────────────────────────────────────────────
-- ACTIVATION DU RLS SUR TOUTES LES TABLES
-- Sans cette activation, les policies ne servent à rien.
-- ─────────────────────────────────────────────
ALTER TABLE pays             ENABLE ROW LEVEL SECURITY;
ALTER TABLE poles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE filieres         ENABLE ROW LEVEL SECURITY;
ALTER TABLE epreuves         ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_profiles   ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs       ENABLE ROW LEVEL SECURITY;

-- ─────────────────────────────────────────────
-- FONCTION HELPER : récupère le rôle de l'utilisateur connecté
-- Utilisée dans toutes les policies pour éviter la répétition.
-- SECURITY DEFINER : s'exécute avec les droits du créateur,
-- pas de l'appelant — évite les escalades de privilèges.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS VARCHAR AS $$
  SELECT role FROM admin_profiles
  WHERE id = auth.uid() AND actif = TRUE
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ─────────────────────────────────────────────
-- FONCTION HELPER : récupère le pole_id de l'admin connecté
-- Retourne NULL si l'utilisateur n'est pas un admin_pole.
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION get_my_pole_id()
RETURNS UUID AS $$
  SELECT pole_id FROM admin_profiles
  WHERE id = auth.uid() AND actif = TRUE AND role = 'admin_pole'
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ─────────────────────────────────────────────
-- FUNCTION HELPER : vérifie si l'utilisateur est super_admin
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM admin_profiles
    WHERE id = auth.uid() AND role = 'super_admin' AND actif = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ─────────────────────────────────────────────
-- FUNCTION HELPER : vérifie si l'utilisateur est admin d'un pôle donné
-- Paramètre : l'UUID du pôle à vérifier
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION is_admin_of_pole(p_pole_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM admin_profiles
    WHERE id = auth.uid()
      AND role = 'admin_pole'
      AND pole_id = p_pole_id
      AND actif = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================================
-- POLICIES : TABLE pays
-- Lecture publique, écriture super_admin uniquement
-- ============================================================
CREATE POLICY "pays_lecture_publique"
  ON pays FOR SELECT
  USING (actif = TRUE); -- les étudiants voient tous les pays actifs

CREATE POLICY "pays_ecriture_super_admin"
  ON pays FOR ALL
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

-- ============================================================
-- POLICIES : TABLE poles
-- Lecture publique, écriture super_admin uniquement
-- ============================================================
CREATE POLICY "poles_lecture_publique"
  ON poles FOR SELECT
  USING (actif = TRUE);

CREATE POLICY "poles_ecriture_super_admin"
  ON poles FOR ALL
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

-- ============================================================
-- POLICIES : TABLE filieres
-- Lecture publique.
-- Écriture : super_admin peut tout faire.
--            admin_pole peut gérer les filières de SON pôle.
-- ============================================================
CREATE POLICY "filieres_lecture_publique"
  ON filieres FOR SELECT
  USING (actif = TRUE);

CREATE POLICY "filieres_super_admin_tout"
  ON filieres FOR ALL
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

CREATE POLICY "filieres_admin_pole_son_pole"
  ON filieres FOR ALL
  USING (is_admin_of_pole(pole_id))
  WITH CHECK (is_admin_of_pole(pole_id));

-- ============================================================
-- POLICIES : TABLE epreuves
-- Lecture publique (toutes les épreuves actives).
-- Ajout : super_admin + admin_pole de la filière concernée.
-- Suppression : super_admin + admin_pole de la filière concernée.
-- Un admin_pole NE PEUT PAS modifier les épreuves des autres pôles.
-- ============================================================
CREATE POLICY "epreuves_lecture_publique"
  ON epreuves FOR SELECT
  USING (actif = TRUE);

CREATE POLICY "epreuves_super_admin_tout"
  ON epreuves FOR ALL
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

-- INSERT : l'admin_pole ne peut ajouter que dans son pôle
CREATE POLICY "epreuves_admin_pole_insert"
  ON epreuves FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM filieres f
      WHERE f.id = filiere_id
        AND is_admin_of_pole(f.pole_id)
    )
  );

-- DELETE : l'admin_pole ne peut supprimer que dans son pôle
CREATE POLICY "epreuves_admin_pole_delete"
  ON epreuves FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM filieres f
      WHERE f.id = filiere_id
        AND is_admin_of_pole(f.pole_id)
    )
  );

-- UPDATE : l'admin_pole peut modifier les métadonnées dans son pôle
CREATE POLICY "epreuves_admin_pole_update"
  ON epreuves FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM filieres f
      WHERE f.id = filiere_id
        AND is_admin_of_pole(f.pole_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM filieres f
      WHERE f.id = filiere_id
        AND is_admin_of_pole(f.pole_id)
    )
  );

-- ============================================================
-- POLICIES : TABLE admin_profiles
-- Chaque admin voit son propre profil.
-- Le super_admin voit et gère tous les profils.
-- ============================================================

-- Un admin peut lire son propre profil
CREATE POLICY "admin_profiles_lecture_self"
  ON admin_profiles FOR SELECT
  USING (id = auth.uid());

-- Le super_admin peut lire tous les profils
CREATE POLICY "admin_profiles_lecture_super_admin"
  ON admin_profiles FOR SELECT
  USING (is_super_admin());

-- Seul le super_admin peut créer/modifier/supprimer des comptes
CREATE POLICY "admin_profiles_ecriture_super_admin"
  ON admin_profiles FOR ALL
  USING (is_super_admin())
  WITH CHECK (is_super_admin());

-- ============================================================
-- POLICIES : TABLE audit_logs
-- Écriture par n'importe quel admin authentifié (via fonctions).
-- Lecture réservée au super_admin (pour audit).
-- JAMAIS de suppression autorisée — journal immuable.
-- ============================================================
CREATE POLICY "audit_lecture_super_admin"
  ON audit_logs FOR SELECT
  USING (is_super_admin());

CREATE POLICY "audit_insert_admins"
  ON audit_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Interdire explicitement UPDATE et DELETE sur audit_logs
-- (les policies non définies = refus par défaut avec RLS activé)

-- ============================================================
-- STORAGE : Bucket pour les PDFs des épreuves
-- Créer manuellement dans Supabase > Storage > New bucket
-- Nom : "epreuves-pdf"  |  Public : OUI (lecture publique)
-- ============================================================

-- Policy Storage : lecture publique des PDFs
-- (À appliquer dans Supabase > Storage > Policies)
-- SELECT : true  (tout le monde peut télécharger)
-- INSERT : auth.uid() IS NOT NULL AND (is_super_admin() OR get_my_pole_id() IS NOT NULL)
-- DELETE : auth.uid() IS NOT NULL AND (is_super_admin() OR get_my_pole_id() IS NOT NULL)

-- Note : Les policies storage ne peuvent pas être créées via SQL pur,
-- elles se configurent dans l'interface Supabase Storage.
-- Voir README.md section "Configuration Storage" pour les détails.
