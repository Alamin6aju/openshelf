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

**Expected result:** the migration list shows all repository migrations as applied. They create the public schema, RLS policies, indexes, seed metadata, Storage buckets, security hardening, and `book_files.storage_provider`; the provider migration assigns existing records to Supabase Storage.

### Verify Storage and Row Level Security

1. In the Supabase project, open **Storage → Buckets**.
2. Confirm `book-files` exists and is **private**; confirm `book-covers` exists and is **public**. The migrations create both; do not make the book-files bucket public.
3. Open **Authentication → Policies** or the table editor's policies view. Confirm the policies exist for `profiles`, `reading_progress`, `bookmarks`, `reading_list_items`, `books`, `book_files`, and `storage.objects`.
4. Do not manually grant `anon` or `authenticated` unrestricted table access to “fix” an application error.

**Expected result:** published metadata is public, member data is owner-scoped, and files remain protected by policy and short-lived signed URLs.

### Optional: store new PDF/EPUB files in Backblaze B2

OpenShelf uses Supabase Auth/PostgreSQL and keeps cover images in Supabase. If all five B2 server environment variables are configured, new book files upload directly to a private Backblaze B2 bucket using S3-compatible presigned URLs. If they are blank, new book files continue using Supabase Storage. Existing file records keep their recorded provider; this setup does not copy old objects.

1. Open the [Backblaze web console](https://secure.backblaze.com/b2_buckets.htm), sign in, and choose **B2 Cloud Storage → Buckets → Create a Bucket**.
2. Enter a unique lowercase bucket name with no dots (for example, `openshelf-books`), choose **Private**, and create it. Open its details and record the region (for example, `us-west-004`). The S3 endpoint is `https://s3.<region>.backblazeb2.com`.
3. **Revoke the application key visible in the previously shared screenshot**; it must be treated as compromised. In Backblaze, choose **App Keys → Add a New Application Key**. Name the new key `openshelf-production`, restrict it to this one bucket, and grant only `readFiles`, `writeFiles`, and `deleteFiles`. Do not grant account-wide or bucket-list access. Save the returned key ID and application key in a password manager. Backblaze may show the application key only once. Do not reuse or paste the exposed value anywhere.
4. Create a bucket CORS policy for the exact production Vercel origin and `http://localhost:3000`. Install the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), then configure Backblaze's [S3-compatible CORS settings](https://www.backblaze.com/docs/cloud-storage-enable-cors-with-the-s3-compatible-api). If your Backblaze console has bucket-specific S3 CORS controls, use those. Otherwise, create a **temporary account-level application key** with only `readBuckets` and `writeBuckets` for this setup; the runtime bucket-restricted key cannot change bucket CORS, and must not be used for CORS management:

   ```sh
   aws configure --profile openshelf-b2-cors
   ```

   Enter the temporary CORS key ID as the access key, its application key as the secret access key, the bucket region as the default region, and `json` as output format. The CLI saves credentials in your local AWS profile; protect that computer and never put the values in a repository, terminal transcript, or chat.

   Create a local `b2-cors.json` file with this policy, replacing `YOUR_PROJECT.vercel.app` with the exact production host. Add a custom production domain too, if you use one:

   ```json
   {
     "CORSRules": [
       {
         "AllowedOrigins": ["http://localhost:3000", "https://YOUR_PROJECT.vercel.app"],
         "AllowedMethods": ["GET", "HEAD", "PUT"],
         "AllowedHeaders": ["content-type", "range"],
         "ExposeHeaders": ["accept-ranges", "content-length", "content-range", "content-type", "etag"],
         "MaxAgeSeconds": 3600
       }
     ]
   }
   ```

   Apply and verify it, replacing `BUCKET_NAME` and `REGION` with the values above:

   ```sh
   aws s3api put-bucket-cors --bucket BUCKET_NAME --cors-configuration file://b2-cors.json --endpoint-url https://s3.REGION.backblazeb2.com --profile openshelf-b2-cors
   aws s3api get-bucket-cors --bucket BUCKET_NAME --endpoint-url https://s3.REGION.backblazeb2.com --profile openshelf-b2-cors
   ```

   **Expected result:** the verification command returns the configured origins and methods. Do not use `*` for allowed origins or make the bucket public. PDF reading needs `Range` and the exposed content/range headers. Immediately revoke the temporary CORS key in **App Keys** after configuration; do not add it to Vercel or reuse it as the application runtime key.
5. Configure these exact variables in Vercel **Settings → Environment Variables** for **Production** (and locally in ignored `.env.local` if testing locally):

   | Name | Value |
   | --- | --- |
   | `BACKBLAZE_B2_ENDPOINT` | `https://s3.<region>.backblazeb2.com` |
   | `BACKBLAZE_B2_REGION` | Exact bucket region, e.g. `us-west-004` |
   | `BACKBLAZE_B2_BUCKET` | Exact lowercase bucket name |
   | `BACKBLAZE_B2_KEY_ID` | New restricted key ID |
   | `BACKBLAZE_B2_APPLICATION_KEY` | New restricted application key |

   These are server-only secrets; never prefix them with `NEXT_PUBLIC_`. Leave all five blank to keep book-file uploads on Supabase. Save and redeploy after changing them.

**Expected result:** after the provider migration is applied and Vercel redeploys, new PDF/EPUB objects upload to private B2 and use short-lived signed URLs for reading, downloading, verification, and deletion. Covers continue using the Supabase `book-covers` bucket. Existing book-file rows remain readable from Supabase. For production, do not enable the B2 variables until the private bucket, restricted key, and CORS policy are configured.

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
   | `BACKBLAZE_B2_ENDPOINT` | Optional; B2 S3 endpoint, e.g. `https://s3.us-west-004.backblazeb2.com` |
   | `BACKBLAZE_B2_REGION` | Optional; exact B2 bucket region |
   | `BACKBLAZE_B2_BUCKET` | Optional; private B2 bucket name |
   | `BACKBLAZE_B2_KEY_ID` | Optional; bucket-restricted key ID |
   | `BACKBLAZE_B2_APPLICATION_KEY` | Optional; bucket-restricted application key |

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
2. In **Add a book**, enter title, author, subject, slug, year, language, publisher, ISBN and page count when known, license, license URL, source URL, rights holder, attribution, description, and comma-separated tags.
3. Select a PDF or EPUB file up to 100 MB. Optionally select a JPG, PNG, or WebP cover up to 5 MB.
4. Choose **Enable reading online** and/or **Permit downloads** only when that specific edition's license permits the corresponding use.
5. Check the rights confirmation only after verifying the edition, jurisdiction, source, and attribution. Select **Save as draft**.
6. Wait for upload verification and the success message. The browser sends files directly to Supabase Storage through a short-lived signed upload URL; the server verifies file metadata and a signature before recording it.
7. In **Catalog records**, review the new draft and select **Publish** only after the rights review. Publishing requires a confirmed rights record and an uploaded file.
8. Open the public book page and verify the details, format, read/download permissions, cover, and attribution.

**Current admin limits:** book creation, draft upload, metadata editing, tag assignment, publishing, unpublishing, archive/restore, deletion, and basic total/published/draft/archived/member counts are implemented. Metadata edits require administrators to reconfirm rights. Archive first unpublishes a book; restore returns it as a draft. Delete asks for confirmation, unpublishes the record, removes its objects from their recorded storage provider, then deletes the database record. If storage removal fails, the record remains unpublished and the API returns an error. Advanced admin search/pagination and read/download analytics are not yet implemented.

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
| B2 upload fails or the browser reports a CORS error | Confirm all five `BACKBLAZE_B2_*` values match the private bucket/region, the key is restricted to that bucket with read/write/delete, and the B2 S3 CORS rules allow the exact production origin plus `PUT`, `GET`, `HEAD`, `content-type`, and `range`. Redeploy after environment changes. |
| B2 reader cannot load pages or seek | Confirm the bucket remains private, the `book_files.storage_provider` migration is applied, and the CORS rule exposes `Accept-Ranges`, `Content-Range`, `Content-Length`, `Content-Type`, and `ETag`. |
| Upload fails verification | Use a valid PDF/EPUB with matching extension/MIME and signature; keep within 100 MB. For covers use valid JPEG/PNG/WebP within 5 MB. |
| Reader says no file is available | Confirm the record is published, `can_read` is enabled, a `book_files` row exists, and the matching object exists in the private bucket. |
| Download is unavailable | Confirm the specific license permits downloads, `can_download` is enabled, and the book is published. |
| Sitemap points to the wrong host | Correct production `NEXT_PUBLIC_SITE_URL` and redeploy. |
| Free Supabase project is paused | Restore it in Supabase Dashboard; check the current inactivity and recovery rules before relying on a free project for a public service. |

## 8. Backup and recovery

Read [`docs/OPERATIONS.md`](./docs/OPERATIONS.md) before storing real reader data or books. Supabase database backups do not include Storage object bytes; keep a separate encrypted off-site export and test recovery in a disposable project. Free-tier backup and inactivity limits can change; check the linked official documentation before launch.
