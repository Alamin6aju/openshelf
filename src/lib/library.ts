import type { Book } from "./books";
import { books as bundledBooks, categories as bundledCategories, searchBooks } from "./books";
import { createSupabaseServerClient } from "./supabase/server";

type JoinedName = { name: string } | { name: string }[] | null;
export type BookRecord = {
  id: string;
  slug: string;
  title: string;
  description: string;
  publisher: string | null;
  publication_year: number | null;
  page_count: number | null;
  isbn: string | null;
  license_url?: string | null;
  source_url?: string | null;
  rights_holder?: string | null;
  language: string;
  license_type: string;
  attribution: string;
  can_read: boolean;
  can_download: boolean;
  cover_style: Book["cover"];
  cover_path: string | null;
  archived_at?: string | null;
  authors: { author: JoinedName }[] | null;
  book_tags?: { tag: JoinedName }[] | null;
  categories: JoinedName;
  book_files: { format: Book["format"][number] }[];
  is_featured?: boolean;
  published_at?: string | null;
  is_published?: boolean;
};

export type LibrarySearchOptions = {
  query?: string;
  category?: string;
  language?: string;
  format?: string;
  yearFrom?: number;
  yearTo?: number;
  sort?: "newest" | "oldest" | "title" | "featured";
  page?: number;
  pageSize?: number;
};

export type LibraryPage = { books: Book[]; total: number };

const BOOK_FIELDS =
  "id, slug, title, description, publisher, publication_year, page_count, isbn, language, license_type, license_url, source_url, rights_holder, attribution, can_read, can_download, cover_style, cover_path, is_featured, published_at, authors:book_authors(author:authors(name)), book_tags:book_tags(tag:tags(name))";

function firstName(value: JoinedName) {
  return Array.isArray(value) ? value[0]?.name : value?.name;
}

export function mapBook(record: BookRecord): Book {
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    author: firstName(record.authors?.[0]?.author ?? null) ?? "Unknown author",
    category: firstName(record.categories) ?? "Uncategorised",
    year: record.publication_year ?? 0,
    language: record.language,
    description: record.description,
    publisher: record.publisher ?? "Not specified",
    pages: record.page_count,
    isbn: record.isbn,
    tags: (record.book_tags ?? [])
      .map((relation) => firstName(relation.tag))
      .filter((tag): tag is string => Boolean(tag)),
    format: record.book_files?.map((file) => file.format) ?? [],
    license: record.license_type,
    licenseUrl: record.license_url,
    sourceUrl: record.source_url,
    rightsHolder: record.rights_holder,
    attribution: record.attribution,
    canRead: record.can_read,
    canDownload: record.can_download,
    cover: record.cover_style,
    coverImage: record.cover_path && process.env.NEXT_PUBLIC_SUPABASE_URL
      ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/book-covers/${record.cover_path}`
      : null,
    featured: record.is_featured,
  };
}

function sortLocal(items: Book[], sort: LibrarySearchOptions["sort"]) {
  return items.sort((a, b) => {
    if (sort === "oldest") return a.year - b.year;
    if (sort === "title") return a.title.localeCompare(b.title);
    if (sort === "featured") return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    return b.year - a.year;
  });
}

export async function searchLibraryBooks(options: LibrarySearchOptions = {}): Promise<LibraryPage> {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.max(1, Math.min(1000, options.pageSize ?? 9));
  const queryText = options.query?.trim() ?? "";
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    let found = searchBooks(bundledBooks, queryText, options.category || "All subjects");
    if (options.language) found = found.filter((book) => book.language === options.language);
    if (options.format) found = found.filter((book) => book.format.includes(options.format as Book["format"][number]));
    if (options.yearFrom !== undefined) found = found.filter((book) => book.year >= options.yearFrom!);
    if (options.yearTo !== undefined) found = found.filter((book) => book.year <= options.yearTo!);
    const sorted = sortLocal(found, options.sort);
    return {
      books: sorted.slice((page - 1) * pageSize, page * pageSize),
      total: sorted.length,
    };
  }

  const categoriesSelection = options.category ? "categories!inner(name)" : "categories(name)";
  const filesSelection = options.format ? "book_files!inner(format)" : "book_files(format)";
  let request = supabase.from("books")
    .select(`${BOOK_FIELDS}, ${categoriesSelection}, ${filesSelection}`, { count: "exact" })
    .eq("is_published", true);

  if (queryText) request = request.textSearch("search_vector", queryText, { type: "websearch", config: "simple" });
  if (options.category) request = request.eq("categories.name", options.category);
  if (options.language) request = request.eq("language", options.language);
  if (options.format) request = request.eq("book_files.format", options.format);
  if (options.yearFrom !== undefined) request = request.gte("publication_year", options.yearFrom);
  if (options.yearTo !== undefined) request = request.lte("publication_year", options.yearTo);

  const sortedRequest = options.sort === "oldest"
    ? request.order("publication_year", { ascending: true, nullsFirst: false })
    : options.sort === "title"
      ? request.order("title", { ascending: true })
      : options.sort === "featured"
        ? request.order("is_featured", { ascending: false }).order("published_at", { ascending: false })
        : request.order("published_at", { ascending: false });
  const { data, count, error } = await sortedRequest.range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw new Error(`Unable to search the published catalog: ${error.message}`);
  return { books: ((data ?? []) as unknown as BookRecord[]).map(mapBook), total: count ?? 0 };
}

export async function getLibraryBooks(): Promise<Book[]> {
  const all: Book[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await searchLibraryBooks({ page, pageSize: 1000, sort: "newest" });
    all.push(...result.books);
    total = result.total;
    page += 1;
  } while (all.length < total && page < 51);
  return all;
}

export async function getHomeLibraryBooks() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    const sorted = [...bundledBooks].sort((a, b) => b.year - a.year);
    return { featured: bundledBooks.filter((book) => book.featured), recent: sorted.slice(0, 3) };
  }

  const selection = `${BOOK_FIELDS}, categories(name), book_files(format)`;
  const [{ data: featuredData, error: featuredError }, { data: recentData, error: recentError }] = await Promise.all([
    supabase.from("books").select(selection).eq("is_published", true).eq("is_featured", true).order("published_at", { ascending: false }).limit(6),
    supabase.from("books").select(selection).eq("is_published", true).order("published_at", { ascending: false }).limit(3),
  ]);
  if (featuredError || recentError) throw new Error(`Unable to load homepage shelves: ${featuredError?.message ?? recentError?.message}`);
  return {
    featured: ((featuredData ?? []) as unknown as BookRecord[]).map(mapBook),
    recent: ((recentData ?? []) as unknown as BookRecord[]).map(mapBook),
  };
}

export async function getLibraryBook(slug: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return bundledBooks.find((book) => book.slug === slug);
  const { data, error } = await supabase.from("books")
    .select(`${BOOK_FIELDS}, categories(name), book_files(format)`)
    .eq("slug", slug).eq("is_published", true).maybeSingle();
  if (error) throw new Error(`Unable to load the requested book: ${error.message}`);
  return data ? mapBook(data as unknown as BookRecord) : undefined;
}

export async function getRelatedLibraryBooks(book: Book, limit = 3) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return bundledBooks.filter((item) => item.id !== book.id && item.category === book.category).slice(0, limit);
  const { data: source, error: sourceError } = await supabase.from("books")
    .select("category_id").eq("id", book.id).eq("is_published", true).maybeSingle();
  if (sourceError) throw new Error(`Unable to find related books: ${sourceError.message}`);
  if (!source?.category_id) return [];
  const { data, error } = await supabase.from("books")
    .select(`${BOOK_FIELDS}, categories(name), book_files(format)`)
    .eq("is_published", true).eq("category_id", source.category_id).neq("id", book.id)
    .order("published_at", { ascending: false }).limit(limit);
  if (error) throw new Error(`Unable to load related books: ${error.message}`);
  return ((data ?? []) as unknown as BookRecord[]).map(mapBook);
}

export async function getLibraryCategories() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return bundledCategories;
  const { data, error } = await supabase.from("categories").select("name").order("name");
  if (error) throw new Error(`Unable to load catalog subjects: ${error.message}`);
  return (data ?? []).map((item) => item.name);
}
