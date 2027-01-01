drop policy if exists "settings public read" on public.site_settings;

alter table public.books add column archived_at timestamptz;
alter table public.books
  add constraint archived_books_are_unpublished check (archived_at is null or not is_published);

revoke all on function public.refresh_book_search(uuid) from public, anon, authenticated;
revoke all on function public.refresh_book_search_from_books() from public, anon, authenticated;
revoke all on function public.refresh_book_search_from_authors() from public, anon, authenticated;
revoke all on function public.protect_profile_role() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
