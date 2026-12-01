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
- Student portal accounts are Supabase Auth users linked to one `students` row through `students.auth_user_id`, set only by `accept_student_invite()` (a trigger blocks any other change to a non-null value). The role is decided in the database (`get_my_role()`), never from `user_metadata`. Students have no direct SELECT policy on teacher tables; they read through `SECURITY DEFINER` functions `student_portal_*` that return only safe columns (no `students.notes`, `lessons.notes`, `invoices.notes`, `payments.notes`, guardian data or `lesson_history`). Add new student-visible data by extending those functions, not by adding student RLS policies to teacher tables.
- Generated contracts are frozen snapshots (`contracts.title`, rendered `body`, filled `fields` JSONB); never re-render an existing contract from current student or template data.

## Product Scope Order

1. Build the teacher-facing product first.
2. Make the teacher workflows functional, secure, and maintainable.
3. Later, add a separate student area with different screens and permissions. (First version built on 2026-12-01; see "Student portal" under Current Implementation Status.)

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
- Invoice deletion from the financial page with confirmation; deleting an invoice removes its linked payments through the existing database cascade.
- Recurring invoice creation from the new student flow: after a student is created, the UI asks whether to launch recurring invoices and can create the next 12 monthly invoices in `invoices`.
- The student profile Financial tab has a "Gerar faturas recorrentes" button (active students only) that reuses `createRecurringInvoicesForStudent` to create the next 12 monthly invoices; months that already have an invoice are skipped, so it is safe to run again after the series ends or for students created without recurring invoices. Implemented in commit `f8244b57afdd709ca3d3f629058fa0d310ea6087`.
- Payment registration against invoices.
- Real dashboard data from Supabase.
- Real financial page with filters and payment registration.
- Financial invoices table can be filtered by student name (case- and accent-insensitive), combined with the open/paid/all status filter. Implemented in commit `a928a3d3e08e48aa49ca99e8aed4cc57f542f243`.
- Financial invoices table has a due date filter (`dueFilter` in `src/routes/financial.tsx`), combined with the student name and status filters: "Vencimento ate este mes" (default; due month <= current month, so overdue invoices stay visible and future recurring invoices are hidden), "Todos os vencimentos", or one specific month (options built from the loaded invoices' `due_date` months). Filtering is client-side. Implemented in commit `6f205bdab7a036b18a679c1ec00c068870c416ff`.
- Real schedule page using `students` and `lessons`.
- Lesson creation, editing, deletion, and status updates in Supabase.
- Absence-to-makeup flow implemented in commit `0feda1c`: when a teacher marks a lesson as `absence`, the schedule asks whether to generate a pending makeup; accepting creates a `makeup_lessons` row linked to the original lesson, declining only records the absence.
- Pending makeups can be scheduled from the student profile schedule tab; scheduling creates or updates a linked `lessons` row with status `makeup`, stores `scheduled_date`, and keeps the makeup pending until the linked makeup lesson is marked completed.
- Monthly lesson scheduling from the schedule page: after creating a lesson manually, the UI asks whether to repeat it on the same weekday/time for the remaining dates in that month.
- Bulk monthly lesson creation skips existing lessons for the same student/start time and reports Google Calendar sync results.
- Real materials page using Supabase `material_folders`, `materials`, and private Storage uploads.
- Teacher-created material folders/subfolders with search and type filters.
- Material folders and subfolders can be renamed or deleted from the Materials tree. Deletion requires confirmation; the database cascades deletion to descendant folders and sets their materials' `folder_id` to null, so materials remain in the library without a folder. Implemented in commit `8e1c0d49e5304f645f83eb6369b81cda14bf938a`.
- Material deletion from the library is available with a confirmation dialog. It deletes the teacher-owned `materials` row, which cascades to student/lesson material links, and then removes an uploaded file from the private Storage bucket. If file cleanup fails, the UI warns that the material record was deleted but the file remains. Implemented in commit `69991b018cd2ba1bcd81036aab5daeac0891ada8`.
- Real receipts page listing payment history from Supabase `payments` joined through `invoices` and `students`.
- Receipt PDF generation on demand with `jspdf`, loaded dynamically only when the teacher clicks to generate/download.
- Receipt filters by student name and paid billing month.
- Real reports page using Supabase data from `students`, `lessons`, `makeup_lessons`, and `payments`.
- Reports now show real completed lessons, worked hours, absences, completed makeups, active/inactive students, revenue evolution, and lesson status distribution.
- Settings now has a real teacher profile form backed by `teachers`, including name, phone, timezone, currency, interface language, and teacher photo upload.
- Dark mode is implemented with a persisted browser preference, a header toggle, and a Settings appearance switch.
- Student create/edit supports uploading a student photo from a local file.
- Student and teacher photos are stored as private Supabase Storage paths in `students.photo_url` and `teachers.avatar_url`; UI display uses temporary signed URLs exposed as `photo_display_url` / `avatar_display_url`.
- Student photos now appear in the students list, student profile, dashboard, schedule, and financial screens.
- The sidebar teacher identity now reads from the real `teachers` profile and displays the signed avatar URL when available.
- Google Calendar / Meet integration is implemented with Supabase Edge Functions and OAuth.
- Settings has a Google Calendar and Meet connection card that starts OAuth, shows connection status, and supports disconnecting.
- Lesson create/update/status/delete now attempts to sync the related Google Calendar event server-side through `google-calendar-sync`.
- New Google Calendar events are created with `conferenceData.createRequest`, so the generated Google Meet link is saved back into `lessons.meet_link`.
- The schedule lesson details dialog shows an "Abrir Google Meet" action when a Meet link exists.
- The schedule page has a "Sincronizar Google" action (icon button with tooltip in the page header) that retries Google Calendar sync for all lessons in the currently open month.
- `google-calendar-sync` records sync errors in `lessons.google_calendar_sync_error`, shown in the lesson details dialog.
- If Google returns `invalid_grant`, `google-calendar-sync` deletes the invalid `google_connections` row and tells the user to reconnect Google Calendar in Settings.
- Edge Functions deployed to Supabase project `chtweibzpcdlotclymos`: `google-auth-start`, `google-auth-callback`, `google-auth-complete`, `google-status`, `google-disconnect`, and `google-calendar-sync`.
- Schedule weekly calendar grid was visually reduced by about 25% in commit `1450149` by tightening the grid column widths, row heights, and internal spacing.
- Schedule grid showed only hours containing lessons in commit `078a7f3` (a stakeholder request to avoid empty rows). Superseded by the redesign below.
- Schedule page redesign (`src/routes/schedule.tsx`, commit `2d50f77b7d3b6d82d5cd2a2883e6c79c22fc8fba`): desktop (`md+`) shows only the time grid (`ScheduleGrid`) and mobile shows only a per-day list (`WeekList`, with a "+" per day); the old duplicated `WeekCards` below the grid is gone. The grid covers every hour from the first lesson start to the end of the last lesson in the week (no gaps; minimum 4 hours; 08:00-18:00 when the week is empty, see `getHourRange`), and its height is tied to the viewport (`h-[max(24rem,calc(100dvh-19rem))]`) so the whole day fits without page scroll; this keeps the stakeholder goal of not scrolling through empty hours. Lesson blocks are absolutely positioned and sized by `duration_minutes`; overlapping lessons share the column width (`layoutDayLessons`). Each empty hour cell is a button that opens "Nova aula" prefilled with that day/hour; lesson blocks are sibling buttons (no nested interactive elements). Header and grid rows share one horizontal scroll container so columns stay aligned. Week starts on Monday; Saturday/Sunday columns are hidden unless they have lessons. Week navigation (`‹ Hoje ›`) sits next to the week label ("20 – 26 de outubro de 2026"); the summary cards were replaced by `StatusLegend` (color dot + label + count per status). `statusColors` have `dark:` variants and a colored left border. Deleting a lesson from the details dialog now requires an AlertDialog confirmation.
- Makeup flow commit: `0feda1c` (`Add absence makeup scheduling flow`).
- Student deactivation cancels pending items (in `setStudentActive`, `src/lib/students.ts`), after a confirmation dialog on the student profile: future `scheduled`/`makeup` lessons become `canceled` (rows kept, Google Calendar events deleted), `pending` makeups become `canceled`, and `pending` invoices with no payment and `due_date` from today on become `canceled`. Past lessons, payments, and overdue or partial invoices are kept as history/receivables. Reactivating does not restore canceled items. Implemented in commit `e3234dd37308c69cfb71b8e00836b28cd15f305e`.
- Login page (`src/routes/auth.tsx`) was redesigned: on desktop, a left hero panel with a fixed blue gradient (same in light and dark mode), dot texture, headline, three floating sample preview cards (next lesson, payment received, active students; demo data only), and a module list; on the right, a borderless form with mode-specific heading, icon inputs, password visibility toggle, and a sign-in/sign-up switch link. On mobile the hero is hidden and the logo sits above the form. Auth logic is unchanged. Implemented in commit `ea2885a4398f1cebce7ff96a5d3fed9c22dffbb7`. The next-lesson sample card shows student "Rafaela Oliveira" (card widened to `w-[22rem]` so the name fits), changed in commit `69d96943f33e4843ecd75fec9790d1f69308a755`.
- Brand logo: a blue (`#2563eb`) speech bubble with a white "G" inside, replacing the old `GraduationCap` placeholder. Rendered by the shared `GenGlishLogo` component (`src/components/layout/GenGlishLogo.tsx`; bubble uses `currentColor`, the "G" color is the `letterColor` prop) in the sidebar header and on the login page (white bubble with blue "G" on the desktop hero, blue bubble on mobile). `public/favicon.svg` uses the same mark (`public/favicon.ico` is still the old image). Exported assets live in `brand/` (SVGs, PNGs for Instagram avatars, Google OAuth 120x120, Apple touch icon, horizontal lockups; see `brand/README.md`). Implemented in commit `8aa27609feb62d2844eafaa2be2dedf13cbd9495`.
- Contracts module: "Contratos" menu (`/contracts`, between Agenda and Financeiro) with a Contratos tab (list filtered by student/status, PDF download, status menu) and a Modelos tab (create, edit, duplicate, set default, archive, delete templates; placeholder chips insert `{{key}}` at the cursor). Templates use `# ` headings, `* ` bullets and the layout markers `{{bloco_partes}}` / `{{bloco_assinaturas}}`; the 21 placeholder keys live in `contractPlaceholderGroups` (`src/lib/contracts.ts`). The generator dialog (`src/components/contracts/ContractGeneratorDialog.tsx`) prefills from the teacher profile, the student and the latest `student_plan_history.lesson_duration_minutes`; monthly fee is suggested as `lesson_price * weekly_frequency * 4` (same rule as recurring invoices) and is editable; days/times are typed per contract. Saving creates a `draft` with a frozen snapshot. PDFs are generated client-side with jsPDF (`generateContractPdf`), mirroring the teacher's original layout (navy header, wine footer, light-blue parties block, signature lines, page numbers); party labels are intentionally neutral (`PROFESSOR(A)`, `ALUNO(A)`) by user decision. Status transitions: draft -> sent/signed/canceled, sent -> signed/canceled, signed -> ended; only drafts can be deleted. A default template (the teacher's own contract text) is created from code via "Usar modelo padrao", not seeded by SQL. Students gained optional `guardian_name/cpf/phone/email` (form section + profile card; the guardian block prints only when the name is filled), the student profile has a Contratos tab, and Settings edits the teacher `cpf_cnpj`. Schema: `database/contracts_migration.sql` (idempotent; whether it has been run in Supabase was not confirmed) plus mirrored changes in `database/schema.sql`. A teacher-facing how-to guide exists as a Claude Doc (https://claude.ai/artifact/3LHHbJWGVrZor6ixEjweMq). Implemented in commit `c68c883a3a69243bdd1ed97123eafaf7c1850706`.
- Dashboard "Aulas de hoje" and "Proximas na semana" exclude `canceled` lessons (`listUpcomingLessons` in `src/lib/dashboard.ts` filters `status != canceled`), so lessons canceled manually or by student deactivation stay in the schedule as canceled but no longer show on the dashboard. `completed` and `absence` lessons from the current day still appear in "Aulas de hoje". Implemented in commit `3beaaad0e0933fde58004e3b73278fa3bf28babc`.
- Students list (`src/routes/students.index.tsx`) has a status filter next to the search box: Todos (default), Ativos, Inativos. Filtering is client-side over the already loaded `students` list and combines with the text search. Implemented in commit `17d0ea2109a3f06acaba7bd467dbee2c62e86b98`.
- Security hardening before production (commit `8ed7e1b4ee34d91a82f17a312c24f3f181a6358b`): Google OAuth flow split into callback + `google-auth-complete` (see Google notes below); return URLs fail closed without `GOOGLE_OAUTH_ALLOWED_RETURN_ORIGINS`; Edge Functions use `errorStatusAndMessage` (`supabase/functions/_shared/google.ts`) to return a generic message for unexpected errors and log details server-side; `npm update` brought production dependencies to 0 `npm audit` vulnerabilities. Follow-up commit `b5777563b338d4bc0efae5e4927e2febea302993`: `src/lib/google.ts` turns non-2xx Edge Function responses into the function's `{ error }` message (`toReadableError`), and allowed return origins tolerate a trailing slash (redeployed `google-auth-start` and `google-auth-callback` on 2026-10-22). Deployed by the user to Supabase on 2026-10-22. A security review on the same date found RLS enabled on all tables, private Storage buckets, and no secrets in git history. Open follow-ups: restrict Edge Function CORS (`*` today) to the app domain, add `allowed_mime_types` to the `materials` bucket, consider Supabase Vault for Google tokens, and confirm in the Supabase dashboard that Security Advisor is clean and Auth has email confirmation, leaked-password protection and production-only redirect URLs. `npx tsc --noEmit` reports pre-existing TS2352 cast errors in `src/lib/dashboard.ts` and `src/lib/receipts.ts` (build is unaffected).
- Performance fixes (commit `b9ff0923df573442b9cdce7af6d4a9f35696d1e9`): `AuthProvider` (`src/lib/auth.tsx`) keeps a `profileUser` that only changes when the signed-in user id changes, and `ensureTeacherProfile` runs only on that change. Before, every Supabase token refresh (which happens when the tab regains focus) reset `profileReady`, so `AuthGate` unmounted the whole app behind "Preparando perfil do professor..." and open forms/dialogs were lost. Do not make the profile sync depend on the `session` object again. The `QueryClient` (`src/router.tsx`) uses `staleTime: 30_000` so navigating between pages reuses cached data; mutations still invalidate their queries. `syncLessonsWithGoogle` (`src/lib/students.ts`) runs up to 3 Edge Function calls concurrently (`mapWithConcurrency`, `googleSyncConcurrency`) instead of sequentially. Known remaining latency: creating/updating a single lesson still awaits `google-calendar-sync` before the dialog closes (1-2s); moving that to the background was proposed but not done, because the Meet link would appear a few seconds later.
- Dashboard pending makeups (commit `889f46515589e5059c592ed9606162f2f447385c`): the "Reposicoes pendentes" card in `src/routes/index.tsx` is clickable (amber highlight) when the count is above zero and opens a right-side `Sheet` listing `pending` makeups oldest first, with student photo/name (links to the profile), original date, days pending, and the scheduled date when set. Each row has an "Agendar"/"Reagendar" button that opens the shared `ScheduleMakeupDialog` (`src/components/makeups/ScheduleMakeupDialog.tsx`), which owns the `scheduleMakeupLesson` mutation and invalidates `dashboard`, `schedule-lessons` and `student-profile`; the student profile now uses the same dialog. `listPendingMakeups` (`src/lib/dashboard.ts`) returns full `MakeupLesson` rows plus `students(name, photo_url)`, exposed as `DashboardData.pendingMakeups`. Note: makeups stay `pending` after getting a date (until the linked lesson is completed), so the card count includes scheduled ones and its hint shows how many are still without a date.
- Material notes (commit `f9c3a78195d84c9ff4374d6f4f1b450829575f6d`, requested by a user who wanted a notepad): a "Nova anotacao" button next to "Nova pasta" in `src/routes/materials.tsx` opens `NoteEditorDialog` (title, folder, plain-text `Textarea`; plain text was a user decision, a rich editor can come later without schema changes). It autosaves 800ms after the last edit and on close, never runs overlapping saves (edits made during a save trigger a follow-up save), creates the row only once title or content is non-empty (empty title saves as "Sem titulo"), and warns on tab close with unsaved edits. Notes are material type `note` with text in `materials.content` (no file or link); they appear in folders, search (which also matches `content`) and a new "Anotacao" type filter, and their card shows a 3-line preview and "Editado em ..." and opens the editor instead of a download URL. `updateMaterialNote` (`src/lib/materials.ts`) updates title/content/folder. Notes are private to the teacher by user decision, designed to be easy to change: `is_material_type_shareable()` plus triggers on `student_materials` and `lesson_materials` reject notes, mirrored by `shareableMaterialTypes` / `isMaterialShareable()` in `src/lib/materials.ts` (change both together; no share-to-student UI exists yet, so any future one should use `isMaterialShareable`). Schema: `database/material_notes_migration.sql` (idempotent; the user ran it in Supabase on 2026-10-28) plus mirrored changes in `database/schema.sql`, including the renamed `materials_source_check` constraint.
- Material note editor undo/redo and links (superseded by Tiptap undo/redo in the rich text notes entry below; commit `8514c36f5ef9845d163acbd1d8baa6acff02f9de`, user request): `NoteEditorDialog` keeps its own content history (`undoStack`/`redoStack`) instead of relying on native browser undo, which is unreliable on React-controlled fields. Ctrl/Cmd+Z undoes, Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z redoes, and icon buttons next to "Concluir" do the same. Typing without a pause longer than `noteUndoGroupMs` (1s) is one undo step; up to `noteUndoLimit` (200) steps; undo/redo trigger autosave; history resets when the dialog closes. Only the content textarea uses this history (the title keeps native undo). Notes stay plain text: `extractNoteLinks` finds `http(s)://` and `www.` links (trailing punctuation stripped, `www.` gets `https://`, only http/https accepted via `isValidExternalUrl`) and lists them under the textarea as "Links na anotacao", opening in a new tab with `rel="noopener noreferrer"`.
- Compact note links (commit `6326c52c6a591a0c322104168d387fd6f7df5478`, user found long link lists ugly): the "Links na anotacao (N)" chips in `NoteEditorDialog` show a short label from `formatNoteLinkLabel` (hostname without `www.` + decoded last path segment, e.g. `eslwriting.org · Simple-Present-Be-short.pdf`; hostname only when there is no path), capped at `max-w-[16rem]` with truncation and the full URL in `title`. Only the first `NOTE_LINKS_PREVIEW` (4) links show; a "+N links"/"Mostrar menos" toggle reveals the rest, and the list scrolls past `max-h-40`.
- Rich text material notes (commit `72b687657a909c86f0fbacec86908f7b73f8652a`, user request): the note `Textarea` was replaced by `NoteRichEditor` (`src/components/materials/NoteRichEditor.tsx`, Tiptap v3, lazy-loaded with `React.lazy` so the ~127 KB gzip editor chunk only loads when a note opens; `immediatelyRender: false` for SSR). Basic formatting only by owner decision: bold, italic, underline and a multicolor highlight with 4 pastel colors (yellow, green, blue, pink) plus "remove highlight"; headings, lists, quotes, code and strike are disabled in StarterKit so pasted content can't create formats the toolbar can't undo. Tiptap's own undo/redo replaced the custom `undoStack`/`redoStack` (buttons moved into the toolbar; Ctrl+Z/Ctrl+Y still work). Links are autolinked; plain click edits, Ctrl/Cmd+click opens. Notes are stored as HTML in the same `materials.content` column (no schema change); `src/lib/note-content.ts` detects HTML (`isNoteHtml`), converts old plain-text notes to paragraphs on open (`noteContentToHtml`; they stay plain text in the database until edited) and strips HTML for card previews, search and the "Links na anotacao" chips (`noteContentToPlainText`, `extractNoteHrefs`; the owner asked to keep the chips). An empty editor saves `""`. Highlight text color is forced dark in `.note-editor mark` (`src/styles.css`) so it stays readable in dark mode.
- Collapsible material folders (commit `02301812a4019c6e5f707ddf94b399e9a8c57ded`, user found long folder trees cluttered): in `src/routes/materials.tsx`, every `FolderTree` row with subfolders has a chevron that collapses/expands its children (rows without children get an aligned spacer). The "Pastas" header has a "Recolher todas / Expandir todas" button, shown only when some folder has subfolders. Collapsed state is a `Set` of folder ids stored per browser in `localStorage` key `genglish-materials-collapsed-folders` (read in `useEffect` to avoid SSR/hydration mismatch, wrapped in try/catch); everything starts expanded. Creating a subfolder expands its parent; a collapsed folder that hides the selected descendant gets a light `bg-primary/10` highlight (`FolderButton` `highlighted`).
- Receipt PDF redesign (commit `fc6980f50da05eabfb60a29aaaa8e74e2cf82a1f`, user found the receipt layout ugly): the jsPDF layout moved to `src/lib/receipt-pdf.ts` (`buildReceiptPdf(data: ReceiptPdfData)` returns the doc; no Supabase imports, so it can be rendered outside the app for previews). `generateReceiptPdf` in `src/lib/receipts.ts` maps the payment/teacher to `ReceiptPdfData` and calls `doc.save`; `formatBillingPeriodLabel`/`formatFullDate` are re-exported from `receipts.ts`. Layout uses the contract PDF palette (navy `27,34,89`, soft blue `238,243,253`): navy top bar, issuer header (teacher name, CPF/CNPJ, email and phone) with "RECIBO", number and issue date on the right, a highlighted amount box with the competency, a declaration sentence with the amount in words (`amountInWords`/`integerInWords`, pt-BR, up to millions), a 2-column details grid (student, received by, payment method, payment date), optional notes, a signature line with the teacher CPF/CNPJ, and a footer. Text is accented and passes through a local `toPdfText` (Latin-1 only). `getReceiptsData` now also selects `teachers.phone, cpf_cnpj` and `students.cpf_cnpj` (base-schema columns; guardian columns were not used because `contracts_migration.sql` may not have run). CPF/CNPJ/phone lines are omitted when empty.
- Chart redesign (commit `18f792baf5144d74b0446b40284d8521720917cd`, user found the charts ugly): charts live in `src/components/charts/`. `RevenueChart` (area chart, used by the Dashboard with `summary="compact"` = month revenue + % vs previous month, and by Reports with `summary="full"` = period total, monthly average, best month) and `MonthlyRevenueChart` (Financial: received bars, current month emphasized, dashed `ReferenceLine` for forecast, month progress bar received vs forecast; `previsto` is the same current forecast for every month, so it is not drawn as bars). Reports "Status das aulas" pie was replaced by `StatusBreakdown` (total, segmented horizontal bar, list with count and %, linked hover). All use custom card-styled tooltips, Y axis via exported `compactBRL` ("R$ 1,2 mil"), `formatMonth` ("Jan"), and empty states. Colors are CSS tokens in `src/styles.css` with light and dark values: `--chart-revenue` and `--status-completed/scheduled/absence/canceled/makeup` (referenced from `src/lib/reports.ts`); grid/ticks use `--border`/`--muted-foreground`. Do not hardcode oklch colors in charts again, they broke dark mode.
- Password recovery (commit `7649be37e0e123bffa3c1beda06440a72976b8b5`): the login page (`src/routes/auth.tsx`) has an "Esqueci minha senha" link next to the password label (sign-in mode) that switches to a recovery form; it calls `requestPasswordReset` (`src/lib/auth.tsx`, `supabase.auth.resetPasswordForEmail` with `redirectTo = <origin>/reset-password`) and always shows the same "check your email" message. The public route `src/routes/reset-password.tsx` (bypasses `AuthGate` in `__root.tsx`) uses the recovery session the Supabase client creates from the link, asks for the new password twice and calls `updatePassword` (`supabase.auth.updateUser`); expired/used links (`error_code=otp_expired` in the URL) or a missing session show an error with a way back to `/auth`. No database change. Supabase dashboard requirement: every origin's `/reset-password` must be in Authentication > URL Configuration > Redirect URLs; real users need custom SMTP because Supabase's built-in email only reaches project team members and is heavily rate-limited.
- WhatsApp payment reminder ("Cobrar", commit `f60873ff12c21728989f74c19d4d6cdd5deb36b0`): overdue invoices (`getDisplayInvoiceStatus === "overdue"` with balance > 0) show a "Cobrar" button in the Financial table and in the student profile Financial tab. It opens `ChargeWhatsappDialog` (`src/components/financial/ChargeWhatsappDialog.tsx`) with an editable message built by `buildPaymentReminderMessage` (`src/lib/whatsapp.ts`: recipient first name, student name when sent to the guardian, billing month, remaining balance, due date, teacher Pix key when set) and an "Abrir WhatsApp" link to `wa.me` with the text prefilled; the teacher sends it inside WhatsApp, nothing is sent automatically and nothing is recorded (user decisions: guardian phone first when valid, with a selector when both phones exist; overdue invoices only; no "cobrado em" tracking yet). `buildWhatsappUrl` moved to `src/lib/whatsapp.ts` and adds `55` only to 10-11 digit numbers. The teacher Pix key is `teachers.pix_key`, edited in Settings; it requires `database/teacher_pix_key_migration.sql` (mirrored in `schema.sql`), and because `src/lib/teachers.ts` selects `pix_key` explicitly, the app cannot load the teacher profile until that SQL has run. The user ran that SQL in Supabase on 2026-11-11 and confirmed the flow works. `listFinancialInvoices` now joins `students(*)` so phone/guardian columns are available without breaking if `contracts_migration.sql` did not run.
- Privacy policy page (commit `69848a71e7a218796316b371af65803b24dfc1f2`): public route `/privacidade` (`src/routes/privacidade.tsx`, bypasses `AuthGate` in `__root.tsx`), linked from the sign-up tab of `/auth` ("Ao criar a conta, você concorda com a Política de Privacidade"). Portuguese LGPD-oriented draft written by AI from what the app actually does, not reviewed by a lawyer: teacher is controller of student/guardian data and GenGlish is operator; lists stored fields, no tracking cookies/analytics (only login session and UI preferences in the browser), sharing only with Supabase, optional Google Calendar/Meet (student name, lesson time and student email as attendee), WhatsApp via teacher-initiated `wa.me`, the email provider, and legal obligations; rights requests by email within 15 days. Contact email is the owner's `CONTACT_EMAIL` constant with `LAST_UPDATED` date in the file. Keep it in sync when adding integrations, analytics or new collected data. There is no in-app data export or account deletion yet; the policy says those are requested by email.
- Public terms and home pages for Google OAuth branding (commit `8e2a836a2fc4561149723a1ceb0e7cedca1a16e6`): `/termos` (`src/routes/termos.tsx`, Portuguese terms of use written by AI, not reviewed by a lawyer: GenGlish is an organization tool that does not process payments between teacher and student, 18+ accounts, teacher is responsible for student data and uploaded content, contracts/receipts templates are not legal advice, future paid plans only with prior notice, Brazilian law and CDC consumer forum) and `/sobre` (`src/routes/sobre.tsx`, public home page describing the features and the optional Google Calendar use, linking to the terms and privacy policy). `/privacidade` and `/termos` share `LegalPage`, `LegalSection`, `ContactEmailLink` and `PublicFooter` from `src/components/layout/LegalPage.tsx` (`CONTACT_EMAIL` now lives there). The privacy policy gained a Google API Services User Data Policy / Limited Use paragraph (only `calendar.events` plus name/email). Public routes are listed in `PUBLIC_PATHS` in `__root.tsx`; the sign-up text on `/auth` cites both terms and privacy, and `/auth` shows the public footer. On 2026-11-12 the owner published the Google OAuth app (Testing -> In production, still unverified, so users see the "app not verified" warning and there is a 100-user cap). Google branding links: home `https://genglishteachly.pages.dev/sobre`, privacy `/privacidade`, terms `/termos`.
- Public FAQ page "Dúvidas frequentes" (commit `cacd598adb51247310d2600dbff70485d241f8a4`): `/ajuda` (`src/routes/ajuda.tsx`, accordion grouped by account, Google Calendar, financial, students/lessons and privacy; uses `LegalPage`). It is in `PUBLIC_PATHS`, so logged-in teachers open it from the sidebar without the app shell and "Voltar" (`/auth`) sends them back to the dashboard. Linked from the sidebar, `PublicFooter` and `/sobre`. The answers describe current behavior (unverified-app warning, one-way Google sync, recurring invoices, partial payments, "Cobrar" on overdue invoices, deactivation cancellations, LGPD requests by email), so update the matching answer and `LAST_UPDATED` whenever one of those changes (e.g. Google verification approved, LGPD self-service, reverse Google sync).
- Student portal / area do aluno (user request, plan approved 2026-12-01; commit hash recorded in the next documentation commit): requires `database/student_portal_migration.sql` (column `students.auth_user_id`, table `student_invites`, functions `create_student_invite`, `get_student_invite_info` (public), `accept_student_invite`, `get_my_role`, `student_portal_profile/lessons/makeups/invoices/payments/materials`, Storage policy "Students can read shared material files"). Flow: on the student profile ("Dados" tab, `StudentPortalAccessCard`) the teacher creates an invite (7-day token, older pending invites revoked) and sends `/convite/<token>` by WhatsApp or copies the link. `src/routes/convite.$token.tsx` lets the student sign up (token stored in `user_metadata.student_invite_token`, `emailRedirectTo` back to the invite page because email confirmation is ON) or log in with an existing account and accept. `resolveRole` in `src/lib/auth.tsx` runs on every login: teacher/student from `get_my_role()`; a "none" account with an invite token tries `accept_student_invite`, and on failure stays "none" (`PendingAccessScreen` in `__root.tsx`) instead of becoming a teacher; only accounts without an invite token get `ensureTeacherProfile`. If `get_my_role` does not exist yet (PGRST202) it falls back to the old teacher-only behavior. `AuthGate` sends students to `/aluno` and teachers away from it. Student screens (`src/routes/aluno*.tsx`, own mobile-first layout with bottom nav, data in `src/lib/student-portal.ts` + `src/components/student/portal-shared.tsx`): Inicio (next lesson with Meet link, open invoices total, pending makeups), Aulas (upcoming, pending makeups, last 30 lessons), Financeiro (teacher Pix key with copy, open invoices due up to the current month, future invoices listed separately, receipts PDF via the same `buildReceiptPdf` and receipt number format as the teacher), Materiais (shared materials; files via signed URL). Teachers share materials from the library card ("Compartilhar com alunos", `ShareMaterialDialog`; notes stay unshareable). The teacher can cancel a pending invite or remove access (sets `auth_user_id = null`, no data deleted). Supabase dashboard step: add `https://<domain>/convite/*` (and localhost/preview origins) to Auth Redirect URLs. Out of scope for v1: student editing own data, contract view, level/objective, notifications, lesson content (`lesson_history`), materials assigned per lesson (`lesson_materials`).

Still Mocked / Pending:

- Attendance flow beyond lesson status changes.
- Reverse sync from changes made directly in Google Calendar.
- Drive integration for lesson files/materials.
- Contracts: electronic signature through the system, editing a draft contract in place, mandatory guardian for minors, and the student-facing view of their own contract.

Backlog agreed with the owner on 2026-11-11 (postponed by the owner; pick up from here):

- Real attendance: per-student monthly lesson count and absence %, plus a per-lesson note of what was covered ("o que foi visto hoje"), which could later feed reports for parents.
- "Cobrado em" tracking for the WhatsApp "Cobrar" button, so the teacher does not charge the same invoice twice. Needs a new column (e.g. on `invoices`) and SQL in Supabase.
- LGPD self-service: in-app export of a student's data and permanent deletion (today only deactivation exists), and teacher account deletion. The privacy policy (`/privacidade`) currently says these are requested by email.
- Automated tests, starting with money logic: recurring invoices, partial payments, and the cancellations done by `setStudentActive` on deactivation.
- Classrooms/groups ("turmas/salas") are in the original product vision but not in the schema; the owner still has to decide whether lessons stay one-to-one only.
- Low-priority security hygiene (owner agreed to wait until the app opens to more teachers): restrict Edge Function CORS to the app origins (reuse `GOOGLE_OAUTH_ALLOWED_RETURN_ORIGINS`, then redeploy the six Google functions, `google-auth-callback` with `--no-verify-jwt`), and add `allowed_mime_types` / a file size limit to the `materials` bucket. Supabase Security Advisor was checked clean on 2026-11-11.
- Google OAuth verification, first attempt rejected on 2026-11-12: (1) home page domain not owned, fixed by the `google-site-verification` meta tag in `__root.tsx` (commit `4721c456817a92fcbad075cc4471aa407455df23`, URL-prefix property `https://genglishteachly.pages.dev/` in Search Console; keep the tag, Google rechecks it); wait 24h after verifying before resubmitting. (2) Logo rejected as not uniquely identifying the brand (white "G" on a blue bubble resembles Google's "G"); the owner was advised to remove the logo from the consent screen, or redesign it later. Remaining steps for Google OAuth verification (removes the "app not verified" warning and the 100-user cap): verify `genglishteachly.pages.dev` (or a custom domain) in Google Search Console with the same Google account that owns the Cloud project, add it to authorized domains, record a demo video (login, connect Google showing the consent screen URL with client ID, lesson created and appearing in Google Calendar), write the `calendar.events` scope justification, and submit in the Verification Center. `calendar.events` is a sensitive (not restricted) scope, so no CASA security assessment is required. Teachers connected while the app was in Testing must reconnect once, because Testing refresh tokens expire after 7 days.
- Small cleanups: `src/lib/mock-data.ts` is imported nowhere (the owner has an uncommitted local edit in it, so ask before deleting); pre-existing `tsc --noEmit` errors in `dashboard.ts`, `receipts.ts`, `students.ts` and `students.$id.tsx` (build unaffected); `public/favicon.ico` is still the old logo.

Important Notes:

- `database/schema.sql` remains the database source of truth.
- Payments must stay linked to `invoices`, not directly to `students`.
- Recurring invoices generated from student registration use the student's `lesson_price`, `weekly_frequency`, `payment_method`, and `due_day`, start from the next due date, and skip existing `student_id + billing_period` rows through Supabase upsert.
- Dashboard and financial pages depend on RLS-scoped Supabase queries.
- Schedule data should come from Supabase, not `src/lib/mock-data.ts`.
- Google OAuth tokens are stored only server-side in `google_connections`; frontend code must never receive refresh tokens or client secrets.
- Google OAuth transient state is stored in `google_oauth_states`. `google-auth-callback` (public, no JWT) only validates the state and redirects back to `return_to` with `google_code`/`google_state` (or `google_error`); it never exchanges the code. The Settings page then calls `google-auth-complete` with the teacher's JWT, which consumes the state only if `teacher_id = auth user`, exchanges the code and upserts `google_connections`. This binding prevents a forwarded consent link from attaching a victim's Google account to another teacher. Do not move the token exchange back into the callback.
- The Google integration schema lives in `database/google_calendar_integration.sql`; it adds `google_connections`, `google_oauth_states`, and Google sync columns on `lessons`.
- Required Supabase secrets for the Google functions: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, and `GOOGLE_OAUTH_ALLOWED_RETURN_ORIGINS`. `GOOGLE_OAUTH_ALLOWED_RETURN_ORIGINS` is mandatory (comma-separated origins; entries are normalized with `new URL(x).origin`, so a trailing slash or path is tolerated): `isAllowedReturnTo` fails closed, so without it "Conectar Google" stops working. Add every origin the app runs on (production, Lovable preview, localhost).
- The current Google OAuth redirect URI is `https://chtweibzpcdlotclymos.functions.supabase.co/google-auth-callback`.
- `google-auth-callback` must be deployed with `--no-verify-jwt`; the other Google functions should remain JWT-protected.
- Google sync is intentionally best-effort from the frontend lesson helpers: a Google failure is logged and should not prevent saving the lesson in Supabase.
- Google Calendar refresh tokens can expire or be revoked by Google. If that happens, reconnect Google in Settings and use the schedule page's monthly sync action to send existing lessons to Google Calendar.
- Materials use the private Supabase Storage bucket `materials`.
- Material file paths are scoped as `<teacher_id>/<file_id>-filename` so Storage RLS can isolate teacher files.
- `database/materials_storage_migration.sql` creates the private materials bucket and Storage policies.
- `database/materials_permissions_fix.sql` repairs grants/defaults/RLS for material tables.
- `database/materials_policy_recursion_fix.sql` fixes the self-referential material folder policy using `can_use_material_folder_parent`.
- `database/material_notes_migration.sql` adds the `note` material type, `materials.content`, the `materials_source_check` constraint and the note-sharing block.
- Profile photo uploads require the private Supabase Storage bucket `profile-photos` with paths scoped as `<teacher_id>/students/...` and `<teacher_id>/teacher/...`.
- A local helper SQL file exists at `database/profile_photos_storage_migration.sql`, but it was intentionally not included in commit `322cc59` because the user asked not to push database files.
- Receipts currently do not create rows in `receipts` and do not store generated PDFs; they derive from existing `payments` data to avoid filling the database unnecessarily.
- The receipts page uses `src/lib/receipts.ts` and `src/routes/receipts.tsx`; no database script was required for the first functional implementation.
- Reports use `src/lib/reports.ts` and `src/routes/reports.tsx`; no database script was required because the existing tables already support the current report metrics.
- Teacher profile reads and writes use `src/lib/teachers.ts`; profile creation should not overwrite saved teacher preferences after the row exists.
- The student portal requires `database/student_portal_migration.sql` (same content is in section 11 of `database/schema.sql`) and the `/convite/*` Auth Redirect URL.
- Contracts require `database/contracts_migration.sql` (tables `contract_templates`, `contracts`, enum `contract_status_enum`, guardian columns on `students`, RLS by `teacher_id = auth.uid()`). No Storage bucket is used: PDFs are generated on demand from the stored snapshot.
- jsPDF's built-in fonts only cover Latin-1; `toPdfText` in `src/lib/contracts.ts` maps typographic characters and drops anything above U+00FF.

LATEST FEATURE COMMIT:
f60873ff12c21728989f74c19d4d6cdd5deb36b0 Add WhatsApp payment reminder for overdue invoices

## Documentation Update

- Commit `b6aa40e` (`Add project README`) created the root `README.md` in Portuguese.
- The README introduces GenGlish, summarizes the implemented teacher workflows and pending work, and documents local setup, Supabase configuration, optional Google Calendar/Meet integration, useful commands, and repository structure.
- Keep the README aligned with the implemented product when major features or setup requirements change. `database/schema.sql` remains the source of truth for the physical database model.
