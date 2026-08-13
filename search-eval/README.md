# search-eval

Banc de test en ligne de commande, autonome et **non déployé**, pour comparer
empiriquement quatre méthodes de recherche sur le corpus réel (table
`document_chunks`) : `semantic` (pgvector seul), `lexical` (full-text Postgres
seul), `hybrid_rrf` (fusion Reciprocal Rank Fusion) et `hybrid_weighted`
(fusion par somme pondérée des scores normalisés).

Ce dossier ne touche pas à l'application : `search-documents` et
`chat-documents` restent en recherche vectorielle seule tant qu'aucune méthode
n'a été validée empiriquement ici. La logique de récupération et de fusion vit
dans `supabase/functions/_shared/retrieval.ts` (réutilisée telle quelle, sans
duplication) ; ce dossier n'ajoute que les métriques (`metrics.ts`) et le CLI
(`cli.ts`).

## Prérequis

- La migration `supabase/migrations/20260811000000_lexical_search.sql`
  appliquée (`supabase db push`).
- Deno installé.
- Variables d'environnement (reprend les mêmes noms que
  `supabase/functions/.env.local`, plus `EVAL_USER_ID`) :

```
export SUPABASE_URL="..."
export SUPABASE_SERVICE_ROLE_KEY="..."
export GEMINI_API_KEY="..."
export EVAL_USER_ID="<uuid du compte dont on interroge les documents>"
```

## Utilisation

```bash
# 1. Vérification rapide à l'œil sur quelques requêtes connues
deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts search "<requête>" --mode semantic
deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts search "<requête>" --mode lexical
deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts search "<requête>" --mode hybrid_rrf
deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts search "<requête>" --mode hybrid_weighted --alpha 0.5

# 2. Remplacer les entrées d'exemple dans data/queries.json, puis annoter
#    (pooling des 4 méthodes, jugement relevant/non-relevant un par un,
#    sauvegarde incrémentale — interruptible avec "q", reprend où on s'était arrêté)
deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts annotate

# 3. Calculer les métriques (Precision@k, Recall@k, MRR, nDCG@k) sur les
#    requêtes annotées, tableau Markdown + export data/eval-results.csv
deno run --allow-net --allow-env --allow-read --allow-write search-eval/cli.ts evaluate --k 3,5,10 --alpha 0.5
```

## Précisions méthodologiques (à assumer dans le mémoire)

- La méthode lexicale doit être nommée "recherche full-text Postgres
  (`ts_rank_cd`)", **pas** "BM25" — familles d'algorithmes distinctes, même
  esprit.
- RRF (k=60) est la constante conventionnelle de la littérature
  (Cormack et al., 2009) — citée telle quelle, pas re-justifiée
  empiriquement, sauf si k est aussi fait varier.
- La fusion pondérée dépend du choix de normalisation (min-max ici) ; un
  z-score donnerait des résultats légèrement différents — à mentionner.
- Le pooling en annotation (seuls les documents remontés par au moins une des
  4 méthodes sont jugés) introduit un biais connu et accepté en recherche
  d'information — pratique standard des campagnes TREC, citable comme telle.
- Le branchement de la méthode gagnante dans l'application (`search-documents`,
  `chat-documents`) est une décision ultérieure, à prendre une fois les
  résultats de `evaluate` en main.
