# Supabase Auth Setup

This project has the frontend Auth flow implemented, but it needs a real
Supabase project to be tested end to end.

## What The App Already Expects

The app reads these public Vite environment variables:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Do not put the Supabase `service_role` key in the frontend environment.

## Supabase Dashboard Steps

1. Create or open the Supabase project for GenGlish.
2. Go to Project Settings > API.
3. Copy the Project URL into `VITE_SUPABASE_URL`.
4. Copy the public anon key into `VITE_SUPABASE_ANON_KEY`.
5. Go to SQL Editor.
6. Run `database/schema.sql`.
7. Go to Authentication > URL Configuration.
8. Set the local site URL to the Vite dev URL, usually `http://localhost:5173`.
9. Add redirect URLs for local development:

```text
http://localhost:5173
http://localhost:5173/auth
http://localhost:5173/reset-password
```

Add the same `/reset-password` URL for every origin the app runs on (production,
Lovable preview). The "Esqueci minha senha" email links there; if it is missing,
Supabase sends the teacher to the Site URL instead.

## Signup Behavior

When a teacher signs up, Supabase creates the Auth user first. After a session is
available, the app upserts the matching `teachers` row using the Auth user ID.

That means:

- `teachers.id` equals `auth.users.id`.
- RLS policies can use `auth.uid()` directly.
- If email confirmation is enabled, the `teachers` profile row may be created
  only after the teacher confirms email and signs in.

## Current App Flow

- `/auth` is public.
- All other routes require an authenticated Supabase session.
- The sidebar shows the authenticated user's name/email.
- Logout redirects back to `/auth`.

## Next Implementation Step

After the Supabase project is configured and `schema.sql` is applied, the next
product step is replacing the mock student list with real Supabase queries and a
real "new student" form.
