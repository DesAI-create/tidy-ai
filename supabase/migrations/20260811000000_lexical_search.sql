-- Recherche lexicale (full-text Postgres natif, PAS un BM25 : ts_rank_cd est
-- une famille d'algorithme distincte d'Okapi BM25, meme si l'esprit -- scorer
-- par frequence/position des termes -- est similaire) pour la fusion hybride
-- avec la recherche vectorielle deja en place (match_chunks,
-- 20260707230000_vector_chunks.sql). websearch_to_tsquery (plutot que
-- plainto_tsquery) gere une syntaxe proche d'un moteur de recherche web
-- (phrases entre guillemets, exclusion via "-") et tolere les entrees
-- malformees sans erreur -- adapte a une requete tapee par un utilisateur.
-- Meme style/securite que match_chunks : SECURITY DEFINER + filtre p_user_id
-- fourni cote serveur par les fonctions Edge (jamais depuis le corps de la
-- requete), pour un perimetre RLS equivalent.

ALTER TABLE public.document_chunks
  ADD COLUMN content_tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('french', content)) STORED;

CREATE INDEX idx_chunks_content_tsv ON public.document_chunks
  USING GIN (content_tsv);

CREATE OR REPLACE FUNCTION public.match_chunks_lexical(
  query_text TEXT,
  match_count INT DEFAULT 12,
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE (id UUID, document_id UUID, chunk_index INT, content TEXT, rank FLOAT)
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT dc.id, dc.document_id, dc.chunk_index, dc.content,
         ts_rank_cd(dc.content_tsv, websearch_to_tsquery('french', query_text)) AS rank
  FROM public.document_chunks dc
  WHERE dc.user_id = p_user_id
    AND dc.content_tsv @@ websearch_to_tsquery('french', query_text)
  ORDER BY rank DESC
  LIMIT match_count;
$$;
