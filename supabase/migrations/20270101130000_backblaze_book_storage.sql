alter table public.book_files
  add column storage_provider text not null default 'supabase'
  check (storage_provider in ('supabase', 'backblaze'));
