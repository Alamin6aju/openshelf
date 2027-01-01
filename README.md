# OpenShelf

OpenShelf is a responsive, rights-conscious digital-library foundation built with Next.js App Router. It provides a considered place to discover books, records clear distribution terms, and does not pretend that a catalog listing includes a file. Visitors can browse without an account.

> **Deployment status:** This repository contains working application routes and Supabase integration points, but it is not a configured production service. Supabase credentials, database migrations, first-admin promotion, a rights-reviewed catalog, and hosting configuration are operator tasks. The bundled catalog is metadata for well-known works; it contains no book files. Admin can upload drafts, edit metadata and tags, publish/unpublish, archive/restore, and delete records. Read/download analytics and high-volume admin catalog tools are not implemented.

> **Launch checklist:** Follow [`OPENSHELF_LAUNCH_GUIDE.md`](./OPENSHELF_LAUNCH_GUIDE.md) for the exact GitHub, Supabase, Vercel, administrator, first-book, backup, and verification steps. Track verified work and remaining blockers in [`OPENSHELF_PROGRESS.md`](./OPENSHELF_PROGRESS.md). PR #1 is merged; launch-readiness changes should be merged before importing `main` into Vercel.

## Technology

- Next.js App Router, React, and strict TypeScript
- Tailwind CSS v4/PostCSS with a custom responsive design system
- Supabase Auth, PostgreSQL, Row Level Security, and Storage integration; optional Backblaze B2 S3-compatible storage for private book files
- Zod server-side validation and Lucide icons
- EPUB.js and PDF.js readers
- Vitest unit tests and Playwright end-to-end tests

## Local development

Requirements: Node.js 20.9 or newer and npm.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Without Supabase environment variables, the app uses a small bundled catalog for browsing and book details. Files and account/admin features remain unavailable; this mode is not a fake authenticated backend. Visit `http://localhost:3000`.

Useful scripts:

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

## Supabase setup

1. Create a Supabase project and note its project URL and publishable/anon key.
2. Install or use the Supabase CLI, authenticate, then link the project:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   The migrations in `supabase/migrations/` create the relational schema, indexes, trigger functions, RLS policies, Storage buckets, seed metadata, security hardening, and the book-file storage-provider field. Review all pending migrations before applying them to a non-empty project.
3. In `.env.local`, set:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   TAKEDOWN_EMAIL=rights@example.org
   ```

   These Supabase values are required. Optional Backblaze B2 variables are server-only. A Supabase service-role key is not used or needed; do not add one. Never expose a service-role key or B2 application key in a browser bundle or commit real credentials.
4. Restart the development server. Public catalog pages now read published records from Supabase. Authenticated members can use the account route and private reading-list policies.
5. Supabase Auth must have email/password enabled. Set allowed site and redirect URLs for local and deployed origins in **Authentication → URL Configuration**. Email confirmation and password-reset emails also require an SMTP/provider configuration for production.

### First administrator

Public signup always creates a `member`; there is no admin registration option. First create and verify your own account at `/signup`. Then, in the Supabase SQL Editor using a trusted project-owner connection, promote exactly that account:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users where email = 'you@example.org'
);
```

Confirm one row was updated. The SQL editor runs with a privileged database role; ordinary users cannot update their role. Keep admin accounts limited and protected with strong authentication.

### Optional Backblaze B2 setup

To move new PDF/EPUB objects to B2, create a **private** bucket and a bucket-restricted application key with only read, write, and delete file capabilities. The application uses the bucket's S3 endpoint and region. Configure `BACKBLAZE_B2_ENDPOINT`, `BACKBLAZE_B2_REGION`, `BACKBLAZE_B2_BUCKET`, `BACKBLAZE_B2_KEY_ID`, and `BACKBLAZE_B2_APPLICATION_KEY` in `.env.local` or Vercel's server environment. Never add a `NEXT_PUBLIC_` prefix. New book uploads then use B2; existing file rows remain in Supabase and covers continue using Supabase Storage. The database migration adds a provider column with a Supabase default for existing rows.

The browser needs CORS permission for the exact local and production site origins because uploads and reading use temporary signed B2 URLs. Follow the complete bucket, CORS, Vercel, and key-rotation instructions in [`OPENSHELF_LAUNCH_GUIDE.md`](./OPENSHELF_LAUNCH_GUIDE.md). The key shown in the earlier setup screenshot is compromised; revoke it and create a fresh key. Do not reuse or share it.

### Books, uploads, and rights

1. Sign in with the administrator account and open `/admin`.
2. Add required book metadata, a PDF or EPUB, and optionally a JPG/PNG/WebP cover. The server checks admin role and Zod metadata, then issues short-lived upload URLs. The browser uploads directly to Backblaze B2 when configured, otherwise to Supabase Storage; covers remain in Supabase. The server checks stored file size, MIME metadata, and file signatures before recording the file. New books remain unpublished drafts.
3. Review the exact edition’s distribution rights, source, license, and attribution before publishing it from the catalog records list. Publishing is denied if there is no file or rights confirmation.
4. `book-files` is a private bucket; the migration permits access only to files for published books with reading or download permission. The reader and download endpoint issue short-lived signed URLs. `book-covers` is public and accepts only the allowed image types. Do not place copyrighted files in either bucket without permission.

The bundled records are metadata only and do not enable reading or downloads. Public-domain status can depend on jurisdiction, edition, and translation. The operator is responsible for reviewing each edition before enabling access. Set `TAKEDOWN_EMAIL` before deployment; the rights page explains the notice review process.

## Architecture

```text
src/app/               App Router pages, metadata, API routes, auth actions
src/components/        Reusable navigation, catalog, forms, covers, readers
src/lib/books.ts       Bundled metadata and local catalog search
src/lib/library.ts     Supabase public-catalog adapter and fallback
src/lib/supabase/      Cookie-aware server and browser clients
src/lib/validation.ts  Shared metadata and upload validation
supabase/migrations/   PostgreSQL schema, RLS, Storage policies, seed metadata
src/lib/*.test.ts      Vitest unit tests
e2e/                   Playwright browser coverage
```

RLS protects member profiles, progress, bookmarks, and reading lists by `auth.uid()`. Admin writes require the database-backed profile role, both in server routes and policies. The public signup flow cannot assign that role. Search uses PostgreSQL full-text indexes and server-side result pagination when Supabase is configured; the local catalog fallback is intentionally small.

## Deployment to Vercel

1. Push this repository to GitHub and import it in Vercel as a Next.js project.
2. Create/configure the Supabase project and apply migrations before deploying.
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` (the canonical HTTPS deployment URL), and `TAKEDOWN_EMAIL` in Vercel’s environment settings. If using Backblaze B2, also add its five server-only `BACKBLAZE_B2_*` variables. Do not expose the service-role or B2 application key.
4. Configure Supabase Auth site/redirect URLs for the Vercel domain and configure production email delivery.
5. Deploy. Vercel builds with `npm run build`; migrations are intentionally not run automatically by the application.
6. Create the first verified account and promote it through the Supabase SQL Editor as above. Upload only rights-reviewed editions.

The generated sitemap uses `NEXT_PUBLIC_SITE_URL`; update that value for preview and production deployments. Supabase Storage bandwidth, Vercel usage, and custom domains may incur charges as use grows.

For exact dashboard navigation and a first-admin procedure, use the launch guide. Security boundaries and operational backup/recovery limits are documented in [`SECURITY.md`](./SECURITY.md) and [`docs/OPERATIONS.md`](./docs/OPERATIONS.md). GitHub Actions definitions live in `.github/workflows/`.

## Current boundaries

- PDF.js provides page rendering/navigation, zoom, fit-to-width, fullscreen, keyboard navigation, and local reading position. EPUB.js provides a table of contents, page/chapter navigation, font size, line spacing, margins, themes, and local position. Signed-in reader progress, bookmarks, and reading lists synchronize through user-scoped tables.
- Email/password signup, login/logout, email confirmation callback, and password reset flows are included. The account page shows the signed-in user's reading list, bookmarks, and recent progress.
- Admin supports draft creation, direct-to-storage uploads, metadata and tag editing, publish/unpublish, archive/restore/delete, and basic counts after rights/file checks. Advanced search/pagination and most-read/download analytics still need product work.
- Featured and recently published shelves are implemented. Popularity-based rankings/recommendations are not yet measured from activity.
- Bengali is available for the primary navigation and home hero, with a persisted language choice; the rest of the interface is currently English.
- Supabase-backed authentication, storage, private progress sync, and admin file workflows cannot be end-to-end validated until a real Supabase project, migrations, email delivery, and administrator account are configured.
- The initial migration creates the schema and policies; later migrations harden helper-function grants and keep site settings private. Apply all pending migrations, not only the initial schema.
- GitHub Actions run lint, typecheck, unit/E2E tests, build, npm audit, and CodeQL after the launch-readiness changes merge. Production deployment and live Supabase testing still require account setup.
