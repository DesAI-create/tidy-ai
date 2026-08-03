CREATE TABLE public.document_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  source_document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  target_document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  relation_label text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT no_self_link CHECK (source_document_id <> target_document_id),
  CONSTRAINT unique_link UNIQUE (source_document_id, target_document_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_links TO authenticated;
GRANT ALL ON public.document_links TO service_role;

ALTER TABLE public.document_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own links" ON public.document_links FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own links" ON public.document_links FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users update own links" ON public.document_links FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users delete own links" ON public.document_links FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE INDEX idx_doc_links_source ON public.document_links(source_document_id);
CREATE INDEX idx_doc_links_target ON public.document_links(target_document_id);
CREATE INDEX idx_doc_links_user ON public.document_links(user_id);