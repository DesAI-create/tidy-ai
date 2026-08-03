-- Migration 1 (20260215171504) left storage.objects policies for the
-- "documents" bucket open to anyone. Migration 2 (20260407110234) scoped
-- the public.documents table to auth.uid(), but the underlying storage
-- objects were never locked down to match, leaving files readable/writable
-- by anyone with the project URL.
--
-- File paths are flat UUID names (see useDocuments.ts, no user_id prefix),
-- so ownership is enforced via storage.objects.owner, which Supabase sets
-- automatically to auth.uid() at upload time for authenticated requests.

DROP POLICY IF EXISTS "Anyone can upload documents" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read documents" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete documents" ON storage.objects;

CREATE POLICY "Users can upload own documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documents' AND owner = auth.uid());

CREATE POLICY "Users can read own documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'documents' AND owner = auth.uid());

CREATE POLICY "Users can delete own documents" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND owner = auth.uid());
