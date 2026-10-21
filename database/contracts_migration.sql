-- Contracts feature (menu "Contratos").
-- Run this once in the Supabase SQL editor. It is safe to run again.
--
-- 1. Optional legal guardian fields on students.
-- 2. contract_templates: reusable contract texts with {{placeholders}}.
-- 3. contracts: generated contracts, frozen at generation time.
-- 4. RLS so each teacher only sees their own templates and contracts.

-- ----------------------------------------------------------------------------
-- 1. GUARDIAN FIELDS ON STUDENTS
-- ----------------------------------------------------------------------------

ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_name VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_cpf VARCHAR(20);
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_phone VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_email VARCHAR(255);

-- ----------------------------------------------------------------------------
-- 2. ENUM
-- ----------------------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'contract_status_enum') THEN
        CREATE TYPE contract_status_enum AS ENUM ('draft', 'sent', 'signed', 'ended', 'canceled');
    END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 3. TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS contract_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    is_default BOOLEAN DEFAULT FALSE NOT NULL,
    active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- A contract keeps a frozen copy of everything it printed (title, rendered body and
-- every filled field), so later edits to the student or the template never change it.
CREATE TABLE IF NOT EXISTS contracts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    template_id UUID REFERENCES contract_templates(id) ON DELETE SET NULL,
    template_name VARCHAR(255) NOT NULL,
    status contract_status_enum DEFAULT 'draft' NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    fields JSONB DEFAULT '{}'::jsonb NOT NULL,
    start_date DATE,
    contract_date DATE DEFAULT CURRENT_DATE NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE,
    signed_at TIMESTAMP WITH TIME ZONE,
    ended_at TIMESTAMP WITH TIME ZONE,
    canceled_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ----------------------------------------------------------------------------
-- 4. INDEXES
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_contract_templates_teacher ON contract_templates(teacher_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_contract_templates_one_default
    ON contract_templates(teacher_id) WHERE is_default;
CREATE INDEX IF NOT EXISTS idx_contracts_teacher ON contracts(teacher_id);
CREATE INDEX IF NOT EXISTS idx_contracts_student ON contracts(student_id);
CREATE INDEX IF NOT EXISTS idx_contracts_status ON contracts(status);

-- ----------------------------------------------------------------------------
-- 5. UPDATED_AT TRIGGERS (update_updated_at_column already exists in schema.sql)
-- ----------------------------------------------------------------------------

DROP TRIGGER IF EXISTS trg_update_contract_templates_updated_at ON contract_templates;
CREATE TRIGGER trg_update_contract_templates_updated_at
    BEFORE UPDATE ON contract_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trg_update_contracts_updated_at ON contracts;
CREATE TRIGGER trg_update_contracts_updated_at
    BEFORE UPDATE ON contracts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------

ALTER TABLE contract_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers can manage own contract templates" ON contract_templates;
CREATE POLICY "Teachers can manage own contract templates"
ON contract_templates
FOR ALL
USING (teacher_id = auth.uid())
WITH CHECK (teacher_id = auth.uid());

DROP POLICY IF EXISTS "Teachers can manage own contracts" ON contracts;
CREATE POLICY "Teachers can manage own contracts"
ON contracts
FOR ALL
USING (teacher_id = auth.uid())
WITH CHECK (
    teacher_id = auth.uid()
    AND EXISTS (
        SELECT 1 FROM students
        WHERE students.id = contracts.student_id
        AND students.teacher_id = auth.uid()
    )
    AND (
        template_id IS NULL
        OR EXISTS (
            SELECT 1 FROM contract_templates
            WHERE contract_templates.id = contracts.template_id
            AND contract_templates.teacher_id = auth.uid()
        )
    )
);
