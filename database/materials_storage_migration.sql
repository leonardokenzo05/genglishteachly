-- Run this in Supabase SQL Editor after the materials table/folder migration.
-- It creates the private Storage bucket used by real material uploads.

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('materials', 'materials', FALSE, 52428800)
ON CONFLICT (id) DO UPDATE
SET public = FALSE,
    file_size_limit = 52428800;

DROP POLICY IF EXISTS "Teachers can upload own material files" ON storage.objects;
DROP POLICY IF EXISTS "Teachers can read own material files" ON storage.objects;
DROP POLICY IF EXISTS "Teachers can update own material files" ON storage.objects;
DROP POLICY IF EXISTS "Teachers can delete own material files" ON storage.objects;

CREATE POLICY "Teachers can upload own material files"
ON storage.objects
FOR INSERT
WITH CHECK (
    bucket_id = 'materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Teachers can read own material files"
ON storage.objects
FOR SELECT
USING (
    bucket_id = 'materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Teachers can update own material files"
ON storage.objects
FOR UPDATE
USING (
    bucket_id = 'materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
    bucket_id = 'materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Teachers can delete own material files"
ON storage.objects
FOR DELETE
USING (
    bucket_id = 'materials'
    AND (storage.foldername(name))[1] = auth.uid()::text
);
