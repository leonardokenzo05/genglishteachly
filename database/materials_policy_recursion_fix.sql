-- Fixes infinite recursion in the material_folders RLS policy.
-- Run this once in Supabase SQL Editor. It is safe to run again.

DROP POLICY IF EXISTS "Teachers can manage own material folders" ON public.material_folders;

CREATE OR REPLACE FUNCTION public.can_use_material_folder_parent(p_parent_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    IF p_parent_id IS NULL THEN
        RETURN TRUE;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public.material_folders
        WHERE id = p_parent_id
        AND teacher_id = auth.uid()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE POLICY "Teachers can manage own material folders"
ON public.material_folders
FOR ALL
TO authenticated
USING (teacher_id = auth.uid())
WITH CHECK (
    teacher_id = auth.uid()
    AND public.can_use_material_folder_parent(parent_id)
);
