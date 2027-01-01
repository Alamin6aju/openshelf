import { NextResponse } from "next/server";
import { z } from "zod";
import { slugify, syncBookTags } from "@/lib/admin-books";
import { deleteBackblazeObject, getBackblazeConfig } from "@/lib/backblaze";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { adminBookMetadataSchema } from "@/lib/validation";

const updateSchema = z.union([
  z.object({ published: z.boolean() }).strict(),
  z.object({ archived: z.boolean() }).strict(),
  z.object({ metadata: adminBookMetadataSchema }).strict(),
]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "The book update is invalid." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Provide valid book metadata or choose a valid publication/archive state." }, { status: 400 });
  if ("metadata" in parsed.data) {
    const { metadata } = parsed.data;
    const { data: duplicate, error: duplicateError } = await supabase.from("books")
      .select("id").eq("slug", metadata.slug).neq("id", id).maybeSingle();
    if (duplicateError) return NextResponse.json({ error: "The book URL could not be checked." }, { status: 500 });
    if (duplicate) return NextResponse.json({ error: "That book URL slug is already in use." }, { status: 409 });
    const { data: currentBook, error: bookLookupError } = await supabase.from("books")
      .select("id, book_files(id)").eq("id", id).maybeSingle();
    if (bookLookupError) return NextResponse.json({ error: "The existing book could not be checked." }, { status: 500 });
    if (!currentBook) return NextResponse.json({ error: "The book could not be found." }, { status: 404 });
    if ((metadata.canRead || metadata.canDownload) && !currentBook.book_files?.length) {
      return NextResponse.json({ error: "Add and verify a book file before enabling reading or downloads." }, { status: 400 });
    }

    const { data: category, error: categoryError } = await supabase.from("categories")
      .upsert({ name: metadata.category, slug: slugify(metadata.category) }, { onConflict: "slug" })
      .select("id").single();
    if (categoryError || !category) return NextResponse.json({ error: "The subject could not be saved." }, { status: 400 });
    const { data: author, error: authorError } = await supabase.from("authors")
      .upsert({ name: metadata.author }, { onConflict: "name" })
      .select("id").single();
    if (authorError || !author) return NextResponse.json({ error: "The author could not be saved." }, { status: 400 });

    const { data: updated, error: bookError } = await supabase.from("books").update({
      slug: metadata.slug,
      title: metadata.title,
      description: metadata.description,
      language: metadata.language,
      publication_year: metadata.publicationYear,
      publisher: metadata.publisher,
      isbn: metadata.isbn,
      page_count: metadata.pageCount,
      license_type: metadata.license,
      license_url: metadata.licenseUrl,
      source_url: metadata.sourceUrl,
      rights_holder: metadata.rightsHolder,
      attribution: metadata.attribution,
      rights_confirmed: true,
      can_read: metadata.canRead,
      can_download: metadata.canDownload,
      category_id: category.id,
    }).eq("id", id).select("id").maybeSingle();
    if (bookError) return NextResponse.json({ error: "The book details could not be saved." }, { status: 500 });
    if (!updated) return NextResponse.json({ error: "The book could not be found." }, { status: 404 });

    const { error: authorRelationError } = await supabase.from("book_authors").upsert(
      { book_id: id, author_id: author.id },
      { onConflict: "book_id,author_id", ignoreDuplicates: true },
    );
    if (authorRelationError) return NextResponse.json({ error: "The book author could not be saved." }, { status: 500 });
    const { error: removeAuthorError } = await supabase.from("book_authors")
      .delete().eq("book_id", id).neq("author_id", author.id);
    if (removeAuthorError) return NextResponse.json({ error: "The previous book author could not be removed." }, { status: 500 });

    const { error: tagError } = await syncBookTags(supabase, id, metadata.tags);
    if (tagError) return NextResponse.json({ error: tagError }, { status: 500 });
    return NextResponse.json({ message: "Book details saved." });
  }
  if ("archived" in parsed.data) {
    const { data, error } = await supabase.from("books").update(parsed.data.archived
      ? { is_published: false, published_at: null, archived_at: new Date().toISOString() }
      : { archived_at: null },
    ).eq("id", id).select("id").maybeSingle();
    if (error) return NextResponse.json({ error: "The archive state could not be changed." }, { status: 500 });
    if (!data) return NextResponse.json({ error: "The book could not be found." }, { status: 404 });
    return NextResponse.json({ message: parsed.data.archived ? "Book archived." : "Book restored as a draft." });
  }
  if (parsed.data.published) {
    const { data: book, error } = await supabase.from("books")
      .select("id, rights_confirmed, archived_at, book_files(id)")
      .eq("id", id).maybeSingle();
    if (error || !book) return NextResponse.json({ error: "The book could not be found." }, { status: 404 });
    if (book.archived_at) return NextResponse.json({ error: "Restore this archived book before publishing it." }, { status: 409 });
    if (!book.rights_confirmed || !book.book_files?.length) {
      return NextResponse.json({ error: "Confirm distribution rights and add a file before publishing." }, { status: 400 });
    }
  }
  const { error } = await supabase.from("books").update({
    is_published: parsed.data.published,
    published_at: parsed.data.published ? new Date().toISOString() : null,
  }).eq("id", id);
  if (error) return NextResponse.json({ error: "The publication state could not be changed." }, { status: 400 });
  return NextResponse.json({ message: parsed.data.published ? "Book published." : "Book unpublished." });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });

  const { data: book, error: bookError } = await supabase.from("books")
    .select("id, cover_path, book_files(storage_path, storage_provider)").eq("id", id).maybeSingle();
  if (bookError) return NextResponse.json({ error: "The book could not be loaded for deletion." }, { status: 500 });
  if (!book) return NextResponse.json({ error: "The book could not be found." }, { status: 404 });
  const files = book.book_files ?? [];
  if (files.some((file) => file.storage_provider === "backblaze")) {
    try {
      if (!getBackblazeConfig()) return NextResponse.json({ error: "Backblaze B2 is not configured; protected book files were not deleted." }, { status: 503 });
    } catch {
      return NextResponse.json({ error: "Backblaze B2 configuration is invalid; protected book files were not deleted." }, { status: 503 });
    }
  }

  const { error: unpublishError } = await supabase.from("books")
    .update({ is_published: false, published_at: null }).eq("id", id);
  if (unpublishError) return NextResponse.json({ error: "The book could not be unpublished before deletion." }, { status: 500 });

  const filePaths = files
    .filter((file) => file.storage_provider === "supabase")
    .map((file) => file.storage_path);
  if (filePaths.length) {
    const { error } = await supabase.storage.from("book-files").remove(filePaths);
    if (error) return NextResponse.json({ error: "The book files could not be removed; the record remains unpublished." }, { status: 502 });
  }
  for (const file of files.filter((item) => item.storage_provider === "backblaze")) {
    try {
      if (!await deleteBackblazeObject(file.storage_path)) {
        return NextResponse.json({ error: "A Backblaze B2 book file could not be removed; the record remains unpublished." }, { status: 502 });
      }
    } catch {
      return NextResponse.json({ error: "A Backblaze B2 book file could not be removed; the record remains unpublished." }, { status: 502 });
    }
  }
  if (book.cover_path) {
    const { error } = await supabase.storage.from("book-covers").remove([book.cover_path]);
    if (error) return NextResponse.json({ error: "The cover could not be removed; the record remains unpublished." }, { status: 502 });
  }

  const { error: deleteError } = await supabase.from("books").delete().eq("id", id);
  if (deleteError) return NextResponse.json({ error: "Files were removed, but the book record could not be deleted." }, { status: 500 });
  return NextResponse.json({ message: "Book and its stored files were deleted." });
}
