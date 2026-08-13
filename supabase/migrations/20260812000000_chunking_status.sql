-- Tracks whether analyze-document's chunking/embedding step actually
-- succeeded, instead of the previous behaviour where any failure was
-- silently swallowed by a non-fatal try/catch with no visible trace.
-- Root cause of a real incident this column would have caught immediately:
-- a document's chunk insert failed (transient Gemini embedding rate limit)
-- while the document itself was still marked "completed" - document_chunks
-- stayed empty for it with nothing in the UI or API to reveal that.

ALTER TABLE public.documents
  ADD COLUMN chunk_count INT NOT NULL DEFAULT 0,
  ADD COLUMN chunking_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (chunking_status IN ('pending', 'completed', 'partial', 'failed')),
  ADD COLUMN chunking_error TEXT;
