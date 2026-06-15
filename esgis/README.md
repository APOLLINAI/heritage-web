# ESGIS Examens — Guide de déploiement

Bibliothèque des épreuves pour ESGIS (Togo · Bénin · Gabon).  
Stack : HTML/CSS/JS vanilla + Supabase (base de données + auth + stockage PDF).

---

## Structure du projet

```
esgis-examens/
├── index.html              ← Interface étudiants (publique)
├── admin.html              ← Interface administrateurs (protégée)
│
├── assets/styles/
│   ├── base.css            ← Variables, reset, typographie
│   ├── components.css      ← Boutons, cards, modales, badges...
│   └── layout.css          ← Topbar, sidebar, hero, login
│
├── js/
│   ├── config/
│   │   └── supabase.js     ← ⚠️ Vos clés Supabase (à configurer)
│   ├── utils/
│   │   ├── security.js     ← Sanitisation, validation, anti-brute-force
│   │   ├── helpers.js      ← Formatage, debounce, utilitaires
│   │   └── router.js       ← Navigation SPA (hash-based)
│   ├── services/
│   │   └── services.js     ← Toute la logique Supabase (CRUD, upload)
│   ├── components/
│   │   └── components.js   ← Toast, Modal, Confirm, Table
│   ├── pages/
│   │   └── pages.js        ← Vues publiques (Home, Pole, Filiere)
│   ├── admin/
│   │   └── admin.pages.js  ← Vues admin (Login, Dashboard, CRUD...)
│   └── app.js              ← Bootstrap public + admin + audit
│
└── sql/
    ├── 01_schema.sql       ← Tables et triggers (à exécuter en 1er)
    ├── 02_rls_policies.sql ← Sécurité Row Level Security (2ème)
    ├── 03_functions.sql    ← Fonctions PostgreSQL sécurisées (3ème)
    └── 04_seed.sql         ← Données initiales ESGIS (4ème)
```

---

## Étape 1 — Créer le projet Supabase

1. Aller sur [supabase.com](https://supabase.com) et créer un compte gratuit
2. Cliquer **New project**
3. Remplir :
   - **Name** : `esgis-examens`
   - **Database Password** : choisir un mot de passe fort (le noter !)
   - **Region** : `West EU (Ireland)` ou le plus proche
4. Attendre ~2 minutes que le projet démarre

---

## Étape 2 — Exécuter les fichiers SQL

Dans Supabase, aller dans **SQL Editor** et exécuter les fichiers **dans l'ordre** :

### 2a. Schéma (tables)
Copier-coller le contenu de `sql/01_schema.sql` → cliquer **Run**

### 2b. Sécurité RLS
Copier-coller le contenu de `sql/02_rls_policies.sql` → cliquer **Run**

### 2c. Fonctions
Copier-coller le contenu de `sql/03_functions.sql` → cliquer **Run**

### 2d. Données initiales
Copier-coller le contenu de `sql/04_seed.sql` → cliquer **Run**

> ✅ Vous devriez voir les 3 pays et les 5 pôles dans **Table Editor > poles**

---

## Étape 3 — Configurer le Storage (PDF)

1. Aller dans **Storage** → cliquer **New bucket**
2. Nom : `epreuves-pdf`
3. Cocher **Public bucket** (les étudiants peuvent télécharger sans compte)
4. Cliquer **Create bucket**

### Policies Storage (à créer dans Storage > Policies)

**Pour la lecture (SELECT) — publique :**
```sql
-- Nom : "Lecture publique PDF"
-- Operation : SELECT
true
```

**Pour l'upload (INSERT) — admins authentifiés :**
```sql
-- Nom : "Upload admins"
-- Operation : INSERT
(auth.uid() IS NOT NULL)
```

**Pour la suppression (DELETE) — admins authentifiés :**
```sql
-- Nom : "Suppression admins"
-- Operation : DELETE
(auth.uid() IS NOT NULL)
```

---

## Étape 4 — Récupérer les clés API

1. Aller dans **Settings** → **API**
2. Copier :
   - **Project URL** (ex: `https://xyzabc.supabase.co`)
   - **anon public** key (longue chaîne commençant par `eyJ...`)

---

## Étape 5 — Configurer le projet

Ouvrir `js/config/supabase.js` et remplacer :

```javascript
const SUPABASE_CONFIG = {
  url:     'VOTRE_SUPABASE_URL',      // ← coller ici
  anonKey: 'VOTRE_SUPABASE_ANON_KEY' // ← coller ici
};
```

---

## Étape 6 — Créer le compte Super Admin

### 6a. Créer l'utilisateur dans Supabase Auth
1. Aller dans **Authentication** → **Users**
2. Cliquer **Invite user** (ou **Add user**)
3. Email : `superadmin@esgis.tg` (ou votre email réel)
4. Mot de passe : choisir un mot de passe fort
5. Cliquer **Create user**
6. **Copier l'UUID** affiché dans la liste (colonne ID)

### 6b. Créer son profil admin
Dans **SQL Editor**, exécuter (remplacer l'UUID) :

```sql
INSERT INTO admin_profiles (id, nom, email, role, pole_id)
VALUES (
  'COLLER-L-UUID-ICI',
  'Super Administrateur',
  'superadmin@esgis.tg',
  'super_admin',
  NULL  -- Le super admin n'est pas lié à un pôle
);
```

---

## Étape 7 — Créer les comptes Admins de pôle

Répéter pour chaque pôle (même procédure que l'étape 6) :

| Pôle          | Pays  | UUID du pôle (à récupérer dans la table `poles`) |
|---------------|-------|--------------------------------------------------|
| Adidogomé     | Togo  | Voir Table Editor > poles                        |
| Avédji        | Togo  | Voir Table Editor > poles                        |
| Kodjoviakopé  | Togo  | Voir Table Editor > poles                        |
| Cotonou       | Bénin | Voir Table Editor > poles                        |
| Libreville    | Gabon | Voir Table Editor > poles                        |

Pour chaque admin de pôle, après avoir créé son compte Auth :

```sql
INSERT INTO admin_profiles (id, nom, email, role, pole_id)
VALUES (
  'UUID-DU-COMPTE-AUTH',
  'Nom de l admin',
  'email@esgis.tg',
  'admin_pole',
  'UUID-DU-POLE'  -- Récupéré dans Table Editor > poles
);
```

---

## Étape 8 — Déployer le site

Le projet est en **HTML/CSS/JS pur** — aucun serveur nécessaire.  
N'importe quel hébergeur de fichiers statiques fonctionne.

### Option A — Netlify (recommandé, gratuit)
1. Créer un compte sur [netlify.com](https://netlify.com)
2. Glisser-déposer le dossier `esgis-examens/` dans Netlify Drop
3. URL générée automatiquement (ex: `https://esgis-examens.netlify.app`)

### Option B — GitHub Pages (gratuit)
1. Créer un repo GitHub
2. Pusher le contenu du dossier
3. Settings → Pages → Branch: main → Save

### Option C — Hébergeur classique (OVH, Infomaniak...)
Uploader tous les fichiers via FTP à la racine du domaine.

---

## Étape 9 — Mise en production sécurisée

### Restreindre les origines autorisées dans Supabase
1. Aller dans **Settings** → **API**
2. Dans **Allowed Origins**, ajouter votre domaine :
   ```
   https://votre-domaine.com
   https://www.votre-domaine.com
   ```
3. Retirer `*` si présent

### Vérifications de sécurité
- [ ] Les clés sont dans `supabase.js` (jamais dans le HTML directement)
- [ ] RLS activé sur toutes les tables (vérifié à l'étape 2b)
- [ ] Bucket Storage créé avec les bonnes policies
- [ ] Allowed Origins configurés (étape 9)
- [ ] Les mots de passe admins font 8+ caractères (1 maj, 1 min, 1 chiffre)
- [ ] Le fichier `admin.html` n'est pas indexé (meta robots déjà configuré)

---

## Mise à jour en production

### Ajouter une nouvelle filière ou un nouveau pôle
→ Se connecter sur `admin.html` en tant que **super admin**  
→ Aller dans **Pôles** ou **Filières** → cliquer **+**

### Ajouter un admin de pôle
→ Se connecter en tant que **super admin**  
→ Aller dans **Administrateurs** → cliquer **+ Ajouter un admin**

### Modifier le code (HTML/CSS/JS)
→ Modifier les fichiers localement  
→ Ré-uploader uniquement les fichiers modifiés  
→ **Aucune migration SQL nécessaire** sauf si vous modifiez la structure de la BDD

### Modifier la structure de la BDD
→ Écrire la migration dans **SQL Editor** de Supabase  
→ Les données existantes ne sont PAS effacées  
→ Exemple : ajouter une colonne
```sql
ALTER TABLE epreuves ADD COLUMN semestre VARCHAR(10);
```

---

## Comptes de démonstration

| Rôle         | Email                     | Accès                        |
|--------------|---------------------------|------------------------------|
| Super Admin  | superadmin@esgis.tg       | Tout (pays, pôles, filières, épreuves, admins) |
| Admin pôle   | admin.adidogome@esgis.tg  | Épreuves et filières d'Adidogomé uniquement |

---

## Dépannage

**"Clés Supabase non configurées"**  
→ Vérifier `js/config/supabase.js` — les deux valeurs doivent être remplacées

**"Accès non autorisé" après connexion**  
→ Vérifier que le profil existe dans `admin_profiles` avec le bon UUID

**L'upload PDF échoue**  
→ Vérifier que le bucket `epreuves-pdf` existe et que les policies Storage sont créées

**Les épreuves ne s'affichent pas**  
→ Vérifier que RLS est bien activé ET que les policies `_lecture_publique` existent (étape 2b)

**Erreur CORS**  
→ Ajouter votre URL dans Allowed Origins (Settings → API → Supabase)
