# Project Tracker
Next.js + Supabase app for projects, tasks and documents.

## Setup
1. Create a Supabase project and run `supabase/migrations/001_init.sql` in the SQL editor (once, on a fresh project).
2. `cp .env.example .env.local` and fill in the project URL and anon (publishable) key. No service-role key is needed.
3. `npm install`, then `npm run dev` (Node 22+).
4. `npm test` runs access-control and overdue tests against an in-memory Postgres (no Supabase needed).

## Deploy (Vercel)
Import the repo, add the two environment variables, deploy. In Supabase > Authentication > URL Configuration, set the Site URL to the Vercel address. Login rate limits are under Authentication > Rate Limits.

## Rules
- Members create and edit tasks; the creator or project owner deletes them.
- Members upload documents (PDF, DOCX, XLSX, PNG, JPG, up to 10 MB); the uploader or owner deletes them.
- Overdue uses East Africa Time.

## Check after deploying
Register two users, create a project, add the second user, add and assign a task, upload, download and delete a file, and confirm a third user sees none of it.

## Not included
Playwright browser tests, project deletion, and the spec's section 14 exclusions.
