# Changelog

## 0.1.0

Première passe de professionnalisation du projet (Phase 1), sans changement fonctionnel côté utilisateur :

- Initialisation du dépôt Git (le projet n'avait pas d'historique de version)
- Nettoyage : suppression du fichier orphelin `scratch_target.txt`, suppression des lockfiles Bun redondants (conservation de `package-lock.json` uniquement), renommage du projet (`vite_react_shadcn_ts` → `tidy-ai`)
- Sécurité : fermeture des policies RLS `storage.objects` du bucket `documents` qui étaient restées ouvertes à tous (migration `20260803120000_fix_storage_policies.sql`, à appliquer via `supabase db push`)
- Qualité : réactivation de la règle ESLint `no-unused-vars`, ajout d'un script `typecheck`, correction de toutes les erreurs de lint existantes (types `any` explicites, imports inutilisés, interfaces vides)
- Refactoring : mutualisation des en-têtes CORS et de l'instanciation du client Supabase entre les 3 fonctions Edge (`supabase/functions/_shared/`)
- Tests : ajout de tests réels sur `useAuth`, `useDocuments`, et `useChat` (la seule couverture précédente était un test placeholder trivial)
- CI : ajout d'un workflow GitHub Actions (lint, typecheck, tests, build)
- Documentation : remplacement du README générique Lovable par une documentation réelle du projet
