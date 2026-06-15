-- ============================================================
-- ESGIS EXAMENS — 01_schema.sql
-- Description : Création de toutes les tables, relations et
--               contraintes de la base de données.
-- Exécuter en PREMIER dans l'éditeur SQL Supabase.
-- ============================================================

-- Active l'extension UUID pour générer des identifiants uniques
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────────
-- TABLE : pays
-- Représente les 3 pays où ESGIS est présent
-- (Togo, Bénin, Gabon)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pays (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom         VARCHAR(100) NOT NULL UNIQUE,   -- ex: "Togo"
  code        CHAR(2)      NOT NULL UNIQUE,   -- ex: "TG", "BJ", "GA"
  emoji       VARCHAR(10),                    -- drapeau emoji
  actif       BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- TABLE : poles
-- Chaque pays a un ou plusieurs pôles.
-- Togo → 3 pôles, Bénin → 1, Gabon → 1
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS poles (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pays_id     UUID         NOT NULL REFERENCES pays(id) ON DELETE CASCADE,
  nom         VARCHAR(150) NOT NULL,          -- ex: "Adidogomé"
  description TEXT,
  emoji       VARCHAR(10)  DEFAULT '🏫',
  couleur     VARCHAR(7)   DEFAULT '#2d5a8e', -- couleur hex pour l'UI
  actif       BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

  -- Un même nom de pôle ne peut pas exister deux fois dans le même pays
  UNIQUE (pays_id, nom)
);

-- ─────────────────────────────────────────────
-- TABLE : filieres
-- Filière appartient à UN pôle.
-- Le champ "partagee" permet de marquer les filières
-- communes à plusieurs pôles (prévu pour évolution future).
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS filieres (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pole_id       UUID         NOT NULL REFERENCES poles(id) ON DELETE CASCADE,
  nom           VARCHAR(150) NOT NULL,        -- ex: "Informatique"
  description   TEXT,
  partagee      BOOLEAN      NOT NULL DEFAULT FALSE, -- filière commune entre pôles ?
  filiere_ref   UUID         REFERENCES filieres(id) ON DELETE SET NULL,
  -- filiere_ref : si partagee=TRUE, pointe vers la filière "source"
  actif         BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

  UNIQUE (pole_id, nom)
);

-- ─────────────────────────────────────────────
-- TABLE : epreuves
-- Document PDF d'une épreuve passée.
-- Liée à une filière, classée par année d'étude.
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS epreuves (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  filiere_id      UUID         NOT NULL REFERENCES filieres(id) ON DELETE CASCADE,
  titre           VARCHAR(255) NOT NULL,        -- ex: "Algorithmique L2 2023"
  matiere         VARCHAR(150) NOT NULL,        -- ex: "Algorithmique"
  annee_etude     SMALLINT     NOT NULL CHECK (annee_etude BETWEEN 1 AND 5),
  -- 1=L1, 2=L2, 3=L3, 4=M1, 5=M2
  session         VARCHAR(20)  NOT NULL CHECK (session IN ('Normale','Rattrapage')),
  annee_academique VARCHAR(9)  NOT NULL,        -- ex: "2023-2024"
  fichier_url     TEXT,                         -- URL Supabase Storage
  fichier_nom     VARCHAR(255),                 -- nom original du fichier
  fichier_taille  INTEGER,                      -- taille en octets
  -- Qui a ajouté ce document (traçabilité)
  ajoute_par      UUID         REFERENCES auth.users(id) ON DELETE SET NULL,
  actif           BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- TABLE : admin_profiles
-- Étend auth.users (Supabase Auth) avec le rôle
-- et le pôle assigné pour les admins de pôle.
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS admin_profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  -- L'ID correspond exactement à l'utilisateur Supabase Auth
  nom         VARCHAR(150) NOT NULL,
  email       VARCHAR(255) NOT NULL UNIQUE,
  role        VARCHAR(20)  NOT NULL DEFAULT 'admin_pole'
                           CHECK (role IN ('super_admin', 'admin_pole')),
  pole_id     UUID         REFERENCES poles(id) ON DELETE SET NULL,
  -- pole_id : NULL si super_admin, obligatoire si admin_pole
  actif       BOOLEAN      NOT NULL DEFAULT TRUE,
  derniere_connexion TIMESTAMPTZ,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

  -- Contrainte : un admin_pole DOIT avoir un pole_id
  CONSTRAINT admin_pole_requires_pole
    CHECK (
      (role = 'super_admin' AND pole_id IS NULL) OR
      (role = 'admin_pole'  AND pole_id IS NOT NULL)
    )
);

-- ─────────────────────────────────────────────
-- TABLE : audit_logs
-- Journal de toutes les actions sensibles.
-- Sécurité : traçabilité complète (qui a fait quoi, quand).
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID         REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email  VARCHAR(255),                   -- copie de l'email au moment de l'action
  action      VARCHAR(50)  NOT NULL,          -- ex: "INSERT", "DELETE", "LOGIN"
  table_name  VARCHAR(50),                    -- table concernée
  record_id   UUID,                           -- ID de l'enregistrement concerné
  details     JSONB,                          -- données supplémentaires
  ip_address  INET,                           -- adresse IP (si disponible)
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- INDEX : optimisation des requêtes fréquentes
-- ─────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_poles_pays       ON poles(pays_id);
CREATE INDEX IF NOT EXISTS idx_filieres_pole    ON filieres(pole_id);
CREATE INDEX IF NOT EXISTS idx_epreuves_filiere ON epreuves(filiere_id);
CREATE INDEX IF NOT EXISTS idx_epreuves_annee   ON epreuves(annee_etude);
CREATE INDEX IF NOT EXISTS idx_epreuves_session ON epreuves(session);
CREATE INDEX IF NOT EXISTS idx_admin_role       ON admin_profiles(role);
CREATE INDEX IF NOT EXISTS idx_admin_pole       ON admin_profiles(pole_id);
CREATE INDEX IF NOT EXISTS idx_audit_user       ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created    ON audit_logs(created_at DESC);

-- ─────────────────────────────────────────────
-- TRIGGERS : mise à jour automatique de updated_at
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_pays_updated_at
  BEFORE UPDATE ON pays
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_poles_updated_at
  BEFORE UPDATE ON poles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_filieres_updated_at
  BEFORE UPDATE ON filieres
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_epreuves_updated_at
  BEFORE UPDATE ON epreuves
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_admin_profiles_updated_at
  BEFORE UPDATE ON admin_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
