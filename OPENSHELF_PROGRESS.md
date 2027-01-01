# OpenShelf progress tracker

Last updated: 2027-01-01
Repository: `Alamin6aju/openshelf`
Verified base: `origin/main` at `868339cd97e053659bed26dc2ceabf1a843bf938` (merged PR #1)
Working branch: `openshelf-launch-readiness`

Statuses below describe verified behavior, not the presence of UI alone.

| Status | Requirement and implementation | Evidence / files | Remaining work or user action |
| --- | --- | --- | --- |
| COMPLETED | Repository audit and synchronization. Confirmed PR #1 is merged, worktree was clean, and started this work from latest `origin/main`. | Git status, `gh pr view 1`, branch `openshelf-launch-readiness`. | None. |
| IN PROGRESS | Core Next.js library experience. Responsive home, explore/search/filter/pagination, detail pages, SEO routes, custom visual assets, and local demo metadata are present. | `src/app/`, `src/components/`, `src/lib/books.ts`, existing Playwright catalog tests. | Search currently falls back to bundled sample metadata without Supabase. Add popularity recommendations, full Bengali translations, and verify real Supabase catalog queries. |
| IN PROGRESS | PDF.js/EPUB.js reader. Page/chapter controls, themes/format controls, device progress, and account progress endpoints are implemented. | `src/components/reader-pdf.tsx`, `src/components/reader-epub.tsx`, `src/app/read/[slug]/page.tsx`. | No real book files or Supabase project are available; exercise full reading, bookmark-position, and progress-restore journeys against permitted test files. |
| IN PROGRESS | Authentication and member data. Email/password actions, confirmation/recovery callback, user-scoped tables, reading list, bookmarks, and recent progress are implemented. | `src/app/auth/`, `src/app/account/page.tsx`, `supabase/migrations/`. | Live account isolation, email delivery, and account journeys require the owner-created Supabase project and SMTP configuration. |
| IN PROGRESS | Admin and file management. Server role checks, RLS, draft upload, direct signed Storage upload, file size/MIME/signature verification, publish/unpublish, archive/restore, guarded deletion, and total/published/draft/archived/member counts are implemented. | `src/app/api/admin/`, `src/components/admin-book-form.tsx`, `src/components/admin-book-list.tsx`, `src/app/admin/page.tsx`. | Metadata editing, admin search/pagination, popularity/download analytics, and real Storage workflow tests remain incomplete. |
| IN PROGRESS | Security hardening. Added an additive migration that removes public reads of free-form settings and revokes RPC grants from internal trigger helpers; added baseline HTTP security headers and signed-upload retry support. | `supabase/migrations/20270101120000_security_hardening.sql`, `next.config.ts`, admin upload routes, `SECURITY.md`. | Migrations are not applied to a live database here. CSP, shared-store rate limiting, deeper file scanning, and runtime RLS/Storage tests remain. |
| IN PROGRESS | Automated checks and CI. Current local lint, typecheck, unit tests, isolated Playwright E2E, production build, dependency audit, whitespace check, and workflow YAML parsing passed; GitHub Actions CI and CodeQL workflows are added. | `.github/workflows/ci.yml`, `.github/workflows/codeql.yml`, `e2e/`, `src/lib/validation.test.ts`. | Obtain workflow approval, then review the GitHub CI/CodeQL results on its pull request. |
| BLOCKED — USER ACTION REQUIRED | GitHub CI and CodeQL are configured and the launch-readiness PR is open, but both workflow runs ended as `action_required` before jobs started. | [PR #2](https://github.com/Alamin6aju/openshelf/pull/2), [CI run](https://github.com/Alamin6aju/openshelf/actions/runs/53141178331), [CodeQL run](https://github.com/Alamin6aju/openshelf/actions/runs/53141178341). | Open the workflow run pages and approve the workflows if GitHub presents the approval action. Merge only after all checks run and pass. |
| COMPLETED | Manual setup, security, and operations documentation. Added the step-by-step Supabase/Vercel/admin guide, security boundaries, backup/recovery notes, and current limitation disclosure. | `OPENSHELF_LAUNCH_GUIDE.md`, `SECURITY.md`, `docs/OPERATIONS.md`, `README.md`. | Recheck exact dashboard labels and quotas when the owner creates external projects; external dashboards can change. |
| BLOCKED — USER ACTION REQUIRED | Supabase production setup and live verification. No project URL/key, database, SMTP provider, or admin account is configured in this workspace. | `.env.example` has empty placeholders; no Supabase CLI/psql or configured project was available. | Create a Supabase project, apply migrations, configure Auth/email/Storage, set Vercel environment variables privately, create and promote the first verified admin, and provide no credentials in chat. |
| BLOCKED — USER ACTION REQUIRED | Vercel production deployment and public URL verification. No Vercel CLI authentication, project link, or auth file is available. | No Vercel project configuration or credentials found. GitHub repo is public and `main` is the default branch. | Sign in to Vercel and import `Alamin6aju/openshelf` after launch changes are merged; configure production variables and verify the `vercel.app` domain. |
| BLOCKED — USER ACTION REQUIRED | Full backup/restore acceptance. No project exists to perform a restore drill. | `docs/OPERATIONS.md` explains manual SQL and separate Storage-object backup boundaries. | Choose an acceptable free/paid backup posture without enabling billing here; run a restore drill in a disposable project before relying on production data. |

## Latest validation record

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: passed (8 tests).
- `npm run test:e2e`: passed (4 tests) from an isolated temporary copy on port 3100; the existing development server on port 3000 was left untouched.
- `npm run build`: passed from the isolated temporary copy.
- `npm audit --audit-level=high`: passed (0 vulnerabilities).
- `git diff --check` and Ruby YAML parsing for both GitHub workflows: passed.
- Changed/untracked-file token-pattern scan: no candidate secrets; no local `.env`, private-key, PDF, or EPUB files found. GitHub secret scanning has 0 open alerts. Code scanning has no existing analysis yet (GitHub returned 404 “no analysis found”).
- Focused security review: no vulnerabilities reported in the reviewed changes. A separate diff review found and the implementation fixed two correctness issues: draft upload retries preserve an existing cover unless a replacement has been verified, and the admin list refreshes after partial deletion failures.
- The repository's standalone CodeQL API has no analysis yet; GitHub Actions CodeQL is configured to run for the pull request.

Local checks do not substitute for GitHub Actions, live database policy tests, or production deployment verification.
