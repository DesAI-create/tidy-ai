// Metriques standard de recherche d'information, implementees directement
// (pas de dependance externe). Jugements binaires (pertinent / non pertinent),
// coherent avec le format produit par `cli.ts annotate`.

export function precisionAtK(ranking: string[], relevant: Set<string>, k: number): number {
  if (k <= 0) return 0;
  const top = ranking.slice(0, k);
  const hits = top.filter((id) => relevant.has(id)).length;
  return hits / k;
}

export function recallAtK(ranking: string[], relevant: Set<string>, k: number): number {
  if (relevant.size === 0) return 0;
  const top = ranking.slice(0, k);
  const hits = top.filter((id) => relevant.has(id)).length;
  return hits / relevant.size;
}

// Mean Reciprocal Rank (pour une seule requete : le "R" de MRR, moyenne a faire
// par l'appelant sur l'ensemble des requetes).
export function reciprocalRank(ranking: string[], relevant: Set<string>): number {
  const idx = ranking.findIndex((id) => relevant.has(id));
  return idx === -1 ? 0 : 1 / (idx + 1);
}

// nDCG@k avec pertinence binaire : DCG@k = somme_{i=1}^{k} rel_i / log2(i+1) ;
// IDCG@k = DCG du classement ideal (tous les pertinents en tete, jusqu'a k) ;
// nDCG@k = DCG@k / IDCG@k (0 si aucun document pertinent pour la requete).
export function ndcgAtK(ranking: string[], relevant: Set<string>, k: number): number {
  const top = ranking.slice(0, k);
  const dcg = top.reduce((sum, id, i) => sum + (relevant.has(id) ? 1 / Math.log2(i + 2) : 0), 0);
  const idealHits = Math.min(relevant.size, k);
  let idcg = 0;
  for (let i = 0; i < idealHits; i++) idcg += 1 / Math.log2(i + 2);
  return idcg === 0 ? 0 : dcg / idcg;
}
