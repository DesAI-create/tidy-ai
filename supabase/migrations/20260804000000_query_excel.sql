-- Natural-language Excel query module: sessions, messages, and a
-- dedicated results bucket. RLS on the table AND storage bucket is
-- scoped to auth.uid() from creation (Phase 1 had to retrofit this
-- for the "documents" bucket after the fact — not repeating that here).

CREATE TABLE public.query_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Nouvelle analyse',
  sandbox_session_id uuid,
  schema_snapshot jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.query_sessions TO authenticated;
GRANT ALL ON public.query_sessions TO service_role;

ALTER TABLE public.query_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own query sessions" ON public.query_sessions
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own query sessions" ON public.query_sessions
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users update own query sessions" ON public.query_sessions
  FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users delete own query sessions" ON public.query_sessions
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TRIGGER query_sessions_updated_at
  BEFORE UPDATE ON public.query_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_query_sessions_user_updated ON public.query_sessions(user_id, updated_at DESC);
CREATE INDEX idx_query_sessions_document ON public.query_sessions(document_id);

CREATE TABLE public.query_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.query_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL DEFAULT '',
  generated_code text,
  result_preview jsonb,
  export_file_path text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.query_messages TO authenticated;
GRANT ALL ON public.query_messages TO service_role;

ALTER TABLE public.query_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own query messages" ON public.query_messages
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own query messages" ON public.query_messages
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users update own query messages" ON public.query_messages
  FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users delete own query messages" ON public.query_messages
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE INDEX idx_query_messages_session ON public.query_messages(session_id, created_at ASC);

-- Storage bucket for exported query results (.xlsx), public=true to match
-- the "documents" bucket's public+RLS combination (window.open on the
-- public URL is how downloads already work in this app).
INSERT INTO storage.buckets (id, name, public) VALUES ('query-results', 'query-results', true)
  ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users can upload own query results" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'query-results' AND owner = auth.uid());

CREATE POLICY "Users can read own query results" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'query-results' AND owner = auth.uid());

CREATE POLICY "Users can delete own query results" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'query-results' AND owner = auth.uid());
