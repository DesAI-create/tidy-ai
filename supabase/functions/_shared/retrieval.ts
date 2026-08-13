// Briques de recherche hybride : recuperation vectorielle (match_chunks) et
// lexicale (match_chunks_lexical), deux strategies de fusion (RRF et somme
// ponderee), agregation par document, expansion Graph RAG via document_links.
//
// Utilise aujourd'hui par le banc de test hors-ligne search-eval/ (comparaison
// empirique des methodes sur le corpus reel), PAS par les fonctions Edge de
// production (search-documents, chat-documents restent en recherche
// vectorielle seule tant que le choix de fusion n'est pas valide par les
// resultats de search-eval/). Concu pour etre reutilisable telle quelle par la
// production le jour ou une methode est retenue, sans dupliquer cette logique.

export interface DocRow {
  id: string;
  original_filename: string;
  category: string;
  content_text?: string;
  [key: string]: unknown;
}

export interface ChunkHit { document_id: string; content: string; score: number }
export interface DocAggregate { docId: string; chunks: string[]; bestScore: number }

// Sous-ensemble du client Supabase (anon ou service-role) reellement utilise
// ici : appel RPC, et lecture filtree sur document_links. Evite `any` tout en
// restant compatible avec le client retourne par createUserClient/createServiceClient
// (supabase-client.ts) et par createClient() importe directement dans les scripts.
export interface SupabaseRpcClient {
  rpc(
    fn: string,
    params: Record<string, unknown>
  ): PromiseLike<{ data: unknown; error: unknown }>;
  from(table: string): {
    select(columns: string): {
      or(filter: string): PromiseLike<{ data: unknown; error: unknown }>;
    };
  };
}

interface ChunkRow { document_id: string; content: string; similarity?: number; rank?: number }
interface LinkRow { source_document_id: string; target_document_id: string }

export function aggregateChunksByDoc(chunks: ChunkHit[]): Record<string, DocAggregate> {
  const byDoc: Record<string, DocAggregate> = {};
  for (const c of chunks) {
    if (!byDoc[c.document_id]) {
      byDoc[c.document_id] = { docId: c.document_id, chunks: [], bestScore: c.score };
    }
    byDoc[c.document_id].chunks.push(c.content);
    byDoc[c.document_id].bestScore = Math.max(byDoc[c.document_id].bestScore, c.score);
  }
  return byDoc;
}

export function rankedDocIds(byDoc: Record<string, DocAggregate>): string[] {
  return Object.values(byDoc)
    .sort((a, b) => b.bestScore - a.bestScore)
    .map((e) => e.docId);
}

// RRF standard : score(d) = somme, sur chaque classement contenant d, de 1/(k + rang).
// Rang 1-indexe. k=60 est la valeur usuelle de la litterature (Cormack et al., 2009),
// a citer telle quelle plutot qu'a re-justifier empiriquement.
export function reciprocalRankFusion(rankings: string[][], k = 60): Map<string, number> {
  const scores = new Map<string, number>();
  for (const ranking of rankings) {
    ranking.forEach((docId, idx) => {
      scores.set(docId, (scores.get(docId) ?? 0) + 1 / (k + idx + 1));
    });
  }
  return scores;
}

// Fusion par somme ponderee des scores normalises (min-max) de chaque
// classement : score(d) = alpha * semantique_norm(d) + (1-alpha) * lexical_norm(d).
// A la difference de RRF (qui n'utilise que le rang), la ponderee exploite les
// scores bruts -- elle est donc sensible au choix de normalisation (min-max ici ;
// un z-score donnerait des resultats legerement differents, a mentionner si
// compare dans le memoire).
export function weightedFuse(
  semanticByDoc: Record<string, DocAggregate>,
  lexicalByDoc: Record<string, DocAggregate>,
  alpha = 0.5
): Map<string, number> {
  const normalize = (byDoc: Record<string, DocAggregate>): Map<string, number> => {
    const entries = Object.entries(byDoc);
    if (entries.length === 0) return new Map();
    const vals = entries.map(([, d]) => d.bestScore);
    const max = Math.max(...vals);
    const min = Math.min(...vals);
    const range = max - min || 1;
    return new Map(entries.map(([id, d]) => [id, (d.bestScore - min) / range]));
  };
  const semNorm = normalize(semanticByDoc);
  const lexNorm = normalize(lexicalByDoc);
  const allIds = new Set([...semNorm.keys(), ...lexNorm.keys()]);
  const fused = new Map<string, number>();
  for (const id of allIds) {
    fused.set(id, alpha * (semNorm.get(id) ?? 0) + (1 - alpha) * (lexNorm.get(id) ?? 0));
  }
  return fused;
}

// Les scores RRF bruts sont minuscules (~0.03 max) : DocumentCard affiche
// `${Math.round(relevanceScore)}%`, donc sans reetalonnage tous les badges
// afficheraient "0%". Reetalonnage min-max vers [15,100], valable seulement
// au sein d'une meme recherche (pas comparable entre deux recherches).
function normalizeFusedScores(scores: Map<string, number>): Map<string, number> {
  const vals = [...scores.values()];
  if (vals.length === 0) return new Map();
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const range = max - min || 1;
  const out = new Map<string, number>();
  for (const [id, v] of scores) out.set(id, Math.round(15 + ((v - min) / range) * 85));
  return out;
}

export async function embedQuery(apiKey: string, text: string): Promise<number[] | null> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:embedContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // outputDimensionality: 768 must match document_chunks.embedding's
        // vector(768) type and how analyze-document embeds chunks - the
        // model defaults to 3072 dims, which silently broke every insert.
        body: JSON.stringify({
          model: "models/gemini-embedding-2",
          content: { parts: [{ text }] },
          outputDimensionality: 768,
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const values = data?.embedding?.values;
    return values && values.length > 0 ? values : null;
  } catch (e) {
    console.error("embedQuery failed:", e);
    return null;
  }
}

export interface HybridSearchResult {
  hit: boolean;
  vectorHit: boolean;
  lexicalHit: boolean;
  topDocIds: string[];
  byDocChunks: Record<string, DocAggregate>;
  displayScores: Map<string, number>;
}

// Jambe vectorielle seule (pgvector / match_chunks). Exportee separement du
// hybride pour permettre au banc de test (search-eval/cli.ts) de comparer
// vectoriel seul / lexical seul / hybride sur les memes requetes.
export async function vectorChunkSearch(
  supabaseUser: SupabaseRpcClient, geminiApiKey: string, query: string, userId: string,
  opts: { vectorMatchCount?: number; vectorThreshold?: number } = {}
): Promise<ChunkHit[]> {
  const { vectorMatchCount = 12, vectorThreshold = 0.45 } = opts;
  try {
    const embedding = await embedQuery(geminiApiKey, query);
    if (!embedding) return [];
    const { data, error } = await supabaseUser.rpc("match_chunks", {
      query_embedding: `[${embedding.join(",")}]`,
      match_threshold: vectorThreshold,
      match_count: vectorMatchCount,
      p_user_id: userId,
    });
    if (error) { console.error("vectorChunkSearch: RPC error", error); return []; }
    const rows = (data as ChunkRow[] | null) ?? [];
    return rows.map((c) => ({ document_id: c.document_id, content: c.content, score: c.similarity ?? 0 }));
  } catch (e) {
    console.error("vectorChunkSearch failed", e);
    return [];
  }
}

// Jambe lexicale seule (Postgres full-text / match_chunks_lexical).
export async function lexicalChunkSearch(
  supabaseUser: SupabaseRpcClient, query: string, userId: string,
  opts: { lexicalMatchCount?: number } = {}
): Promise<ChunkHit[]> {
  const { lexicalMatchCount = 12 } = opts;
  try {
    const { data, error } = await supabaseUser.rpc("match_chunks_lexical", {
      query_text: query,
      match_count: lexicalMatchCount,
      p_user_id: userId,
    });
    if (error) { console.error("lexicalChunkSearch: RPC error", error); return []; }
    const rows = (data as ChunkRow[] | null) ?? [];
    return rows.map((c) => ({ document_id: c.document_id, content: c.content, score: c.rank ?? 0 }));
  } catch (e) {
    console.error("lexicalChunkSearch failed", e);
    return [];
  }
}

export async function hybridChunkSearch(
  supabaseUser: SupabaseRpcClient,
  geminiApiKey: string,
  query: string,
  userId: string,
  opts: {
    vectorMatchCount?: number;
    lexicalMatchCount?: number;
    vectorThreshold?: number;
    topN?: number;
    rrfK?: number;
  } = {}
): Promise<HybridSearchResult> {
  const {
    vectorMatchCount = 12,
    lexicalMatchCount = 12,
    vectorThreshold = 0.45,
    topN = 5,
    rrfK = 60,
  } = opts;

  const [vectorChunks, lexicalChunks] = await Promise.all([
    vectorChunkSearch(supabaseUser, geminiApiKey, query, userId, { vectorMatchCount, vectorThreshold }),
    lexicalChunkSearch(supabaseUser, query, userId, { lexicalMatchCount }),
  ]);

  const vectorByDoc = aggregateChunksByDoc(vectorChunks);
  const lexicalByDoc = aggregateChunksByDoc(lexicalChunks);
  const vectorRanking = rankedDocIds(vectorByDoc);
  const lexicalRanking = rankedDocIds(lexicalByDoc);
  const vectorHit = vectorRanking.length > 0;
  const lexicalHit = lexicalRanking.length > 0;

  if (!vectorHit && !lexicalHit) {
    return { hit: false, vectorHit, lexicalHit, topDocIds: [], byDocChunks: {}, displayScores: new Map() };
  }

  const fused = reciprocalRankFusion(
    [vectorRanking, lexicalRanking].filter((r) => r.length > 0),
    rrfK
  );
  const topDocIds = [...fused.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([id]) => id);
  const displayScores = normalizeFusedScores(new Map(topDocIds.map((id) => [id, fused.get(id)!])));

  const byDocChunks: Record<string, DocAggregate> = {};
  for (const docId of topDocIds) {
    const merged = [...new Set([
      ...(vectorByDoc[docId]?.chunks ?? []),
      ...(lexicalByDoc[docId]?.chunks ?? []),
    ])];
    byDocChunks[docId] = { docId, chunks: merged, bestScore: fused.get(docId)! };
  }

  return { hit: true, vectorHit, lexicalHit, topDocIds, byDocChunks, displayScores };
}

// Expansion Graph RAG — logique extraite verbatim des deux fonctions Edge.
export async function expandWithLinkedDocs(
  supabaseUser: SupabaseRpcClient,
  topDocIds: string[]
): Promise<string[]> {
  if (topDocIds.length === 0) return [];
  const { data: linkRows } = await supabaseUser
    .from("document_links")
    .select("source_document_id, target_document_id")
    .or(`source_document_id.in.(${topDocIds.join(",")}),target_document_id.in.(${topDocIds.join(",")})`);
  const linkedIds = new Set<string>();
  ((linkRows as LinkRow[] | null) ?? []).forEach((l) => {
    const other = topDocIds.includes(l.source_document_id) ? l.target_document_id : l.source_document_id;
    if (!topDocIds.includes(other)) linkedIds.add(other);
  });
  return [...linkedIds];
}

// Format de prompt "--- [Doc N] ... ---" inchange par rapport a l'existant.
export function buildSourcesAndContext(
  topDocs: DocRow[],
  linkedDocs: DocRow[],
  byDocChunks: Record<string, DocAggregate>
): { sources: { index: number; filename: string; id: string }[]; contentContext: string } {
  const allRelevant = [...topDocs, ...linkedDocs];
  const sources = allRelevant.map((d, i) => ({ index: i + 1, filename: d.original_filename, id: d.id }));
  const contentContext = allRelevant.map((d, i) => {
    const isLinked = i >= topDocs.length;
    const tag = isLinked ? " (lié au réseau)" : "";
    const entry = byDocChunks[d.id];
    const text = entry ? entry.chunks.join("\n\n") : (d.content_text || "").slice(0, 4000);
    return `--- [Doc ${i + 1}] "${d.original_filename}" (catégorie: ${d.category})${tag} ---\n${text}`;
  }).join("\n\n");
  return { sources, contentContext };
}
