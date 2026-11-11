-- ============================================================================
-- SQL DDL SCHEMA - GENGLISH SYSTEM
-- Database: Supabase PostgreSQL
-- Description: Physical schema for the teacher-facing product. The model keeps
--              sensitive student, lesson, billing, receipt, and material data
--              protected with Row Level Security from the beginning.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXTENSIONS & ENUMS
-- ----------------------------------------------------------------------------

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Display labels belong in the application layer. Database enum values stay
-- technical, ASCII-only, and stable for queries, migrations, and integrations.
CREATE TYPE level_enum AS ENUM ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');
CREATE TYPE class_status_enum AS ENUM ('scheduled', 'completed', 'canceled', 'makeup', 'absence');
CREATE TYPE invoice_status_enum AS ENUM ('pending', 'paid', 'partial', 'overdue', 'canceled');
CREATE TYPE payment_method_enum AS ENUM ('pix', 'credit_card', 'cash', 'bank_transfer', 'boleto');
CREATE TYPE material_type_enum AS ENUM ('pdf', 'docx', 'slides', 'video', 'link', 'note');
CREATE TYPE makeup_status_enum AS ENUM ('pending', 'completed', 'canceled');
CREATE TYPE contract_status_enum AS ENUM ('draft', 'sent', 'signed', 'ended', 'canceled');

-- ----------------------------------------------------------------------------
-- 2. CORE TABLES
-- ----------------------------------------------------------------------------

-- Teachers are Supabase Auth users. This makes tenant isolation straightforward:
-- teacher-owned rows can use auth.uid() directly in RLS policies.
CREATE TABLE teachers (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(50),
    cpf_cnpj VARCHAR(20),
    -- Shown in WhatsApp payment reminders; see teacher_pix_key_migration.sql.
    pix_key VARCHAR(255),
    birth_date DATE,
    address TEXT,
    timezone VARCHAR(100) DEFAULT 'America/Sao_Paulo' NOT NULL,
    currency VARCHAR(10) DEFAULT 'BRL' NOT NULL,
    language VARCHAR(50) DEFAULT 'pt-BR' NOT NULL,
    avatar_url TEXT,
    active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE TABLE students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50) NOT NULL,
    cpf_cnpj VARCHAR(20),
    photo_url TEXT,
    birth_date DATE,
    language VARCHAR(50) DEFAULT 'English' NOT NULL,
    level level_enum DEFAULT 'A1' NOT NULL,
    objective TEXT,
    lesson_price DECIMAL(10, 2) NOT NULL CHECK (lesson_price >= 0),
    weekly_frequency INTEGER DEFAULT 1 NOT NULL CHECK (weekly_frequency > 0),
    payment_method payment_method_enum DEFAULT 'pix' NOT NULL,
    due_day INTEGER NOT NULL CHECK (due_day >= 1 AND due_day <= 31),
    notes TEXT,
    guardian_name VARCHAR(255),
    guardian_cpf VARCHAR(20),
    guardian_phone VARCHAR(50),
    guardian_email VARCHAR(255),
    active BOOLEAN DEFAULT TRUE NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ----------------------------------------------------------------------------
-- 3. HISTORIC TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE student_level_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    level level_enum NOT NULL,
    start_date DATE DEFAULT CURRENT_DATE NOT NULL,
    end_date DATE,
    CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE student_objective_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    objective TEXT NOT NULL,
    start_date DATE DEFAULT CURRENT_DATE NOT NULL,
    end_date DATE,
    CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE student_plan_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    lesson_price DECIMAL(10, 2) NOT NULL CHECK (lesson_price >= 0),
    weekly_frequency INTEGER NOT NULL CHECK (weekly_frequency > 0),
    lesson_duration_minutes INTEGER DEFAULT 60 NOT NULL CHECK (lesson_duration_minutes > 0),
    start_date DATE DEFAULT CURRENT_DATE NOT NULL,
    end_date DATE,
    CHECK (end_date IS NULL OR end_date >= start_date)
);

-- ----------------------------------------------------------------------------
-- 4. LESSONS & MAKEUPS
-- ----------------------------------------------------------------------------

CREATE TABLE lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
    status class_status_enum DEFAULT 'scheduled' NOT NULL,
    meet_link VARCHAR(255),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT chk_lessons_times CHECK (end_time > start_time)
);

CREATE TABLE lesson_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_id UUID NOT NULL UNIQUE REFERENCES lessons(id) ON DELETE CASCADE,
    grammar TEXT,
    vocabulary TEXT,
    homework TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE TABLE makeup_lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    original_lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL,
    makeup_lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL,
    original_date TIMESTAMP WITH TIME ZONE NOT NULL,
    scheduled_date TIMESTAMP WITH TIME ZONE,
    status makeup_status_enum DEFAULT 'pending' NOT NULL,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ----------------------------------------------------------------------------
-- 5. MATERIALS
-- ----------------------------------------------------------------------------

CREATE TABLE material_folders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES material_folders(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (parent_id IS NULL OR parent_id <> id),
    CHECK (char_length(trim(name)) > 0)
);

CREATE TABLE materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    folder_id UUID REFERENCES material_folders(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    file_path TEXT,
    external_url TEXT,
    content TEXT,
    category VARCHAR(100),
    type material_type_enum NOT NULL,
    tags TEXT[],
    size_bytes BIGINT CHECK (size_bytes IS NULL OR size_bytes >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT materials_source_check CHECK (
        (type::text = 'link' AND external_url IS NOT NULL)
        OR (type::text = 'note' AND file_path IS NULL AND external_url IS NULL)
        OR (type::text NOT IN ('link', 'note') AND file_path IS NOT NULL)
    )
);

CREATE TABLE student_materials (
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    material_id UUID NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    shared_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    PRIMARY KEY (student_id, material_id)
);

CREATE TABLE lesson_materials (
    lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    material_id UUID NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    PRIMARY KEY (lesson_id, material_id)
);

-- ----------------------------------------------------------------------------
-- 6. BILLING & PAYMENTS
-- ----------------------------------------------------------------------------

CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    billing_period VARCHAR(7) NOT NULL CHECK (billing_period ~ '^[0-9]{4}-[0-9]{2}$'),
    amount_original DECIMAL(10, 2) NOT NULL CHECK (amount_original >= 0),
    amount_paid DECIMAL(10, 2) DEFAULT 0.00 NOT NULL CHECK (amount_paid >= 0),
    discount DECIMAL(10, 2) DEFAULT 0.00 NOT NULL CHECK (discount >= 0),
    interest DECIMAL(10, 2) DEFAULT 0.00 NOT NULL CHECK (interest >= 0),
    fine DECIMAL(10, 2) DEFAULT 0.00 NOT NULL CHECK (fine >= 0),
    status invoice_status_enum DEFAULT 'pending' NOT NULL,
    due_date DATE NOT NULL,
    payment_date TIMESTAMP WITH TIME ZONE,
    payment_method payment_method_enum,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE (student_id, billing_period)
);

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
    payment_method payment_method_enum NOT NULL,
    payment_date TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    receipt_file_path TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE TABLE receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
    payment_id UUID UNIQUE REFERENCES payments(id) ON DELETE SET NULL,
    amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
    date TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    description TEXT NOT NULL,
    number VARCHAR(50) NOT NULL UNIQUE,
    file_path TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE TABLE contract_templates (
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
CREATE TABLE contracts (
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
-- 7. INDEXES
-- ----------------------------------------------------------------------------

CREATE INDEX idx_teachers_email ON teachers(email);
CREATE INDEX idx_students_teacher_id ON students(teacher_id);
CREATE INDEX idx_students_email ON students(email);
CREATE INDEX idx_students_phone ON students(phone);
CREATE INDEX idx_students_active ON students(active);

CREATE INDEX idx_student_level_history_student_id ON student_level_history(student_id);
CREATE INDEX idx_student_objective_history_student_id ON student_objective_history(student_id);
CREATE INDEX idx_student_plan_history_student_id ON student_plan_history(student_id);

CREATE INDEX idx_lessons_student_id ON lessons(student_id);
CREATE INDEX idx_lessons_status ON lessons(status);
CREATE INDEX idx_lessons_times ON lessons(start_time, end_time);
CREATE INDEX idx_lesson_history_lesson_id ON lesson_history(lesson_id);
CREATE INDEX idx_makeup_lessons_student_id ON makeup_lessons(student_id);
CREATE INDEX idx_makeup_lessons_status ON makeup_lessons(status);

CREATE INDEX idx_material_folders_teacher_id ON material_folders(teacher_id);
CREATE INDEX idx_material_folders_parent_id ON material_folders(parent_id);
CREATE UNIQUE INDEX idx_material_folders_unique_name_per_parent
    ON material_folders (
        teacher_id,
        COALESCE(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
        lower(name)
    );
CREATE INDEX idx_materials_teacher_id ON materials(teacher_id);
CREATE INDEX idx_materials_folder_id ON materials(folder_id);
CREATE INDEX idx_materials_category ON materials(category);
CREATE INDEX idx_invoices_student_id ON invoices(student_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_billing_period ON invoices(billing_period);
CREATE INDEX idx_payments_invoice_id ON payments(invoice_id);
CREATE INDEX idx_payments_date ON payments(payment_date);
CREATE INDEX idx_receipts_student_id ON receipts(student_id);
CREATE INDEX idx_receipts_number ON receipts(number);
CREATE INDEX idx_contract_templates_teacher ON contract_templates(teacher_id);
CREATE UNIQUE INDEX idx_contract_templates_one_default
    ON contract_templates(teacher_id) WHERE is_default;
CREATE INDEX idx_contracts_teacher ON contracts(teacher_id);
CREATE INDEX idx_contracts_student ON contracts(student_id);
CREATE INDEX idx_contracts_status ON contracts(status);

-- ----------------------------------------------------------------------------
-- 8. TRIGGERS & FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_teachers_updated_at
    BEFORE UPDATE ON teachers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_students_updated_at
    BEFORE UPDATE ON students
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_lessons_updated_at
    BEFORE UPDATE ON lessons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_lesson_history_updated_at
    BEFORE UPDATE ON lesson_history
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_makeup_lessons_updated_at
    BEFORE UPDATE ON makeup_lessons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_material_folders_updated_at
    BEFORE UPDATE ON material_folders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_materials_updated_at
    BEFORE UPDATE ON materials
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_contract_templates_updated_at
    BEFORE UPDATE ON contract_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_contracts_updated_at
    BEFORE UPDATE ON contracts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION log_student_history_changes()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT' OR NEW.level IS DISTINCT FROM OLD.level) THEN
        IF (TG_OP = 'UPDATE' AND OLD.level IS NOT NULL) THEN
            UPDATE student_level_history
            SET end_date = CURRENT_DATE
            WHERE student_id = OLD.id AND end_date IS NULL;
        END IF;

        INSERT INTO student_level_history (student_id, level, start_date)
        VALUES (NEW.id, NEW.level, CURRENT_DATE);
    END IF;

    IF (TG_OP = 'INSERT' OR NEW.objective IS DISTINCT FROM OLD.objective) THEN
        IF (TG_OP = 'UPDATE' AND OLD.objective IS NOT NULL) THEN
            UPDATE student_objective_history
            SET end_date = CURRENT_DATE
            WHERE student_id = OLD.id AND end_date IS NULL;
        END IF;

        IF (NEW.objective IS NOT NULL AND NEW.objective <> '') THEN
            INSERT INTO student_objective_history (student_id, objective, start_date)
            VALUES (NEW.id, NEW.objective, CURRENT_DATE);
        END IF;
    END IF;

    IF (
        TG_OP = 'INSERT'
        OR NEW.lesson_price IS DISTINCT FROM OLD.lesson_price
        OR NEW.weekly_frequency IS DISTINCT FROM OLD.weekly_frequency
    ) THEN
        IF (TG_OP = 'UPDATE' AND OLD.lesson_price IS NOT NULL) THEN
            UPDATE student_plan_history
            SET end_date = CURRENT_DATE
            WHERE student_id = OLD.id AND end_date IS NULL;
        END IF;

        INSERT INTO student_plan_history (
            student_id,
            lesson_price,
            weekly_frequency,
            lesson_duration_minutes,
            start_date
        )
        VALUES (NEW.id, NEW.lesson_price, NEW.weekly_frequency, 60, CURRENT_DATE);
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_log_student_history
    AFTER INSERT OR UPDATE ON students
    FOR EACH ROW EXECUTE FUNCTION log_student_history_changes();

CREATE OR REPLACE FUNCTION recalculate_invoice_payment_totals(p_invoice_id UUID)
RETURNS VOID AS $$
DECLARE
    v_total_paid DECIMAL(10, 2);
    v_invoice_amount DECIMAL(10, 2);
    v_discount DECIMAL(10, 2);
    v_interest DECIMAL(10, 2);
    v_fine DECIMAL(10, 2);
    v_net_due DECIMAL(10, 2);
    v_latest_payment_method payment_method_enum;
BEGIN
    SELECT COALESCE(SUM(amount), 0)
    INTO v_total_paid
    FROM payments
    WHERE invoice_id = p_invoice_id;

    SELECT amount_original, discount, interest, fine
    INTO v_invoice_amount, v_discount, v_interest, v_fine
    FROM invoices
    WHERE id = p_invoice_id;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT payment_method
    INTO v_latest_payment_method
    FROM payments
    WHERE invoice_id = p_invoice_id
    ORDER BY payment_date DESC, created_at DESC
    LIMIT 1;

    v_net_due := v_invoice_amount - v_discount + v_interest + v_fine;

    UPDATE invoices
    SET amount_paid = v_total_paid,
        status = CASE
            WHEN v_total_paid = 0 THEN 'pending'::invoice_status_enum
            WHEN v_total_paid >= v_net_due THEN 'paid'::invoice_status_enum
            ELSE 'partial'::invoice_status_enum
        END,
        payment_date = CASE WHEN v_total_paid >= v_net_due THEN NOW() ELSE NULL END,
        payment_method = v_latest_payment_method
    WHERE id = p_invoice_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_invoice_payment_totals()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        PERFORM recalculate_invoice_payment_totals(OLD.invoice_id);
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        PERFORM recalculate_invoice_payment_totals(NEW.invoice_id);
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_invoice_payment
    AFTER INSERT OR UPDATE OR DELETE ON payments
    FOR EACH ROW EXECUTE FUNCTION update_invoice_payment_totals();

CREATE OR REPLACE FUNCTION can_use_material_folder_parent(p_parent_id UUID)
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

-- Notes are private to the teacher. To allow sharing them, return TRUE for
-- 'note' here and update shareableMaterialTypes in src/lib/materials.ts.
CREATE OR REPLACE FUNCTION is_material_type_shareable(p_type TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN p_type <> 'note';
END;
$$ LANGUAGE plpgsql IMMUTABLE SET search_path = public;

CREATE OR REPLACE FUNCTION ensure_material_is_shareable()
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

CREATE TRIGGER trg_ensure_student_material_shareable
    BEFORE INSERT OR UPDATE ON student_materials
    FOR EACH ROW EXECUTE FUNCTION ensure_material_is_shareable();

CREATE TRIGGER trg_ensure_lesson_material_shareable
    BEFORE INSERT OR UPDATE ON lesson_materials
    FOR EACH ROW EXECUTE FUNCTION ensure_material_is_shareable();

-- ----------------------------------------------------------------------------
-- 9. STORAGE
-- ----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('materials', 'materials', FALSE, 52428800)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------

ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_level_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_objective_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_plan_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE makeup_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE material_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE contract_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers can manage own profile"
ON teachers
FOR ALL
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

CREATE POLICY "Teachers can manage own students"
ON students
FOR ALL
USING (teacher_id = auth.uid())
WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "Teachers can manage own student level history"
ON student_level_history
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = student_level_history.student_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = student_level_history.student_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own student objective history"
ON student_objective_history
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = student_objective_history.student_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = student_objective_history.student_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own student plan history"
ON student_plan_history
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = student_plan_history.student_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = student_plan_history.student_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own lessons"
ON lessons
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = lessons.student_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = lessons.student_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own lesson history"
ON lesson_history
FOR ALL
USING (
    EXISTS (
        SELECT 1
        FROM lessons
        JOIN students ON students.id = lessons.student_id
        WHERE lessons.id = lesson_history.lesson_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM lessons
        JOIN students ON students.id = lessons.student_id
        WHERE lessons.id = lesson_history.lesson_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own makeup lessons"
ON makeup_lessons
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = makeup_lessons.student_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = makeup_lessons.student_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own material folders"
ON material_folders
FOR ALL
USING (teacher_id = auth.uid())
WITH CHECK (
    teacher_id = auth.uid()
    AND can_use_material_folder_parent(parent_id)
);

CREATE POLICY "Teachers can manage own materials"
ON materials
FOR ALL
USING (teacher_id = auth.uid())
WITH CHECK (
    teacher_id = auth.uid()
    AND (
        folder_id IS NULL
        OR EXISTS (
            SELECT 1 FROM material_folders
            WHERE material_folders.id = materials.folder_id
            AND material_folders.teacher_id = auth.uid()
        )
    )
);

CREATE POLICY "Teachers can manage own student material shares"
ON student_materials
FOR ALL
USING (
    EXISTS (
        SELECT 1
        FROM students
        JOIN materials ON materials.id = student_materials.material_id
        WHERE students.id = student_materials.student_id
        AND students.teacher_id = auth.uid()
        AND materials.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM students
        JOIN materials ON materials.id = student_materials.material_id
        WHERE students.id = student_materials.student_id
        AND students.teacher_id = auth.uid()
        AND materials.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own lesson material assignments"
ON lesson_materials
FOR ALL
USING (
    EXISTS (
        SELECT 1
        FROM lessons
        JOIN students ON students.id = lessons.student_id
        JOIN materials ON materials.id = lesson_materials.material_id
        WHERE lessons.id = lesson_materials.lesson_id
        AND students.teacher_id = auth.uid()
        AND materials.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM lessons
        JOIN students ON students.id = lessons.student_id
        JOIN materials ON materials.id = lesson_materials.material_id
        WHERE lessons.id = lesson_materials.lesson_id
        AND students.teacher_id = auth.uid()
        AND materials.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own invoices"
ON invoices
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = invoices.student_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = invoices.student_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own payments"
ON payments
FOR ALL
USING (
    EXISTS (
        SELECT 1
        FROM invoices
        JOIN students ON students.id = invoices.student_id
        WHERE invoices.id = payments.invoice_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM invoices
        JOIN students ON students.id = invoices.student_id
        WHERE invoices.id = payments.invoice_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own receipts"
ON receipts
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = receipts.student_id
        AND students.teacher_id = auth.uid()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM students
        WHERE students.id = receipts.student_id
        AND students.teacher_id = auth.uid()
    )
);

CREATE POLICY "Teachers can manage own contract templates"
ON contract_templates
FOR ALL
USING (teacher_id = auth.uid())
WITH CHECK (teacher_id = auth.uid());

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
