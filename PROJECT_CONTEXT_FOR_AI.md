# Project Context for AI Agents

This file exists so future AI sessions in this repository can quickly recover the product context, technical direction, and collaboration rules.

## Product Vision

This project is a web platform for English teachers. The initial goal is to replace manual teacher workflows with a centralized system.

The first product area is for teachers. A student area is planned later, with its own screens and user experience, but it should not drive the first implementation before the teacher workflow is working end to end.

Core teacher features planned:

- Student registration with important profile information.
- Important notes about each student.
- Accounts receivable / payment tracking for students.
- Attendance tracking.
- Receipt generation.
- Classroom / room creation and management.
- Lesson scheduling.
- Calendar.
- Dashboard.
- Lesson file storage.

## Current Technical Direction

- The frontend already exists and was generated/configured through Lovable from a prompt.
- The next major phase is to build the real structure behind the existing frontend.
- Preserve the current frontend direction unless a requested change requires adjustment.
- The app is expected to be a web project.
- Supabase is the current intended backend direction, especially for database persistence. Supabase Auth, Storage, Edge Functions, and Row Level Security may also be appropriate depending on implementation needs.

## Current Data Model Decisions

The current source of truth for the physical database model is `database/schema.sql`.
The rationale and implementation rules are summarized in `database/CURRENT_SCHEMA_DECISIONS.md`.
Supabase Auth setup steps are documented in `docs/SUPABASE_AUTH_SETUP.md`.

Key decisions:

- `teachers.id` is the same UUID as `auth.users.id` in Supabase Auth.
- Teacher-owned data must be isolated with Row Level Security, using `auth.uid()` as the tenant boundary.
- Database enum values must be technical, stable, ASCII-only values such as `scheduled`, `completed`, `pix`, and `bank_transfer`.
- Human-facing Portuguese labels belong in the frontend, not in database enum values.
- The financial model uses `invoices` for accounts receivable and `payments` for payment transactions.
- Do not model payments directly against students when the transaction is actually paying a billing period or invoice.
- Receipt records may reference an invoice and optionally one payment transaction.
- Material file records should store private storage paths, not public URLs, unless a public file is explicitly intended.
- Materials should be organized with teacher-created folders/subfolders instead of fixed categories like Grammar or Vocabulary.

## Product Scope Order

1. Build the teacher-facing product first.
2. Make the teacher workflows functional, secure, and maintainable.
3. Later, add a separate student area with different screens and permissions.

Avoid hard-coding the product model as teacher-only in a way that would make a future student portal painful. Prefer structures that can later support roles such as `teacher` and `student`.

## Security and Privacy Requirements

Security and LGPD/privacy are project priorities.

- Do not expose backend secrets in frontend code.
- Do not expose student or teacher private data unnecessarily.
- Treat student data, teacher data, payments, notes, attendance, files, and receipts as sensitive.
- Use proper authentication and authorization.
- If using Supabase, design Row Level Security policies carefully before relying on client-side access.
- Avoid trusting the frontend for protected business rules.
- Prefer server-side or database-enforced rules for sensitive operations.
- Be careful with public storage buckets. Lesson files and personal documents should not be public unless explicitly intended.
- Do not add analytics, logging, or debugging behavior that leaks personal data.

## Collaboration Rules

The project owner does not have strong command of the current frontend language/framework and expects much of the coding to be done by AI tools. Because of that:

- Keep code readable and conventional.
- Avoid unnecessary rewrites.
- Avoid unrelated refactors.
- Preserve existing patterns unless there is a clear reason to change them.
- Add brief, useful comments only when they explain business rules, security decisions, or non-obvious implementation details.
- Do not create unnecessary functions, abstractions, or architectural layers.
- Explain what will be changed and how before making meaningful edits.
- Challenge the owner directly when a request does not make technical, security, or product sense.
- Keep future AI agents on the same page by updating documentation when major architectural decisions are made.

## Lovable / Git Caution

This project is connected to Lovable.

Do not rewrite published git history. Avoid force pushing, rebasing, amending, or squashing commits that may already be pushed to the connected branch, because that can break Lovable history and cause project loss or confusion.

Commits pushed to the connected branch sync back to Lovable, so keep the branch in a working state.

## Working Style for Future Agents

Before changing code:

1. Inspect the existing structure and conventions.
2. State the intended change briefly.
3. Keep the edit scoped to the requested behavior.
4. Verify with relevant checks or tests when available.
5. Report exactly what changed and whether verification passed.

When implementing backend/Supabase work:

- Prefer explicit database models and documented relationships.
- Consider future teacher/student roles.
- Consider RLS from the beginning.
- Keep migrations, schema files, and docs consistent.
- Do not assume private data is safe just because a screen hides it.
- Treat `database/schema.sql` as authoritative when older generated docs disagree with it.


## Current Implementation Status

  Implemented:
  - Supabase Auth gate with teacher profile sync.
  - Real students list/profile using `students`.
  - Student create/edit/active toggle.
  - Invoice creation from student profile and financial page.
  - Payment registration against invoices.
  - Real dashboard data from Supabase.
  - Real financial page with filters and payment registration.
  - Real schedule page using `students` and `lessons`.
  - Lesson creation, editing, deletion, and status updates in Supabase.
  - Real materials page using Supabase `material_folders`, `materials`, and private Storage uploads.
  - Teacher-created material folders/subfolders with search and type filters.

  Still Mocked / Pending:
  - Reports.
  - Receipts generation.
  - Attendance flow beyond lesson status changes.
  - External calendar/meeting API integration.

  Important Notes:
  - `database/schema.sql` remains the database source of truth.
  - Payments must stay linked to `invoices`, not directly to `students`.
  - Dashboard and financial pages depend on RLS-scoped Supabase queries.
  - Schedule data should come from Supabase, not `src/lib/mock-data.ts`.
  - The schedule page currently does not integrate with Google Calendar or meeting APIs.
  - Materials use the private Supabase Storage bucket `materials`.
  - Material file paths are scoped as `<teacher_id>/<file_id>-filename` so Storage RLS can isolate teacher files.
  - `database/materials_storage_migration.sql` creates the private materials bucket and Storage policies.
  - `database/materials_permissions_fix.sql` repairs grants/defaults/RLS for material tables.
  - `database/materials_policy_recursion_fix.sql` fixes the self-referential material folder policy using `can_use_material_folder_parent`.

  ACTUAL COMMIT:
    Will be updated after the materials implementation commit is created.
