-- Run this if creating folders/materials fails from the app after the first migration.
-- It is safe to run more than once.

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.material_folders TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.materials TO authenticated;

ALTER TABLE public.material_folders
ALTER COLUMN teacher_id SET DEFAULT auth.uid();

ALTER TABLE public.materials
ALTER COLUMN teacher_id SET DEFAULT auth.uid();

ALTER TABLE public.material_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers can manage own material folders" ON public.material_folders;
DROP POLICY IF EXISTS "Teachers can manage own materials" ON public.materials;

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

CREATE POLICY "Teachers can manage own materials"
ON public.materials
FOR ALL
TO authenticated
USING (teacher_id = auth.uid())
WITH CHECK (
    teacher_id = auth.uid()
    AND (
        folder_id IS NULL
        OR EXISTS (
            SELECT 1 FROM public.material_folders
            WHERE material_folders.id = materials.folder_id
            AND material_folders.teacher_id = auth.uid()
        )
    )
);
