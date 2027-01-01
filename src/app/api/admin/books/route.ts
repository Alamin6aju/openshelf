import { NextResponse } from "next/server";
import { z } from "zod";
import { slugify, syncBookTags } from "@/lib/admin-books";
import { createPresignedObjectUrl, getBackblazeConfig } from "@/lib/backblaze";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  adminBookMetadataSchema,
  MAX_BOOK_FILE_BYTES,
  MAX_COVER_FILE_BYTES,
  uploadDescriptorSchema,
  validateBookFile,
  validateCoverFile,
} from "@/lib/validation";

export const runtime = "nodejs";

const requestSchema = z.object({
  metadata: adminBookMetadataSchema,
  bookFile: uploadDescriptorSchema,
  coverFile: uploadDescriptorSchema.nullable(),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Book details could not be read." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Review the book details and selected files." }, { status: 400 });
  if (!validateBookFile(parsed.data.bookFile) || parsed.data.bookFile.size > MAX_BOOK_FILE_BYTES) {
    return NextResponse.json({ error: "Choose a PDF, EPUB, or TXT file no larger than 100 MB." }, { status: 400 });
  }
  if (parsed.data.coverFile && (!validateCoverFile(parsed.data.coverFile) || parsed.data.coverFile.size > MAX_COVER_FILE_BYTES)) {
    return NextResponse.json({ error: "Choose a JPG, PNG, or WebP cover no larger than 5 MB." }, { status: 400 });
  }
  let backblazeConfig: ReturnType<typeof getBackblazeConfig>;
  try {
    backblazeConfig = getBackblazeConfig();
  } catch {
    return NextResponse.json({ error: "Backblaze B2 configuration is incomplete or invalid." }, { status: 503 });
  }

  const { metadata, bookFile, coverFile } = parsed.data;
  const lowerName = bookFile.name.toLocaleLowerCase();
  const isPdf = lowerName.endsWith(".pdf");
  const isTxt = lowerName.endsWith(".txt");
  const extension = isPdf ? "pdf" : isTxt ? "txt" : "epub";
  const contentType = isPdf ? "application/pdf" : isTxt ? "text/plain" : "application/epub+zip";
  const { data: existing, error: existingError } = await supabase.from("books")
    .select("id, is_published, cover_path, archived_at").eq("slug", metadata.slug).maybeSingle();
  if (existingError) return NextResponse.json({ error: "The existing book record could not be checked." }, { status: 500 });
  if (existing?.is_published) return NextResponse.json({ error: "That book URL slug is already in use." }, { status: 409 });
  if (existing?.archived_at) return NextResponse.json({ error: "Restore this archived book before replacing its draft files." }, { status: 409 });

  const { data: category, error: categoryError } = await supabase
    .from("categories")
    .upsert({ name: metadata.category, slug: slugify(metadata.category) }, { onConflict: "slug" })
    .select("id").single();
  if (categoryError || !category) return NextResponse.json({ error: "The subject could not be saved." }, { status: 400 });
  const { data: author, error: authorError } = await supabase
    .from("authors")
    .upsert({ name: metadata.author }, { onConflict: "name" })
    .select("id").single();
  if (authorError || !author) return NextResponse.json({ error: "The author could not be saved." }, { status: 400 });

  const bookId = existing?.id ?? crypto.randomUUID();
  const filePath = `books/${bookId}/files/${crypto.randomUUID()}.${extension}`;
  const coverExtension = coverFile?.name.split(".").pop()?.toLocaleLowerCase();
  const uploadedCoverPath = coverFile && coverExtension
    ? `books/${bookId}/covers/${crypto.randomUUID()}.${coverExtension}`
    : null;
  let bookUpload:
    | { provider: "backblaze"; uploadUrl: string }
    | { provider: "supabase"; path: string; token: string };
  if (backblazeConfig) {
    try {
      bookUpload = {
        provider: "backblaze",
        uploadUrl: await createPresignedObjectUrl(backblazeConfig, filePath, "PUT", 600, { contentType }),
      };
    } catch {
      return NextResponse.json({ error: "A protected Backblaze B2 upload could not be prepared." }, { status: 503 });
    }
  } else {
    const { data, error } = await supabase.storage.from("book-files").createSignedUploadUrl(filePath, { upsert: true });
    if (error || !data) return NextResponse.json({ error: "A protected upload could not be prepared. Check the book-files bucket and Storage policies." }, { status: 400 });
    bookUpload = { provider: "supabase", path: data.path, token: data.token };
  }

  let coverUpload: { path: string; token: string } | null = null;
  if (uploadedCoverPath) {
    const { data, error } = await supabase.storage.from("book-covers").createSignedUploadUrl(uploadedCoverPath, { upsert: true });
    if (error || !data) return NextResponse.json({ error: "A protected cover upload could not be prepared. Check the book-covers bucket and Storage policies." }, { status: 400 });
    coverUpload = { path: data.path, token: data.token };
  }

  const bookValues = {
    slug: metadata.slug,
    title: metadata.title,
    description: metadata.description,
    publisher: metadata.publisher,
    publication_year: metadata.publicationYear,
    isbn: metadata.isbn,
    page_count: metadata.pageCount,
    language: metadata.language,
    category_id: category.id,
    license_type: metadata.license,
    license_url: metadata.licenseUrl,
    source_url: metadata.sourceUrl,
    rights_holder: metadata.rightsHolder,
    attribution: metadata.attribution,
    rights_confirmed: true,
    can_read: metadata.canRead,
    can_download: metadata.canDownload,
    is_published: false,
    published_at: null,
    cover_style: "sage",
    cover_path: existing?.cover_path ?? null,
  };
  const { error: bookError } = existing
    ? await supabase.from("books").update(bookValues).eq("id", bookId)
    : await supabase.from("books").insert({ id: bookId, ...bookValues });
  if (bookError) return NextResponse.json({ error: "The book record could not be saved." }, { status: 400 });

  if (existing) {
    const { error: deleteRelationError } = await supabase.from("book_authors").delete().eq("book_id", bookId);
    if (deleteRelationError) return NextResponse.json({ error: "The draft author could not be refreshed." }, { status: 500 });
  }
  const { error: relationError } = await supabase.from("book_authors").insert({ book_id: bookId, author_id: author.id });
  if (relationError) return NextResponse.json({ error: "The draft was saved, but its author relation could not be saved." }, { status: 500 });
  const { error: tagError } = await syncBookTags(supabase, bookId, metadata.tags);
  if (tagError) return NextResponse.json({ error: tagError }, { status: 500 });

  return NextResponse.json({
    message: existing
      ? `Draft upload restarted. Uploading the selected files directly to protected ${backblazeConfig ? "Backblaze B2" : "Supabase Storage"}…`
      : `Draft created. Uploading the selected files directly to protected ${backblazeConfig ? "Backblaze B2" : "Supabase Storage"}…`,
    bookId,
    bookFile: {
      ...bookUpload,
      path: filePath,
      format: isPdf ? "PDF" : isTxt ? "TXT" : "EPUB",
      size: bookFile.size,
      contentType,
    },
    coverFile: coverUpload && coverFile && uploadedCoverPath ? { ...coverUpload, path: uploadedCoverPath, size: coverFile.size } : null,
  }, { status: 201 });
}
