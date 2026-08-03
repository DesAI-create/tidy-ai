-- Activer pgvector
CREATE EXTENSION IF NOT EXISTS vector;

-- Table des chunks avec embeddings
CREATE TABLE public.document_chunks (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id  UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL,
  chunk_index  INT NOT NULL,
  content      TEXT NOT NULL,
  embedding    vector(768),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;

-- Politiques RLS
CREATE POLICY "Users read own chunks" ON public.document_chunks
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own chunks" ON public.document_chunks
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users delete own chunks" ON public.document_chunks
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Grant pour le service_role (Edge Functions)
GRANT SELECT, INSERT, DELETE ON public.document_chunks TO service_role;
GRANT ALL ON public.document_chunks TO authenticated;

-- Index HNSW pour la recherche vectorielle rapide
CREATE INDEX idx_chunks_embedding ON public.document_chunks
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

CREATE INDEX idx_chunks_document ON public.document_chunks(document_id);
CREATE INDEX idx_chunks_user ON public.document_chunks(user_id);

-- Fonction de recherche par similarité cosinus
CREATE OR REPLACE FUNCTION match_chunks(
  query_embedding vector(768),
  match_threshold FLOAT DEFAULT 0.5,
  match_count INT DEFAULT 10,
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  document_id UUID,
  chunk_index INT,
  content TEXT,
  similarity FLOAT
)
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    dc.id,
    dc.document_id,
    dc.chunk_index,
    dc.content,
    1 - (dc.embedding <=> query_embedding) AS similarity
  FROM public.document_chunks dc
  WHERE dc.user_id = p_user_id
    AND 1 - (dc.embedding <=> query_embedding) > match_threshold
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
$$;
