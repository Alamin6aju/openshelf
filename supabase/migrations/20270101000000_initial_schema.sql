create extension if not exists pgcrypto;

create type public.user_role as enum ('member', 'admin');
create type public.book_format as enum ('PDF', 'EPUB', 'TXT');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role public.user_role not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.authors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  biography text,
  created_at timestamptz not null default now(),
  unique (name)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  publisher text,
  publication_year integer,
  language text not null default 'English',
  isbn text,
  page_count integer check (page_count is null or page_count > 0),
  category_id uuid references public.categories(id) on delete set null,
  license_type text not null,
  license_url text,
  source_url text,
  attribution text not null,
  rights_holder text,
  rights_confirmed boolean not null default false,
  can_read boolean not null default false,
  can_download boolean not null default false,
  cover_style text not null default 'sage'
    check (cover_style in ('sage', 'ochre', 'blue', 'rose', 'plum', 'rust')),
  cover_path text,
  is_featured boolean not null default false,
  search_vector tsvector not null default ''::tsvector,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_books_require_rights
    check (not is_published or rights_confirmed)
);

create table public.book_authors (
  book_id uuid not null references public.books(id) on delete cascade,
  author_id uuid not null references public.authors(id) on delete cascade,
  display_order smallint not null default 0,
  primary key (book_id, author_id)
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique
);

create table public.book_tags (
  book_id uuid not null references public.books(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (book_id, tag_id)
);

create table public.book_files (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  format public.book_format not null,
  storage_path text not null unique,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 104857600),
  created_at timestamptz not null default now(),
  unique (book_id, format)
);

create table public.reading_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  position jsonb not null default '{}'::jsonb,
  percent_complete numeric(5,2) not null default 0
    check (percent_complete >= 0 and percent_complete <= 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  position jsonb not null default '{}'::jsonb,
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  unique (user_id, book_id)
);

create table public.reading_list_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table public.library_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  book_id uuid references public.books(id) on delete set null,
  action text not null check (action in ('read', 'download')),
  created_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index books_publication_year_idx on public.books (publication_year desc);
create index books_category_idx on public.books (category_id);
create index books_published_created_idx on public.books (published_at desc) where is_published;
create index books_search_idx on public.books using gin (search_vector);
create index book_authors_author_idx on public.book_authors (author_id);
create index book_tags_tag_idx on public.book_tags (tag_id);
create index book_files_book_idx on public.book_files (book_id);
create index reading_progress_updated_idx on public.reading_progress (user_id, updated_at desc);
create index bookmarks_user_created_idx on public.bookmarks (user_id, created_at desc);
create index library_activity_action_created_idx on public.library_activity (action, created_at desc);

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

create function public.refresh_book_search(target_book_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.books b
  set search_vector = to_tsvector(
    'simple',
    coalesce(b.title, '') || ' ' || coalesce(b.description, '') || ' ' ||
    coalesce(b.language, '') || ' ' || coalesce((
      select string_agg(a.name, ' ')
      from public.book_authors ba
      join public.authors a on a.id = ba.author_id
      where ba.book_id = b.id
    ), '')
  )
  where b.id = target_book_id;
end;
$$;

create function public.refresh_book_search_from_books()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.refresh_book_search(new.id);
  elsif old.title is distinct from new.title
     or old.description is distinct from new.description
     or old.language is distinct from new.language then
    perform public.refresh_book_search(new.id);
  end if;
  return new;
end;
$$;

create function public.refresh_book_search_from_authors()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_book_search(old.book_id);
    return old;
  end if;
  perform public.refresh_book_search(new.book_id);
  return new;
end;
$$;

create function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and (select auth.uid()) is not null
     and not public.is_admin() then
    raise exception 'Only an administrator can change a profile role';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
create trigger protect_profile_role
  before update on public.profiles
  for each row execute procedure public.protect_profile_role();
create trigger book_search_refresh
  after insert or update on public.books
  for each row execute procedure public.refresh_book_search_from_books();
create trigger book_authors_search_refresh
  after insert or update or delete on public.book_authors
  for each row execute procedure public.refresh_book_search_from_authors();

alter table public.profiles enable row level security;
alter table public.authors enable row level security;
alter table public.categories enable row level security;
alter table public.books enable row level security;
alter table public.book_authors enable row level security;
alter table public.tags enable row level security;
alter table public.book_tags enable row level security;
alter table public.book_files enable row level security;
alter table public.reading_progress enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reading_list_items enable row level security;
alter table public.library_activity enable row level security;
alter table public.site_settings enable row level security;

create policy "profiles read own or admins" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profiles update own" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "authors public read" on public.authors
  for select to anon, authenticated using (
    exists (select 1 from public.book_authors ba join public.books b on b.id = ba.book_id
      where ba.author_id = authors.id and b.is_published)
    or (select public.is_admin())
  );
create policy "authors admin manage" on public.authors
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "categories public read" on public.categories
  for select to anon, authenticated using (
    exists (select 1 from public.books b where b.category_id = categories.id and b.is_published)
    or (select public.is_admin())
  );
create policy "categories admin manage" on public.categories
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "published books public read" on public.books
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "books admin manage" on public.books
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "published book authors read" on public.book_authors
  for select to anon, authenticated using (
    exists (select 1 from public.books b where b.id = book_id and b.is_published)
    or (select public.is_admin())
  );
create policy "book authors admin manage" on public.book_authors
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "published tags public read" on public.tags
  for select to anon, authenticated using (
    exists (select 1 from public.book_tags bt join public.books b on b.id = bt.book_id
      where bt.tag_id = tags.id and b.is_published)
    or (select public.is_admin())
  );
create policy "tags admin manage" on public.tags
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "published book tags read" on public.book_tags
  for select to anon, authenticated using (
    exists (select 1 from public.books b where b.id = book_id and b.is_published)
    or (select public.is_admin())
  );
create policy "book tags admin manage" on public.book_tags
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "readable file metadata public read" on public.book_files
  for select to anon, authenticated using (
    exists (select 1 from public.books b
      where b.id = book_id and b.is_published and (b.can_read or b.can_download))
    or (select public.is_admin())
  );
create policy "book files admin manage" on public.book_files
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "progress owner access" on public.reading_progress
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "bookmarks owner access" on public.bookmarks
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "reading list owner access" on public.reading_list_items
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "activity admin read" on public.library_activity
  for select to authenticated using ((select public.is_admin()));
create policy "activity admin manage" on public.library_activity
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "settings public read" on public.site_settings
  for select to anon, authenticated using (true);
create policy "settings admin manage" on public.site_settings
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('book-covers', 'book-covers', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('book-files', 'book-files', false, 104857600, array['application/pdf','application/epub+zip','application/octet-stream'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "public covers read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'book-covers');
create policy "admin cover upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'book-covers' and (select public.is_admin()));
create policy "admin cover update" on storage.objects
  for update to authenticated using (bucket_id = 'book-covers' and (select public.is_admin()))
  with check (bucket_id = 'book-covers' and (select public.is_admin()));
create policy "admin cover delete" on storage.objects
  for delete to authenticated using (bucket_id = 'book-covers' and (select public.is_admin()));
create policy "permitted book files read" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'book-files' and exists (
      select 1 from public.book_files f
      join public.books b on b.id = f.book_id
      where f.storage_path = storage.objects.name and b.is_published and (b.can_read or b.can_download)
    )
  );
create policy "admin book file upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'book-files' and (select public.is_admin()));
create policy "admin book file read" on storage.objects
  for select to authenticated using (bucket_id = 'book-files' and (select public.is_admin()));
create policy "admin book file update" on storage.objects
  for update to authenticated using (bucket_id = 'book-files' and (select public.is_admin()))
  with check (bucket_id = 'book-files' and (select public.is_admin()));
create policy "admin book file delete" on storage.objects
  for delete to authenticated using (bucket_id = 'book-files' and (select public.is_admin()));

insert into public.categories (name, slug, description) values
  ('Fiction', 'fiction', 'Novels and imaginative writing'),
  ('Science fiction', 'science-fiction', 'Speculative and science fiction'),
  ('Short stories', 'short-stories', 'Short fiction and collections'),
  ('History & philosophy', 'history-philosophy', 'Historical works and ideas'),
  ('Children''s literature', 'childrens-literature', 'Stories for young readers')
on conflict (slug) do nothing;

insert into public.authors (name) values
  ('Jane Austen'), ('H. G. Wells'), ('Charlotte Perkins Gilman'),
  ('Kate Chopin'), ('Sun Tzu'), ('Frances Hodgson Burnett')
on conflict (name) do nothing;

insert into public.books (
  id, slug, title, description, publisher, publication_year, language, page_count,
  category_id, license_type, attribution, rights_confirmed, can_read, can_download,
  cover_style, is_published, published_at
)
select seed.id::uuid, seed.slug, seed.title, seed.description, seed.publisher,
       seed.publication_year, 'English', seed.page_count, c.id, 'Public domain',
       seed.attribution, true, false, false, seed.cover_style, true, now()
from (values
  ('a2f50683-5ca7-4c0d-944e-785e13be301a', 'pride-and-prejudice', 'Pride and Prejudice',
   'A sharp, affectionate comedy of manners about first impressions, family, and the difficult work of seeing one another clearly.',
   'T. Egerton', 1813, 432, 'Fiction', 'Jane Austen, first published 1813.', 'sage'),
  ('93486f3b-fd0d-4567-8bc3-716350213572', 'the-time-machine', 'The Time Machine',
   'A Victorian scientist travels into a distant future and discovers a world transformed by time and social division.',
   'William Heinemann', 1895, 118, 'Science fiction', 'H. G. Wells, first published 1895.', 'blue'),
  ('53ea8df4-cff2-4283-89bd-42ed92a86243', 'the-yellow-wallpaper', 'The Yellow Wallpaper',
   'A landmark short story told through the private journal of a woman confined to a room for a prescribed rest cure.',
   'The New England Magazine', 1892, 64, 'Short stories', 'Charlotte Perkins Gilman, first published 1892.', 'ochre'),
  ('ce7885f5-4747-4c64-bb17-52e2aee3d123', 'the-awakening', 'The Awakening',
   'A quietly radical novel about a woman questioning the roles, expectations, and boundaries of her life.',
   'Herbert S. Stone & Company', 1899, 303, 'Fiction', 'Kate Chopin, first published 1899.', 'rose'),
  ('19407bd5-c384-422f-83d2-dd10d9ed15b6', 'the-art-of-war', 'The Art of War',
   'An influential treatise on strategy and conflict, presented here as a classic historical work.',
   'Traditional text', -500, 112, 'History & philosophy', 'Traditional Chinese military treatise, attributed to Sun Tzu.', 'plum'),
  ('86403f1e-c622-4c08-938b-12b44f5e66e5', 'the-secret-garden', 'The Secret Garden',
   'A lonely child finds an abandoned garden and, with it, friendship, purpose, and a place to grow.',
   'Frederick A. Stokes', 1911, 331, 'Children''s literature', 'Frances Hodgson Burnett, first published 1911.', 'rust')
) as seed(id, slug, title, description, publisher, publication_year, page_count, category_name, attribution, cover_style)
join public.categories c on c.name = seed.category_name
on conflict (id) do nothing;

insert into public.book_authors (book_id, author_id)
select b.id, a.id
from (values
  ('a2f50683-5ca7-4c0d-944e-785e13be301a', 'Jane Austen'),
  ('93486f3b-fd0d-4567-8bc3-716350213572', 'H. G. Wells'),
  ('53ea8df4-cff2-4283-89bd-42ed92a86243', 'Charlotte Perkins Gilman'),
  ('ce7885f5-4747-4c64-bb17-52e2aee3d123', 'Kate Chopin'),
  ('19407bd5-c384-422f-83d2-dd10d9ed15b6', 'Sun Tzu'),
  ('86403f1e-c622-4c08-938b-12b44f5e66e5', 'Frances Hodgson Burnett')
) as relation(book_id, author_name)
join public.books b on b.id = relation.book_id::uuid
join public.authors a on a.name = relation.author_name
on conflict do nothing;

update public.books
set is_featured = true
where slug in ('pride-and-prejudice', 'the-time-machine', 'the-awakening');
