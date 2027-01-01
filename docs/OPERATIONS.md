# OpenShelf deployment operations

This document covers production changes, backups, recovery, and service limits. Keep database connection strings, SMTP credentials, and storage credentials in a password manager; never paste them into chat or commit them.

## Release flow

1. Merge reviewed application changes into `main`.
2. GitHub Actions runs lint, TypeScript, unit tests, browser tests, a production build, and `npm audit`. CodeQL runs separately.
3. Vercel's GitHub integration deploys a preview for pull requests and production from the configured production branch (`main`).
4. Apply database migrations deliberately. The application build does not run database writes. The storage-provider migration marks existing book files as Supabase objects; it does not copy bytes to B2.
5. Check the Vercel deployment logs and smoke-test the deployed site before announcing a release.

## Backups and recovery

The database and object stores are separate recovery concerns. Supabase documents that database backups do **not** include file bytes stored through the Storage API. A database dump is not a complete project backup: it does not by itself preserve Auth users, Supabase Storage bytes, B2 object bytes, Vault secrets, or every platform-managed schema/history item.

### Manual SQL snapshots

For a linked project, use the current Supabase CLI and a database connection string kept only in your local shell. The following documented dumps capture custom roles, schema, and table data as separate files:

```sh
mkdir -p "$HOME/openshelf-backups"
read -rsp "Supabase database URL: " SUPABASE_DB_URL
printf '\n'
export SUPABASE_DB_URL
npx supabase db dump --remote="$SUPABASE_DB_URL" -f "$HOME/openshelf-backups/roles.sql" --role-only
npx supabase db dump --remote="$SUPABASE_DB_URL" -f "$HOME/openshelf-backups/schema.sql"
npx supabase db dump --remote="$SUPABASE_DB_URL" -f "$HOME/openshelf-backups/data.sql" --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
unset SUPABASE_DB_URL
```

Use the database URL from the Supabase dashboard's **Connect** dialog or database connection settings. If the direct endpoint is unreachable from an IPv4-only network, use the dashboard's supported session-pooler connection details. Keep these SQL files encrypted and outside the repository; `/backups/` is ignored as an additional safeguard.

These dumps are a supplementary snapshot, not a complete restore guarantee for Auth users or Storage files. Before relying on them, test the exact dump/restore process in a disposable project, confirm the restored user identities and foreign keys, and separately export the permitted objects from **Storage → Buckets → `book-files` / `book-covers`** and any configured Backblaze B2 book bucket. Keep object exports encrypted and off-site. Never restore over the live database as a test.

### Restore policy

- For a Supabase-managed backup or point-in-time restore, use the Supabase dashboard's **Database → Backups** controls and read the confirmation carefully. Restoring a point replaces the project's current database state and can discard later writes.
- For a free-plan logical snapshot, restore only into a new disposable/recovery project first. Apply the checked-in migrations there, restore data using the current Supabase/`psql` instructions, then verify Auth identities, RLS, Storage object paths, and signed read/download behavior before any cutover.
- Do not use `supabase db reset`, `db push --include-all`, a destructive migration, or an in-place restore as a substitute for a tested recovery plan.
- Maintain separate, encrypted copies of book and cover object bytes. Database backups contain object metadata, not the files themselves.
- If Backblaze B2 is configured, maintain an encrypted off-site export of the private bucket and retain a safe process to recreate its bucket policy, CORS rules, and restricted application key. Never include the key in a backup file stored alongside the object export.
- Record the backup date, target project reference (not its credentials), dump version, object export location, and result of the last restore drill.

Supabase recommends regular off-site exports for free-plan projects and documents automatic pausing for inactive free projects. Managed backup retention and point-in-time recovery vary by plan. Review current [Supabase backup](https://supabase.com/docs/guides/platform/backups), [CLI backup/restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore), and [free-project pausing](https://supabase.com/docs/guides/platform/free-project-pausing) documentation before launch.

## Cost and capacity guardrails

- Vercel Hobby is currently a free tier with monthly quotas; requests beyond quota can become unavailable until reset. Check the current [Hobby plan limits](https://vercel.com/docs/plans/hobby) and eligibility before launch.
- Supabase free projects can pause after low activity. Storage, database, egress, email delivery, and backups have separate limits and availability. Check current Supabase pricing and usage before uploading a large collection.
- This application caps individual book files at 100 MB and covers at 5 MB. This does not cap total storage or egress.
- Do not upgrade a plan or enable a paid add-on without the account owner's explicit billing decision.
