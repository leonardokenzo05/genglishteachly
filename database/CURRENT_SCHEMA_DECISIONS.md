# Current Schema Decisions

This document records the current database decisions for GenGlish. Use it with
`database/schema.sql` when implementing Supabase-backed features.

## Source Of Truth

`database/schema.sql` is the authoritative physical schema.

Older generated documents may still describe earlier ideas. When they disagree
with `schema.sql`, follow `schema.sql`.

## Auth And Tenant Boundary

- Supabase Auth is the identity provider.
- `teachers.id` references `auth.users.id`.
- Teacher-owned data is scoped by `auth.uid()`.
- A teacher can only manage rows that belong to their own tenant boundary.

## Row Level Security

RLS is enabled from the beginning on all sensitive tables:

- `teachers`
- `students`
- `student_level_history`
- `student_objective_history`
- `student_plan_history`
- `lessons`
- `lesson_history`
- `makeup_lessons`
- `material_folders`
- `materials`
- `student_materials`
- `lesson_materials`
- `invoices`
- `payments`
- `receipts`
- `contract_templates`
- `contracts`

Do not rely on frontend filtering to protect private records.

## Enum Values

Database enum values are technical, stable, and ASCII-only.

Examples:

- Lesson status: `scheduled`, `completed`, `canceled`, `makeup`, `absence`
- Invoice status: `pending`, `paid`, `partial`, `overdue`, `canceled`
- Payment method: `pix`, `credit_card`, `cash`, `bank_transfer`, `boleto`
- Material type: `pdf`, `docx`, `slides`, `video`, `link`, `note`

`note` materials keep plain text in `materials.content` and have no file or
link. They are private to the teacher: `is_material_type_shareable()` blocks
them from `student_materials` and `lesson_materials`.

Portuguese labels such as "Concluida", "Reposicao", and "Cartao" should be
handled in the frontend presentation layer.

## Billing Model

The financial model uses:

- `invoices` for accounts receivable and billing periods.
- `payments` for actual payment transactions against invoices.
- `receipts` for receipt records that may reference an invoice and optionally a
  single payment.

Do not attach financial transactions directly to `students` when they are
paying a monthly billing period.

## Materials And Storage

Material records store private storage paths in `file_path` or external links in
`external_url`.

Do not store public file URLs for private lesson files unless the file is
intentionally public.

Materials are organized by teacher-created folders, not fixed pedagogical
categories. Use `material_folders.parent_id` for folder/subfolder organization
and `materials.folder_id` to place a material in that structure. The legacy
`materials.category` field is optional and should not drive the UI.

Real material uploads use the private Supabase Storage bucket `materials`.
Storage object names must start with the authenticated teacher id, for example
`<teacher_id>/<file_id>-filename.pdf`, so Storage RLS can isolate files by
`auth.uid()`.

## Contracts

- `contract_templates` holds teacher-written contract texts with `{{placeholder}}`
  markers. Only one template per teacher can be `is_default`.
- `contracts` stores generated contracts as a frozen snapshot: `title`, the
  rendered `body` and every filled value in `fields`. Never re-render an existing
  contract from the current student or template data.
- Contract status values: `draft`, `sent`, `signed`, `ended`, `canceled`.
- Legal guardian data lives in optional `students.guardian_*` columns.
- PDFs are generated on demand from the snapshot, so no Storage bucket is used.
