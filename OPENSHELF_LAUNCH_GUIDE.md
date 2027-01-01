# OpenShelf launch guide

This guide matches the repository's current Next.js/Supabase implementation. It does not assume that a Supabase project, SMTP provider, or Vercel project already exists. Never paste passwords, database URLs, API keys, or service-role keys into chat or GitHub.

## 1. GitHub

1. Open [Alamin6aju/openshelf](https://github.com/Alamin6aju/openshelf).
2. Use `main` as the production branch. Pull Request [#1](https://github.com/Alamin6aju/openshelf/pull/1) is merged.
3. Before deploying, make sure any later launch-readiness pull request is also merged. Do not import a feature branch as the permanent production source.
4. Confirm the repository's `main` page contains `package.json`, `package-lock.json`, `src/`, `supabase/`, `.env.example`, and this guide.

**Expected result:** the public GitHub repository has the reviewed release on `main`.

## 2. Create and configure Supabase

### Create the project

1. Open [Supabase Dashboard](https://supabase.com/dashboard) and sign in.
2. Select **New project**, choose the organization, and enter a project name such as `openshelf`.
3. Choose the Free plan only if its current quotas, inactivity behavior, and backup limitations are acceptable. Select a region close to the expected readers.
4. Generate a strong database password and save it in your password manager. Do not reuse your GitHub or email password.
5. Wait for the project status to become healthy/available.

**Expected result:** a Supabase project exists and its Project Settings page shows a project reference and URL.

### Apply the checked-in database migrations

From a trusted terminal with the repository cloned:

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase migration list
npx supabase db push
```

Replace `YOUR_PROJECT_REF` with the Reference ID shown in **Project Settings → General**. Complete the browser login requested by `supabase login`; do not send the access token to anyone.

Before `db push`, inspect the migration list. On a fresh project, the initial schema and every later migration should be pending. If the project already contains tables, data, or a different migration history, stop and take a verified backup before reconciling anything. Do not use `db reset`, manually delete migration history, or force an unknown schema into an existing database.

**Expected result:** the migration list shows the repository migrations as applied. The initial migration creates the public schema, RLS policies, indexes, seed metadata, and Storage buckets; the later security migration removes public access to the free-form settings table and limits execution of internal trigger helpers.

### Verify Storage and Row Level Security

1. In the Supabase project, open **Storage → Buckets**.
2. Confirm `book-files` exists and is **private**; confirm `book-covers` exists and is **public**. The migrations create both; do not make the book-files bucket public.
3. Open **Authentication → Policies** or the table editor's policies view. Confirm the policies exist for `profiles`, `reading_progress`, `bookmarks`, `reading_list_items`, `books`, `book_files`, and `storage.objects`.
4. Do not manually grant `anon` or `authenticated` unrestricted table access to “fix” an application error.

**Expected result:** published metadata is public, member data is owner-scoped, and files remain protected by policy and short-lived signed URLs.

### Configure authentication and email

1. Open **Authentication → URL Configuration**.
2. Set **Site URL** to the final HTTPS Vercel domain after you know it (for example `https://your-project.vercel.app`).
3. Add redirect URLs for `http://localhost:3000/**` and `https://your-project.vercel.app/**`. Add exact Vercel preview URLs only if you intentionally configure preview deployments to use Supabase.
4. Open **Authentication → Providers** and confirm Email is enabled.
5. For production, configure a trusted SMTP provider in the Auth email settings and verify its sender/domain. The built-in test email service is not a production delivery guarantee.

**Expected result:** email confirmation and password recovery links return to the deployed app's `/auth/callback` route.

## 3. Deploy from GitHub to Vercel

1. Open [Vercel New Project](https://vercel.com/new), sign in, and authorize the GitHub integration if prompted.
2. Select **Import** next to `Alamin6aju/openshelf`. If it is absent, use **Adjust GitHub App Permissions** and grant access to this repository.
3. Keep **Framework Preset: Next.js**, **Root Directory: `.`**, and the detected npm install/build defaults. The build command is `npm run build`; do not set a static export/output directory.
4. Set the production environment variables under **Environment Variables**:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL from Supabase **Project Settings → API** |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key from **Project Settings → API Keys** |
   | `NEXT_PUBLIC_SITE_URL` | The exact HTTPS production domain shown in Vercel **Settings → Domains** |
   | `TAKEDOWN_EMAIL` | An inbox monitored by the library operator |

   Apply these to **Production**. Only add them to Preview if you explicitly want previews to access the same Supabase project and its data. The anon/publishable key is designed for browser use; RLS is the security boundary. This app does not require a service-role key. Do not add one.
5. Choose a project name. If Vercel offers the clean `openshelf.vercel.app` domain, use it; otherwise use the exact default domain displayed in **Settings → Domains**. Availability is not guaranteed.
6. Select **Deploy**. If the domain is only assigned after the first deploy, set `NEXT_PUBLIC_SITE_URL` to that exact domain in **Settings → Environment Variables**, save, and redeploy the production deployment.
7. Add the same final domain and localhost callback URLs in Supabase **Authentication → URL Configuration**.
8. In Vercel **Deployments**, confirm the deployment from `main` is marked **Ready**. Open its domain and check the runtime/build logs for errors.

Vercel's GitHub integration normally creates preview deployments for pull requests and production deployments for the configured production branch. Verify **Settings → Git → Production Branch** is `main`. For a custom domain you own, use **Settings → Domains** and follow the DNS records Vercel shows; do not change DNS based on guessed values. This guide assumes the free `vercel.app` domain, not a purchased domain.

**Expected result:** a stable HTTPS `vercel.app` URL serves the OpenShelf app. Review current [Vercel Hobby quotas](https://vercel.com/docs/plans/hobby), Supabase quotas, terms, and storage/egress costs before inviting readers or uploading a large collection.

## 4. Create the first administrator securely

1. Open the production domain and choose **Sign in → Create an account** (`/signup`).
2. Register an account using an email you control, then open its confirmation email and complete verification.
3. In Supabase, open **SQL Editor → New query**.
4. Replace the email in the following query with your own verified address and run it once:

   ```sql
   update public.profiles p
   set role = 'admin'
   from auth.users u
   where p.id = u.id
     and lower(u.email) = lower('you@example.org')
     and p.role = 'member'
   returning p.id, p.role;
   ```

5. Confirm exactly one returned row has role `admin`. If no row is returned, verify the signup email/profile first; do not change the public signup flow or grant admin to a guessed account.
6. Sign out and back in, then open `https://your-project.vercel.app/admin`.

**Expected result:** the verified account reaches the admin dashboard. Public signup always assigns the member role. Keep the SQL editor restricted to trusted project owners.

## 5. Add and publish a rights-cleared book

1. Sign in as the administrator and open `/admin`.
2. In **Add a book**, enter title, author, subject, slug, year, language, publisher, license, license URL, source URL, rights holder, attribution, and description.
3. Select a PDF or EPUB file up to 100 MB. Optionally select a JPG, PNG, or WebP cover up to 5 MB.
4. Choose **Enable reading online** and/or **Permit downloads** only when that specific edition's license permits the corresponding use.
5. Check the rights confirmation only after verifying the edition, jurisdiction, source, and attribution. Select **Save as draft**.
6. Wait for upload verification and the success message. The browser sends files directly to Supabase Storage through a short-lived signed upload URL; the server verifies file metadata and a signature before recording it.
7. In **Catalog records**, review the new draft and select **Publish** only after the rights review. Publishing requires a confirmed rights record and an uploaded file.
8. Open the public book page and verify the details, format, read/download permissions, cover, and attribution.

**Current admin limits:** book creation, draft upload, publishing, unpublishing, archive/restore, deletion, and basic total/published/draft/archived/member counts are implemented. Archive first unpublishes a book; restore returns it as a draft. Delete asks for confirmation, unpublishes the record, removes its Storage objects, then deletes the database record. If Storage removal fails, the record remains unpublished and the API returns an error. Editing metadata after upload, advanced admin search/pagination, and read/download analytics are not yet implemented.

**Expected result:** the book appears publicly only after an administrator publishes it. The bundled sample records are metadata only and contain no book files.

## 6. Final smoke test

Run these checks after deployment:

1. Open the home page in a private browser window; browse and search without signing in.
2. Open a book detail page and confirm unavailable formats do not show a working reader/download action.
3. For a rights-cleared book, test its PDF or EPUB reader and permitted download while signed out.
4. Register a second ordinary account. Confirm it cannot open `/admin` and cannot access the first account's reading data.
5. Test bookmark/reading-list actions, sign out/in, and verify they remain associated with the same account.
6. As admin, upload a harmless test file, verify a draft is private, publish it, then verify its public read/download behavior matches the selected permissions.
7. Repeat the public catalog and reader checks at a phone viewport and with keyboard-only navigation.
8. Open `/sitemap.xml`, `/robots.txt`, and `/copyright`; confirm the sitemap uses the production domain and the takedown email is correct.

Do not mark authentication, upload, RLS, reader, or admin production journeys verified until they have been exercised against the actual configured Supabase project.

## 7. Troubleshooting

| Symptom | Check |
| --- | --- |
| Pages say Supabase is not configured | Confirm all required environment variables are set in the correct Vercel environment, then redeploy. |
| Auth callback returns to login | Check Supabase **Authentication → URL Configuration** for the exact HTTPS Site URL and callback redirect pattern; verify email delivery and link expiry. |
| `/admin` redirects to account | Confirm the signed-in user has one `profiles.role = 'admin'` row and sign out/in to refresh the session. |
| Upload returns 403 | Confirm all migrations were applied, the user is an admin, `book-files` is private, and Storage policies exist. Never make the bucket public. |
| Upload fails verification | Use a valid PDF/EPUB with matching extension/MIME and signature; keep within 100 MB. For covers use valid JPEG/PNG/WebP within 5 MB. |
| Reader says no file is available | Confirm the record is published, `can_read` is enabled, a `book_files` row exists, and the matching object exists in the private bucket. |
| Download is unavailable | Confirm the specific license permits downloads, `can_download` is enabled, and the book is published. |
| Sitemap points to the wrong host | Correct production `NEXT_PUBLIC_SITE_URL` and redeploy. |
| Free Supabase project is paused | Restore it in Supabase Dashboard; check the current inactivity and recovery rules before relying on a free project for a public service. |

## 8. Backup and recovery

Read [`docs/OPERATIONS.md`](./docs/OPERATIONS.md) before storing real reader data or books. Supabase database backups do not include Storage object bytes; keep a separate encrypted off-site export and test recovery in a disposable project. Free-tier backup and inactivity limits can change; check the linked official documentation before launch.
