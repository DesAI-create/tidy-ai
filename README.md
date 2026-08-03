# Tidy AI

Assistant de gestion documentaire intelligent : upload de documents (PDF, DOCX, XLSX, PPTX, images, audio, vidéo, CSV, TXT), extraction et analyse automatique par IA, recherche et chat en langage naturel avec citations de sources, et visualisation en graphe des liens entre documents.

## Stack technique

- **Frontend** : Vite, React 18, TypeScript, Tailwind CSS, shadcn-ui (Radix)
- **Backend** : Supabase (Postgres + pgvector, Auth, Storage, Edge Functions Deno)
- **IA** : Google Gemini (extraction de contenu, analyse, embeddings, chat)

## Prérequis

- Node.js 20+
- Un projet Supabase (base de données + auth + storage)
- Une clé API Google Gemini (configurée côté Supabase, voir `supabase/functions`)

## Démarrage local

```sh
# Installer les dépendances
npm ci

# Copier le fichier d'environnement et renseigner vos valeurs Supabase
cp .env.example .env

# Lancer le serveur de dev
npm run dev
```

## Variables d'environnement

Voir [.env.example](.env.example) :

| Variable | Description |
|---|---|
| `VITE_SUPABASE_PROJECT_ID` | Identifiant du projet Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clé publique (anon/publishable) Supabase |
| `VITE_SUPABASE_URL` | URL du projet Supabase |

Les fonctions Edge (`supabase/functions/`) nécessitent en plus, côté Supabase (pas dans ce `.env` frontend) :
- `GEMINI_API_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (fourni automatiquement par Supabase pour les fonctions Edge)

## Scripts disponibles

| Commande | Description |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run lint` | Lint ESLint |
| `npm run typecheck` | Vérification des types TypeScript |
| `npm run test` | Suite de tests (Vitest) |
| `npm run preview` | Prévisualisation du build de production |

## Base de données

Les migrations SQL se trouvent dans `supabase/migrations/`. Pour appliquer les migrations sur votre projet Supabase :

```sh
supabase db push
```

## Structure du projet

```
src/
  pages/         # Pages de l'application (Accueil, Chat, Documents, Graphe, ...)
  components/    # Composants applicatifs + primitives shadcn-ui (components/ui)
  hooks/         # Logique métier (auth, documents, chat, projets, liens)
  integrations/  # Client Supabase généré et types de base de données
supabase/
  functions/     # Fonctions Edge Deno (analyze-document, chat-documents, search-documents)
  migrations/    # Migrations SQL (schéma, RLS, pgvector)
```
