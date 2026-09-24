# Prompts Claude Design — Refonte visuelle de Tidy AI

Ordre conseillé : coller le **BRIEF COMMUN** en premier (c'est le design system), puis un prompt par écran dans la même canvas, pour que tous les écrans partagent les mêmes composants.

---

## 0. BRIEF COMMUN (à coller en premier)

Tu es directeur artistique produit senior. Conçois la refonte visuelle complète de **Tidy AI**, une application web de gestion documentaire propulsée par l'IA (interface en **français**). Livre un design haut de gamme, cohérent sur tous les écrans, en **desktop 1440×900** d'abord (avec une déclinaison mobile pour la navigation).

**Produit** : l'utilisateur téléverse des documents (PDF, Word, Excel/CSV, images, audio, vidéo). L'IA les analyse (résumé, catégorie, mots-clés, entités), les indexe, puis permet de les retrouver par recherche hybride, de discuter avec eux (chat avec sources citées), d'interroger les Excel/CSV en langage naturel, et de visualiser les liens entre documents dans un graphe de connaissances. Public : techniciens et équipes qui veulent retrouver l'information vite. Ton : calme, précis, rassurant, premium — pas "SaaS bleu générique".

**Direction artistique** (références : RevenueX, SugarCRM)
- Surfaces en **verre dépoli / soft-UI** : grandes cartes blanches flottantes, très arrondies (rayon 24–28 px), ombres longues et très douces, fonds gris-bleu pâle légèrement teintés, jamais de bordures dures.
- Grille aérée, beaucoup d'espace, hiérarchie typographique forte.
- Navigation **latérale** (sidebar flottante en verre dépoli, arrondie) organisée en sections : *Principal* (Accueil, Documents, Analyse, Chat, Graphe), *Connexions* (Sources), *Compte* (Paramètres, Guide) + carte utilisateur en bas (avatar, email, chevron). Élément actif = pilule blanche surélevée OU pilule **noire** avec texte blanc. Remplace l'ancienne barre de navigation du bas.
- Boutons d'action secondaires = **boutons circulaires à icône** ; action principale = pilule **noire** (#121212) texte blanc ; action IA/accent = pilule vert-olive clair.
- Typo : titres en **serif élégant** (style Newsreader / Instrument Serif, parfois en italique sur un mot clé), texte et UI en **sans-serif géométrique propre** (Inter / Geist). Chiffres clés en serif grand format.
- Icônes : trait fin 1.5 px, style Lucide, dans des pastilles rondes ou carrées arrondies.
- Micro-détails : dégradés doux "aurore" sur les cartes hero, badges arrondis translucides, séparateurs à peine visibles, focus ring vert-olive.

**Palette (mode clair)** — valeurs approximatives tirées de mes swatches :
- Bleu-gris pâle `#A9CFE0` → fonds d'ambiance, halos, survols, badges informatifs
- Olive clair `#BDBF6B` → accent principal, éléments IA, progression, état actif discret
- Olive `#8C8C3E` → accent secondaire, icônes actives, liens
- Olive foncé `#333F0F` → texte fort sur fond clair, états "succès", contrastes
- Quasi-noir `#121212` → boutons principaux, pilule active, titres
- Surfaces : blanc `#FFFFFF` (cartes), fond de page `#EEF3F5` (gris-bleu très clair, avec dégradé radial bleu pâle / olive très diffus en arrière-plan)
- Texte secondaire `#5E6B5A`, bordures `rgba(18,18,18,0.06)`
- Sémantique : succès = olive foncé, avertissement = ambre doux `#D9A441`, erreur = terracotta `#C4553D`
Propose aussi un **mode sombre** dérivé (fond `#0E110A`, cartes `#171B10`, accent olive clair, texte crème) pour la toute fin de la canvas.

**Composants à définir une fois et réutiliser** : sidebar, barre de recherche (pilule large avec raccourci ⌘K), carte document (icône de type, nom, résumé 2 lignes, badge catégorie, 3 mots-clés, date, taille, actions au survol), badge de score de pertinence, carte de statistique, bulle de chat utilisateur / assistant, puce de source cliquable `[1] fichier.pdf`, zone de dépôt, tiroir de détails, champs de formulaire, sélecteurs, boutons (principal / secondaire / circulaire / destructif), états (chargement en squelette, vide, erreur).

**Contraintes** : tout le texte visible en français ; conserver exactement les fonctionnalités décrites pour chaque écran (c'est un changement purement visuel) ; contenus d'exemple réalistes (documents professionnels : contrat, facture, rapport technique, tableau Excel de ventes) ; accessibilité AA sur les contrastes.

---

## 1. Connexion / Inscription (`/auth`)

Écran plein cadre, sans sidebar. Carte centrale en verre dépoli (max 440 px) sur un fond d'ambiance aurore bleu-pâle/olive. En haut : logo Tidy AI (étincelle dans une pastille) + nom en serif ; sous-titre « Connectez-vous à votre espace » (devient « Créez votre espace personnel » en mode inscription). Champs : **Email** (icône enveloppe, placeholder `votre@email.com`) et **Mot de passe** (icône cadenas, `••••••••`, min 6 caractères). Bouton principal pilule noire pleine largeur « Se connecter → » (devient « S'inscrire → », état de chargement « Chargement… »). Lien discret dessous : « Pas encore de compte ? S'inscrire » / « Déjà un compte ? Se connecter ». Montre les deux variantes (connexion, inscription) et un état d'erreur de champ. Optionnel : un panneau latéral avec une citation produit, façon RevenueX, sans encombrer le formulaire.

## 2. Accueil (`/`)

Avec la sidebar. Colonne principale centrée. **Carte hero** en dégradé aurore (bleu pâle → olive clair), titre serif « Retrouvez l'information, pas le fichier » avec un mot en italique, sous-titre « Gestion intelligente de vos documents avec recherche propulsée par l'IA », puis la **barre de recherche pilule XXL** intégrée (placeholder « Posez une question ou cherchez un document… », raccourci ⌘K, bouton rond de validation). Sous le hero : **zone de dépôt** en carte pointillée douce (« Glissez-déposez un fichier », formats : PDF, DOCX, TXT, Images, Excel, PPTX, Audio, Vidéo — Max 50 Mo) avec 4 états : repos, survol/drag, téléversement (barre de progression), succès (« Fichier analysé avec succès ! ») et erreur. Puis une rangée de **3 cartes de statistiques** (Documents indexés · Stockage utilisé · Analysés par IA) avec gros chiffres en serif. Puis « Documents récents » (5 cartes document) avec lien « Voir tout → ». Inclure l'état vide (« Aucun document pour le moment. Téléversez votre premier fichier ! ») et le chargement en squelettes.

## 3. Documents (`/documents`)

Titre serif « Tous les documents » + compteur « 11 documents indexés ». **Bandeau d'alerte** ambre doux (visible seulement en cas de problème) : « 2 documents avec un problème d'indexation (recherche sémantique/lexicale incomplète pour ces documents) » + bouton « Vérifier tous les documents » avec état de chargement. **Barre de filtres** flottante : Catégorie (juridique, finance, personnel, technique, administratif, autre), Type de fichier, Date début, Date fin (calendrier en popover), bouton « Réinitialiser » et puces des filtres actifs supprimables. Liste de **cartes document** (icône colorée par type, nom, résumé, badge catégorie, mots-clés, date, taille ; au survol : boutons ronds Analyser (uniquement Excel/CSV), Voir, Télécharger). Montrer : liste normale, filtres actifs, aucun résultat (« Aucun document ne correspond aux filtres sélectionnés. »), squelettes.

## 4. Détail d'un document (tiroir latéral, ouvert depuis n'importe quelle carte)

Tiroir/panneau droit en verre dépoli (≈ 520 px) avec voile flouté sur la page. En-tête : icône de type, nom du fichier, bouton fermer. État « Analyse en cours… » avec spinner. Sections empilées : **Catégorie** (badge), **Résumé** (encadré doux), **Mots-clés** (puces), **Entités extraites** (dates, personnes, montants, avec icônes distinctes), **Documents liés** (liste : nom du document + libellé de relation en italique + bouton supprimer ; état vide « Aucun lien. Connecte ce document à d'autres pour que l'IA les utilise ensemble. » ; ligne de création : sélecteur « Choisir un document à lier… » + champ « Relation (ex: annexe) » + bouton « Lier »), **Aperçu du contenu** (500 premiers caractères en police mono). Pied fixe : « Analyser » (secondaire, seulement Excel/CSV), « Télécharger » (principal noir), « Supprimer » (destructif discret).

## 5. Résultats de recherche (`/search?q=…`)

Barre de recherche pilule en haut, pré-remplie. **Carte « Réponse de Tidy AI »** en évidence (icône robot, fond aurore léger, texte de synthèse multi-paragraphes avec citations inline `[Doc 1]`), avec au pied « Sources croisées (3 documents) » sous forme de puces cliquables `[Doc 1] contrat.pdf`. Puis « 5 résultats pour « affiche aéroport » » et la liste de cartes document avec **badge de score de pertinence** en pourcentage (dégradé olive, ex. 92 %). États : recherche en cours (« Recherche en cours… »), aucun résultat (« Aucun résultat trouvé — Essayez avec d'autres mots-clés »).

## 6. Chat documentaire (`/chat`, `/chat/:threadId`)

Mise en page 3 zones : sidebar globale + **liste des conversations** (≈ 280 px, carte douce) + zone de discussion. Liste : titre « Conversations », boutons ronds « Nouveau projet » et « Nouvelle conversation » ; **projets** repliables (dossier + nom en petites capitales + compteur, conversations imbriquées avec trait de guidage) et section « Sans projet » ; chaque conversation : titre, date relative (« il y a 2 heures »), menu ⋯ (Renommer, Lier à un projet ▸ liste des projets + « Nouveau projet… » + « Retirer du projet », Supprimer). Zone de discussion : en-tête (titre de la conversation, projet associé, bouton Renommer), fil de messages (max 720 px de large) — bulles **utilisateur** en pilule noire alignées à droite, réponses **assistant** sans fond sur la page avec avatar rond, texte aéré, citations inline, puces de sources sous la réponse `[1] rapport.pdf`, indicateur « Tidy AI réfléchit… », curseur de streaming clignotant. **État vide** : icône, « Discute avec tes documents », « Pose une question. Je croise tes documents et garde le fil de la conversation pour des suivis naturels. » **Composeur** flottant en bas : pilule large, placeholder « Pose ta question (Entrée pour envoyer, Maj+Entrée pour une nouvelle ligne)… », bouton d'envoi rond noir, devient bouton stop rouge doux pendant la génération. Ajouter la petite boîte de dialogue « Nouveau projet » (champ « Ex: Audit financier 2026 », Annuler / Créer).

## 7. Analyse Excel / CSV (`/query-excel`, `/query-excel/:sessionId`)

Même structure que le Chat : liste des **analyses** à gauche (« Analyses », bouton « Nouvelle analyse »), zone principale à droite. **Sans session** : titre « Analyse un fichier Excel ou CSV », texte « Choisis un fichier .xlsx ou .csv pour lui poser des questions en langage naturel. », grille de cartes des fichiers disponibles (ou « Aucun fichier Excel ou CSV dans ta bibliothèque pour le moment. »). **Avec session** : en-tête = nom du fichier ; bandeau d'avertissement ambre pour les gros fichiers (« Ce fichier contient environ 120 000 lignes — les calculs peuvent être plus lents… ») ; conversation : question utilisateur (pilule noire), réponse assistant avec explication de la compréhension, bloc repliable « Voir le code » (mono), **tableau de résultats** élégant (en-têtes fixes, lignes zébrées très douces, scroll horizontal, coins arrondis), bouton « Exporter en Excel » ; états « Je réfléchis à ta question… » puis « Exécution en cours… », message d'erreur en terracotta. Placeholder de composeur : « Pose une question sur ce fichier… » et exemple « quelle est la somme des ventes par région ? ».

## 8. Graphe de connaissances (`/graph`)

Écran immersif. En-tête compact en verre : titre serif « Graphe de connaissances », compteurs « 6 liés · 5 isolés ». Canvas plein cadre sur fond clair avec halos bleu-pâle/olive flous. **Nœuds** = disques avec icône du type de fichier ; documents **liés** en olive avec halo lumineux (plus gros), **isolés** en gris-vert atténué (plus petits) ; nom du fichier en légende. **Arêtes** courbes fines ; au survol d'un nœud : arêtes connectées mises en avant (animées, pointillés qui défilent) avec **étiquette de relation** en pilule (ex. « annexe »), le reste s'estompe. Ajouter une petite légende flottante (lié / isolé) et des contrôles de zoom ronds. État de chargement, et état vide : « Aucun document — Uploadez des documents et liez-les entre eux pour voir votre graphe de connaissances apparaître ici. » + bouton « Uploader des documents ».

## 9. Sources (`/sources`)

Titre serif « Sources », sous-titre « Connectez vos espaces de stockage pour automatiser l'indexation de vos documents. » Grille de cartes (2 colonnes) : Google Drive, Gmail, OneDrive, Dropbox, Notion, iCloud Drive — chacune avec logo/icône dans une pastille, nom, description courte, badge « Bientôt » et bouton désactivé avec cadenas « Bientôt ». Prévoir aussi la variante « disponible » avec bouton principal « Connecter » et une variante « connecté » (pastille verte + « Synchronisé il y a 5 min »).

## 10. Paramètres (`/settings`)

Titre serif « Paramètres », sous-titre « Configurez Tidy AI selon vos préférences. » Carte **IA locale** : icône processeur, titre, description « Analysez vos documents directement sur votre appareil, sans envoyer de données au cloud. », interrupteur désactivé, note « Fonctionnalité à venir — nécessite un modèle d'IA compatible avec votre navigateur. ». Carte **Compte** : email de l'utilisateur + bouton « Déconnexion » (icône sortie). Ajouter (uniquement en design, sans changer la logique) une carte **Apparence** avec bascule clair / sombre.

## 11. Guide de démarrage (`/guide`, page publique)

Hero aurore : « Bienvenue sur Tidy AI » (serif), « Votre assistant intelligent de gestion documentaire ». **5 étapes** en cartes numérotées avec icône : Créez votre compte · Téléversez vos documents · Analyse automatique par l'IA · Recherchez intelligemment · Gérez & filtrez (textes courts explicatifs). Carte « Formats supportés » avec puces (PDF, DOCX, TXT, MD, JPG, PNG, XLSX, CSV, PPTX, MP3, WAV, M4A, MP4, MOV, MKV). Bouton final pilule noire « Commencer maintenant ».

## 12. Page introuvable (404) et états transverses

Page 404 sobre (grand « 404 » en serif, message « Page introuvable », bouton « Retour à l'accueil »). Puis une planche des **états système** réutilisables : toasts (succès, erreur), squelettes de chargement, boîtes de dialogue de confirmation (« Supprimer cette conversation ? »), menus déroulants, infobulles.

---

### Livrable attendu de Claude Design
Une canvas unique avec : le design system (couleurs, typo, composants, états) ; les 12 écrans ci-dessus en clair ; la déclinaison sombre de l'Accueil, du Chat et du Graphe ; la navigation mobile (barre du bas ou tiroir) pour l'Accueil et le Chat.
