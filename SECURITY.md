# OpenShelf security notes

## Current controls

- Supabase is accessed with the public/anon key only. The service-role key is not used by this application and is not required.
- Authentication-dependent pages and admin API routes verify the current Supabase user and the database-backed `profiles.role`.
- Row Level Security scopes profiles and reader data to the owning user. Book files are in a private Storage bucket; signed URLs are time-limited.
- Book publishing requires the administrator's explicit rights confirmation and a file whose stored MIME type, size, and signature are checked by the server.
- Uploads are sent directly to Storage with short-lived signed upload tokens to avoid routing large files through a serverless request.
- HTTP responses set `nosniff`, frame, referrer, permissions, and HSTS headers. Sensitive environment files, credential files, backups, and local PDF/EPUB files are excluded by `.gitignore`.
- The additive security migration removes anonymous access to the free-form `site_settings` table and removes RPC access to trigger-only search/profile helpers.

## Boundaries and required production checks

- No Supabase project is linked in this repository workspace. The RLS and Storage migrations have not been applied or exercised against a live database here.
- Check GitHub secret-scanning alerts and CodeQL results on every release; a clean alert list is not proof that secrets or vulnerabilities are absent.
- A Content Security Policy is not configured yet. Before enabling one, test its script, style, worker, frame, and Supabase host allowlists against PDF.js, EPUB.js, authentication, and the production domain; an untested restrictive policy can break reading or weaken protections through ad hoc exceptions.
- Application-level distributed rate limiting is not configured. Configure and monitor Supabase Auth/provider limits and Vercel quotas; add shared-store rate limits if public endpoints or uploads need stronger abuse controls.
- File signature checks detect common type mismatches but are not antivirus or a full EPUB structural/safety scan. Only accept trusted, rights-cleared files, and review operational scanning requirements before accepting uploads at scale.
- No production credentials, private book files, Supabase database, email provider, or Vercel project are available in this workspace. Live account isolation, upload authorization, recovery, and reader-file journeys remain unverified.

## Release checklist

1. Apply every pending SQL migration to a new or reviewed Supabase project and inspect RLS policies in Supabase Studio.
2. Confirm ordinary accounts cannot read or mutate another user's profile, bookmarks, reading list, or progress.
3. Confirm anonymous users cannot read drafts, archive records, private book files, or site settings.
4. Confirm a non-admin cannot call admin routes or write either Storage bucket, even by crafting requests outside the UI.
5. Upload harmless test PDF/EPUB files and invalid/mislabeled files; verify invalid files are rejected and private URLs expire.
6. Configure production Auth redirect URLs and verify sign-up, confirmation, recovery, sign-out, and admin promotion.
7. Review a rights-cleared edition's license, source, attribution, reading permission, and download permission before publishing.
8. Test backup and restore in a separate project before storing production user data or book files.
