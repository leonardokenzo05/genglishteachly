-- Teacher Pix key, shown in the WhatsApp payment reminder ("Cobrar").
-- Run this once in the Supabase SQL editor. It is safe to run again.
-- Existing RLS on teachers (id = auth.uid()) already covers the new column.

ALTER TABLE teachers ADD COLUMN IF NOT EXISTS pix_key VARCHAR(255);
