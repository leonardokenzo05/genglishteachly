-- Adds plain-text notes ("Anotacao") as a material type.
-- Run this once in the Supabase SQL editor. It is safe to run more than once.
--
-- Notes store their text in materials.content and have no file or link.
-- Comparisons use type::text so the new enum value can be added and used in
-- the same transaction.

ALTER TYPE public.material_type_enum ADD VALUE IF NOT EXISTS 'note';

ALTER TABLE public.materials
ADD COLUMN IF NOT EXISTS content TEXT;

-- Replace the old "non-link materials need a file" check with one that also
-- accepts notes.
DO $$
DECLARE
    constraint_record RECORD;
BEGIN
    FOR constraint_record IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'public.materials'::regclass
        AND contype = 'c'
        AND pg_get_constraintdef(oid) ILIKE '%file_path%'
    LOOP
        EXECUTE format('ALTER TABLE public.materials DROP CONSTRAINT %I', constraint_record.conname);
    END LOOP;
END;
$$;

ALTER TABLE public.materials
ADD CONSTRAINT materials_source_check CHECK (
    (type::text = 'link' AND external_url IS NOT NULL)
    OR (type::text = 'note' AND file_path IS NULL AND external_url IS NULL)
    OR (type::text NOT IN ('link', 'note') AND file_path IS NOT NULL)
);

-- Which material types may be shared with students or assigned to lessons.
-- Notes are private to the teacher for now. To allow sharing notes later,
-- replace this function so it returns TRUE for 'note' (and update
-- shareableMaterialTypes in src/lib/materials.ts).
CREATE OR REPLACE FUNCTION public.is_material_type_shareable(p_type TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN p_type <> 'note';
END;
$$ LANGUAGE plpgsql IMMUTABLE SET search_path = public;

CREATE OR REPLACE FUNCTION public.ensure_material_is_shareable()
RETURNS TRIGGER AS $$
DECLARE
    v_type TEXT;
BEGIN
    SELECT type::text INTO v_type
    FROM public.materials
    WHERE id = NEW.material_id;

    IF v_type IS NOT NULL AND NOT public.is_material_type_shareable(v_type) THEN
        RAISE EXCEPTION 'Anotacoes sao privadas e nao podem ser compartilhadas.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_ensure_student_material_shareable ON public.student_materials;
CREATE TRIGGER trg_ensure_student_material_shareable
    BEFORE INSERT OR UPDATE ON public.student_materials
    FOR EACH ROW EXECUTE FUNCTION public.ensure_material_is_shareable();

DROP TRIGGER IF EXISTS trg_ensure_lesson_material_shareable ON public.lesson_materials;
CREATE TRIGGER trg_ensure_lesson_material_shareable
    BEFORE INSERT OR UPDATE ON public.lesson_materials
    FOR EACH ROW EXECUTE FUNCTION public.ensure_material_is_shareable();
