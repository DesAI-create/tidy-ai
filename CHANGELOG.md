# Changelog

## 0.2.0

Refonte visuelle complète du front (design v2), sans changement de logique métier. Détails et décisions : [docs/REFONTE_DESIGN.md](docs/REFONTE_DESIGN.md).

### Design
- Nouveau système visuel : palette bleu-gris / olive / quasi-noir, police Sen partout, cartes flottantes, mode sombre (Paramètres > Apparence)
- Sidebar flottante repliable (bouton au survol du haut, Ctrl/⌘ + B, état mémorisé) qui remplace la barre de navigation du bas ; barre pilule et tiroir de menu sur mobile
- Toutes les pages refaites : connexion, accueil, documents (+ tiroir de détail), recherche, chat, analyse Excel, graphe, sources, paramètres, guide, 404
- Composants shadcn restylés à la source (variantes de bouton `ai` et `danger`)
- Système de mouvement commun : courbe douce unique, entrée de page en fondu, indicateur de navigation qui glisse, repli de sidebar fluide, respect de `prefers-reduced-motion`
- Barres de défilement masquées (le défilement reste actif)

### Correctifs
- Chat : `/chat` ne crée plus une conversation vide à chaque visite (réutilise une conversation vierge, garde-fou anti-doublon)
- Chat : la bulle de streaming n'est vidée qu'une fois la réponse persistée rechargée (plus de doublon ni de flash vide)
- Pas de scrollbar parasite au changement de page

### Recherche et données (travaux antérieurs regroupés ici)
- `search-documents` et `chat-documents` utilisent la recherche hybride (vectorielle + lexicale, fusion RRF) via `_shared/retrieval.ts`
- `search-eval` : jeu de requêtes et jugements mis à jour, résultats d'évaluation, graphiques et annexes pour le mémoire
- Fonctions `query-excel*` : en-tête `ngrok-skip-browser-warning` pour joindre le micro-service via un tunnel ngrok
- Dépendance de développement : `@playwright/test`

### Suite prévue
- Nettoyage et simplification du code
- Nouvelles tentatives sur les erreurs Gemini 503/429 dans `analyze-document`, état « Échec » avec « Réessayer » sur les cartes, téléversement non bloquant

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
