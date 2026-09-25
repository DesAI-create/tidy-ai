# Refonte visuelle de Tidy AI (design v2)

Refonte **purement visuelle** : hooks, appels Supabase et fonctions Edge de l'application ne changent pas.
Ce document sert de trace : d'où vient le design, comment il est intégré, ce qui a été volontairement laissé de côté.

## Repères Git

| Repère | Contenu |
|---|---|
| tag `front-avant-refonte` | Ancien front (thème bleu/violet, barre de navigation en bas) |
| branche `refonte-design` | Nouveau front |

Pour revoir l'ancien front : `git checkout front-avant-refonte`.

## Source du design

- Maquette réalisée dans Claude Design : canvas « Tidy AI Canvas » (14 planches : système visuel, connexion,
  accueil, documents, recherche, chat, analyse Excel, graphe, sources, paramètres, guide, 404 et états,
  mode sombre, mobile).
- Références visuelles : RevenueX (verre dépoli, cartes flottantes, titres serif) et SugarCRM
  (surfaces douces, pilule noire active, boutons ronds).
- Le brief transmis à Claude Design est conservé dans [`docs/design/prompts-claude-design.md`](design/prompts-claude-design.md).

## Système visuel

**Palette** (variables HSL dans `src/index.css`, exposées dans `tailwind.config.ts`)

| Rôle | Valeur | Variable / classe |
|---|---|---|
| Fond | `#EEF3F5` | `--background` |
| Encre / action principale | `#121212` | `--foreground`, `--primary` |
| Bleu-gris | `#A9CFE0` | `sky` |
| Olive clair | `#BDBF6B` | `olive-light` |
| Olive | `#8C8C3E` | `olive` (focus, liens) |
| Olive foncé | `#333F0F` | `olive-dark` |
| Texte secondaire | `#5E6B5A` | `sage` |
| Pastille neutre | `#F2F5F1` | `tint` |
| Erreur / alerte | `#C4553D` / `#D9A441` | `destructive` / `warning` |

Un mode sombre complet est défini dans le bloc `.dark` (fond `#0E110A`, cartes `#171B10`, accent olive clair).

**Typographie** : Sen pour tout (texte, titres, chiffres, police à chasse fixe), déclarée dans `tailwind.config.ts` (`sans`, `display`, `mono`) et chargée dans `src/index.css`. Sen n'existe pas en italique : les mots balisés `<em>` s'affichent en italique simulé par le navigateur. La première version du design utilisait Newsreader + Geist.

**Formes** : cartes blanches flottantes (rayon 24-28 px, ombres longues teintées olive), boutons en pilule,
éléments de navigation en rectangles à léger arrondi (12 px). Classes utilitaires : `.surface`, `.surface-hover`,
`.surface-glass`, `.aurora`, `.eyebrow`, `.app-ambient`, `.skeleton-shimmer`.

**Mouvement** (`src/index.css`, `tailwind.config.ts`, `MotionConfig` dans `App.tsx`)
- Une seule courbe douce : `cubic-bezier(0.22, 1, 0.36, 1)` (`ease-soft`), durées 180 / 280 / 420 ms (`duration-380` pour la sidebar).
- Entrée de page : fondu du conteneur + glissement de 10 px porté par un élément interne clippé
  (le conteneur ne se translate jamais, sinon la colonne déborde et une scrollbar clignote).
- Bascule clair/sombre en fondu (classe `theme-fade` posée 500 ms par `Settings`).
- `prefers-reduced-motion` respecté (CSS et framer-motion).
- Barres de défilement masquées globalement ; le défilement reste actif.

## Architecture du front

```
src/
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx   coque des pages connectées : sidebar, barre mobile, Suspense local, entrée de page
│   │   ├── Sidebar.tsx    sidebar repliable (248 px / 76 px), indicateur actif animé (layoutId)
│   │   ├── Page.tsx       colonne centrée, en-tête, état vide, squelettes
│   │   └── nav.ts         sections et entrées de navigation (source unique)
│   ├── MessageBubble.tsx  bulles de chat partagées entre Chat et Analyse Excel
│   └── ...                cartes document, stats, zone de dépôt, recherche, tiroir de détail
├── pages/                 une page par écran de la maquette
└── index.css              tokens, thèmes clair/sombre, utilitaires, mouvement
```

Points notables :
- `BottomNav` et `NavLink` supprimés, remplacés par la sidebar. Une seule garde d'authentification
  (`ProtectedRoute`) englobe toutes les pages connectées via une route de layout.
- Sidebar repliable : bouton au survol du haut de la sidebar, raccourci **Ctrl/⌘ + B**, état mémorisé
  (`localStorage`, clé `tidy-sidebar-collapsed`). Le contenu s'élargit (1040 → 1240 px) quand elle est repliée.
- Le `Suspense` des pages est local à `AppShell` : la sidebar reste montée pendant le chargement
  d'une page (indispensable pour que l'indicateur actif glisse).
- Les composants shadcn (`button`, `input`, `select`, `dialog`, `dropdown-menu`, `popover`, `tooltip`, `sonner`,
  `badge`, `textarea`) sont restylés à la source : variantes `ai`, `danger` sur `Button`.
- Les liens de navigation utilisent un `className` en chaîne : le `Slot` de l'infobulle ne sait pas fusionner
  la fonction de style de `NavLink`.

## Différences volontaires avec la maquette

| Élément de la maquette | Décision | Raison |
|---|---|---|
| Témoignage sur la page de connexion | Remplacé par une phrase d'accroche | Éviter une fausse citation attribuée à une personne fictive |
| Notes des cartes de stats (« +38 cette semaine ») | Valeurs réelles uniquement | Données non disponibles |
| Zoom et « Trouver un nœud » du graphe | Non repris | Aucune fonctionnalité derrière |
| Trombone du composeur de chat | Non repris | Pas de pièce jointe dans le chat |
| État « Connecté » des sources | Non repris | Aucune source n'est encore connectable |
| Particules animées du graphe | Supprimées | Absentes de la maquette |
| Placeholder du chat | « Pose ta question… », indication Entrée / Maj+Entrée en infobulle | Le texte long débordait en largeur étroite |
| Bouton « Téléverser » de Documents | Renvoie vers l'accueil (zone de dépôt) | Pas de zone de dépôt sur la page |

## Correctifs livrés avec la refonte

- **Conversations vides créées automatiquement** : `/chat` créait une conversation à chaque visite
  (61 conversations vides accumulées, supprimées en base). Elle réutilise désormais une conversation vierge
  ou en crée une seule, avec un garde-fou contre les doubles créations (StrictMode, re-rendus).
- **Scrollbar parasite au changement de page** : voir « Mouvement » ci-dessus.
- **Streaming du chat** : la bulle locale n'est vidée qu'une fois le message persisté rechargé
  (évite un doublon de réponse et un flash vide).

## Vérifications

`npm run typecheck`, `npm run lint` (0 erreur) et `npm test` (11 tests) passent.
Contrôle visuel dans le navigateur : accueil, documents, tiroir de détail, chat, analyse, graphe, paramètres,
clair et sombre. Non contrôlés visuellement : recherche avec résultats, sources, guide, 404, connexion.

## Suite prévue

1. Nettoyage et simplification du code (structure, duplication, maintenabilité).
2. Robustesse de l'analyse : nouvelles tentatives sur les erreurs Gemini 503/429 dans `analyze-document`,
   état « Échec » avec bouton « Réessayer » sur les cartes, téléversement non bloquant.
