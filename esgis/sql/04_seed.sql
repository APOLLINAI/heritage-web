-- ============================================================
-- ESGIS EXAMENS — 04_seed.sql
-- Description : Données initiales pour ESGIS.
-- Structure réelle : Togo (3 pôles), Bénin (1), Gabon (1)
-- ATTENTION : À exécuter UNE SEULE FOIS après le schema.
-- ============================================================

-- ─────────────────────────────────────────────
-- PAYS
-- ─────────────────────────────────────────────
INSERT INTO pays (id, nom, code, emoji) VALUES
  ('11111111-0000-0000-0000-000000000001', 'Togo',  'TG', '🇹🇬'),
  ('11111111-0000-0000-0000-000000000002', 'Bénin', 'BJ', '🇧🇯'),
  ('11111111-0000-0000-0000-000000000003', 'Gabon', 'GA', '🇬🇦')
ON CONFLICT (code) DO NOTHING;

-- ─────────────────────────────────────────────
-- PÔLES
-- Togo : 3 pôles (Adidogomé, Avédji, Kodjoviakopé)
-- Bénin : 1 pôle
-- Gabon : 1 pôle
-- ─────────────────────────────────────────────
INSERT INTO poles (id, pays_id, nom, description, emoji, couleur) VALUES
  -- Togo
  ('22222222-0000-0000-0000-000000000001',
   '11111111-0000-0000-0000-000000000001',
   'Adidogomé', 'Campus ESGIS Adidogomé, Lomé', '🏫', '#2d5a8e'),

  ('22222222-0000-0000-0000-000000000002',
   '11111111-0000-0000-0000-000000000001',
   'Avédji', 'Campus ESGIS Avédji, Lomé', '🏫', '#5b3fa0'),

  ('22222222-0000-0000-0000-000000000003',
   '11111111-0000-0000-0000-000000000001',
   'Kodjoviakopé', 'Campus ESGIS Kodjoviakopé, Lomé', '🏫', '#2a7a4b'),

  -- Bénin
  ('22222222-0000-0000-0000-000000000004',
   '11111111-0000-0000-0000-000000000002',
   'Cotonou', 'Campus ESGIS Cotonou, Bénin', '🏫', '#b7651a'),

  -- Gabon
  ('22222222-0000-0000-0000-000000000005',
   '11111111-0000-0000-0000-000000000003',
   'Libreville', 'Campus ESGIS Libreville, Gabon', '🏫', '#c0392b')

ON CONFLICT (pays_id, nom) DO NOTHING;

-- ─────────────────────────────────────────────
-- FILIÈRES DE BASE (communes à tous les pôles ESGIS)
-- Note : chaque pôle a ses propres entrées filière.
-- Pour les filières "partagées" entre pôles, filiere_ref
-- pointe vers la filière "source" du premier pôle.
-- ─────────────────────────────────────────────

-- Filières pour Adidogomé (Togo)
INSERT INTO filieres (id, pole_id, nom, description, partagee) VALUES
  ('33333333-0001-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', 'Informatique de Gestion',    'Licence Informatique de Gestion', FALSE),
  ('33333333-0001-0000-0000-000000000002', '22222222-0000-0000-0000-000000000001', 'Gestion des Entreprises',    'Licence Gestion des Entreprises', FALSE),
  ('33333333-0001-0000-0000-000000000003', '22222222-0000-0000-0000-000000000001', 'Marketing & Communication',  'Licence Marketing', FALSE),
  ('33333333-0001-0000-0000-000000000004', '22222222-0000-0000-0000-000000000001', 'Finance & Comptabilité',     'Licence Finance', FALSE)
ON CONFLICT (pole_id, nom) DO NOTHING;

-- Filières pour Avédji (Togo) — partagées avec Adidogomé
INSERT INTO filieres (id, pole_id, nom, description, partagee, filiere_ref) VALUES
  ('33333333-0002-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002', 'Informatique de Gestion',   'Licence Informatique de Gestion', TRUE, '33333333-0001-0000-0000-000000000001'),
  ('33333333-0002-0000-0000-000000000002', '22222222-0000-0000-0000-000000000002', 'Gestion des Entreprises',   'Licence Gestion des Entreprises', TRUE, '33333333-0001-0000-0000-000000000002'),
  ('33333333-0002-0000-0000-000000000003', '22222222-0000-0000-0000-000000000002', 'Marketing & Communication', 'Licence Marketing', TRUE, '33333333-0001-0000-0000-000000000003')
ON CONFLICT (pole_id, nom) DO NOTHING;

-- Filières pour Kodjoviakopé (Togo)
INSERT INTO filieres (id, pole_id, nom, description, partagee, filiere_ref) VALUES
  ('33333333-0003-0000-0000-000000000001', '22222222-0000-0000-0000-000000000003', 'Informatique de Gestion',   'Licence Informatique de Gestion', TRUE, '33333333-0001-0000-0000-000000000001'),
  ('33333333-0003-0000-0000-000000000002', '22222222-0000-0000-0000-000000000003', 'Gestion des Entreprises',   'Licence Gestion des Entreprises', TRUE, '33333333-0001-0000-0000-000000000002'),
  ('33333333-0003-0000-0000-000000000003', '22222222-0000-0000-0000-000000000003', 'Finance & Comptabilité',    'Licence Finance', TRUE, '33333333-0001-0000-0000-000000000004')
ON CONFLICT (pole_id, nom) DO NOTHING;

-- Filières pour Cotonou (Bénin)
INSERT INTO filieres (id, pole_id, nom, description, partagee) VALUES
  ('33333333-0004-0000-0000-000000000001', '22222222-0000-0000-0000-000000000004', 'Informatique de Gestion',   'Licence Informatique de Gestion', FALSE),
  ('33333333-0004-0000-0000-000000000002', '22222222-0000-0000-0000-000000000004', 'Gestion des Entreprises',   'Licence Gestion des Entreprises', FALSE),
  ('33333333-0004-0000-0000-000000000003', '22222222-0000-0000-0000-000000000004', 'Marketing & Communication', 'Licence Marketing', FALSE)
ON CONFLICT (pole_id, nom) DO NOTHING;

-- Filières pour Libreville (Gabon)
INSERT INTO filieres (id, pole_id, nom, description, partagee) VALUES
  ('33333333-0005-0000-0000-000000000001', '22222222-0000-0000-0000-000000000005', 'Informatique de Gestion',   'Licence Informatique de Gestion', FALSE),
  ('33333333-0005-0000-0000-000000000002', '22222222-0000-0000-0000-000000000005', 'Gestion des Entreprises',   'Licence Gestion des Entreprises', FALSE),
  ('33333333-0005-0000-0000-000000000003', '22222222-0000-0000-0000-000000000005', 'Finance & Comptabilité',    'Licence Finance', FALSE)
ON CONFLICT (pole_id, nom) DO NOTHING;

-- ─────────────────────────────────────────────
-- COMPTE SUPER ADMIN
-- IMPORTANT : Remplacer l'UUID par celui généré par Supabase Auth
-- après avoir créé le compte manuellement dans :
-- Supabase > Authentication > Users > Invite user
-- Email : superadmin@esgis.tg
-- ─────────────────────────────────────────────

-- Une fois le compte Auth créé, insérer son profil :
-- Remplacer 'VOTRE-UUID-ICI' par l'UUID réel de l'utilisateur Auth
/*
INSERT INTO admin_profiles (id, nom, email, role, pole_id) VALUES
  ('VOTRE-UUID-ICI', 'Super Administrateur ESGIS', 'superadmin@esgis.tg', 'super_admin', NULL);
*/

-- Pour les admins de pôle, même procédure :
-- 1. Créer le compte dans Supabase Auth
-- 2. Insérer dans admin_profiles avec role='admin_pole' et pole_id correspondant
/*
INSERT INTO admin_profiles (id, nom, email, role, pole_id) VALUES
  ('UUID-ADMIN-ADIDOGOME', 'Admin Adidogomé',   'admin.adidogome@esgis.tg',   'admin_pole', '22222222-0000-0000-0000-000000000001'),
  ('UUID-ADMIN-AVEDJI',    'Admin Avédji',       'admin.avedji@esgis.tg',      'admin_pole', '22222222-0000-0000-0000-000000000002'),
  ('UUID-ADMIN-KOJO',      'Admin Kodjoviakopé', 'admin.kodjoviakope@esgis.tg','admin_pole', '22222222-0000-0000-0000-000000000003'),
  ('UUID-ADMIN-COTONOU',   'Admin Cotonou',      'admin.cotonou@esgis.tg',     'admin_pole', '22222222-0000-0000-0000-000000000004'),
  ('UUID-ADMIN-LIBRE',     'Admin Libreville',   'admin.libreville@esgis.tg',  'admin_pole', '22222222-0000-0000-0000-000000000005');
*/
