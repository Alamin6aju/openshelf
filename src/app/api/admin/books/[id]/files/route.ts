import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MAX_BOOK_FILE_BYTES, MAX_COVER_FILE_BYTES } from "@/lib/validation";

const finalizeSchema = z.object({
  format: z.enum(["PDF", "EPUB"]),
  size: z.number().int().positive().max(MAX_BOOK_FILE_BYTES),
  coverUploaded: z.boolean(),
  coverPath: z.string().nullable(),
});

async function readSignature(url: string) {
  const response = await fetch(url, { headers: { Range: "bytes=0-15" } });
  if (response.status !== 206 || !response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (length < 16) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      length += value.length;
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(Math.min(length, 16));
  let offset = 0;
  for (const chunk of chunks) {
    const part = chunk.subarray(0, bytes.length - offset);
    bytes.set(part, offset);
    offset += part.length;
    if (offset >= bytes.length) break;
  }
  return bytes;
}

function validImageSignature(type: string | undefined, bytes: Uint8Array) {
  const signature = new TextDecoder();
  return (
    type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 ||
    type === "image/png" &&
      bytes.subarray(0, 8).every((byte, index) => byte === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index]) ||
    type === "image/webp" &&
      signature.decode(bytes.subarray(0, 4)) === "RIFF" &&
      signature.decode(bytes.subarray(8, 12)) === "WEBP"
  );
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
    return NextResponse.json({ error: "Upload details could not be read." }, { status: 400 });
  }
  const parsed = finalizeSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Upload details are invalid." }, { status: 400 });
  const { data: book, error: bookError } = await supabase.from("books")
    .select("id").eq("id", id).eq("is_published", false).maybeSingle();
  if (bookError || !book) return NextResponse.json({ error: "Unpublished book draft not found." }, { status: 404 });

  const extension = parsed.data.format === "PDF" ? "pdf" : "epub";
  const filePath = `books/${id}/book.${extension}`;
  const { data: fileInfo, error: infoError } = await supabase.storage.from("book-files").info(filePath);
  if (infoError || !fileInfo || fileInfo.size !== parsed.data.size || fileInfo.size > MAX_BOOK_FILE_BYTES) {
    return NextResponse.json({ error: "Uploaded file size could not be verified. Try the upload again." }, { status: 400 });
  }
  const expectedType = parsed.data.format === "PDF" ? "application/pdf" : "application/epub+zip";
  if (fileInfo.contentType !== expectedType && !(parsed.data.format === "EPUB" && fileInfo.contentType === "application/octet-stream")) {
    return NextResponse.json({ error: "Uploaded file type does not match the selected format." }, { status: 400 });
  }
  const { data: fileLink, error: linkError } = await supabase.storage.from("book-files").createSignedUrl(filePath, 60);
  if (linkError || !fileLink) return NextResponse.json({ error: "The uploaded file could not be verified." }, { status: 400 });
  const signature = await readSignature(fileLink.signedUrl);
  const validSignature = signature && (parsed.data.format === "PDF"
    ? new TextDecoder().decode(signature.subarray(0, 5)) === "%PDF-"
    : signature[0] === 0x50 && signature[1] === 0x4b);
  if (!validSignature) return NextResponse.json({ error: "The uploaded file contents do not match the selected format." }, { status: 400 });

  if (parsed.data.coverUploaded) {
    const coverPath = parsed.data.coverPath;
    const prefix = `books/${id}/covers/`;
    const filename = coverPath?.slice(prefix.length);
    if (!coverPath?.startsWith(prefix) || !filename || !/^[0-9a-f-]{36}\.(?:jpg|jpeg|png|webp)$/i.test(filename)) {
      return NextResponse.json({ error: "The uploaded cover path is invalid." }, { status: 400 });
    }
    const { data: coverInfo, error: coverInfoError } = await supabase.storage.from("book-covers").info(coverPath);
    if (coverInfoError || !coverInfo || !coverInfo.size || coverInfo.size > MAX_COVER_FILE_BYTES) {
      return NextResponse.json({ error: "Uploaded cover size could not be verified." }, { status: 400 });
    }
    const { data: coverLink, error: coverLinkError } = await supabase.storage.from("book-covers").createSignedUrl(coverPath, 60);
    if (coverLinkError || !coverLink) return NextResponse.json({ error: "The uploaded cover could not be verified." }, { status: 400 });
    const coverSignature = await readSignature(coverLink.signedUrl);
    if (!coverSignature || !validImageSignature(coverInfo.contentType, coverSignature)) {
      return NextResponse.json({ error: "The uploaded cover contents do not match a supported image format." }, { status: 400 });
    }
    const { error: coverUpdateError } = await supabase.from("books").update({ cover_path: coverPath }).eq("id", id);
    if (coverUpdateError) return NextResponse.json({ error: "The verified cover could not be attached to the draft." }, { status: 500 });
  }

  const { error: fileError } = await supabase.from("book_files").upsert({
    book_id: id,
    format: parsed.data.format,
    storage_path: filePath,
    mime_type: expectedType,
    file_size_bytes: parsed.data.size,
  }, { onConflict: "book_id,format" });
  if (fileError) return NextResponse.json({ error: "The file record could not be finalized." }, { status: 400 });
  return NextResponse.json({ message: "Upload verified and saved as an unpublished draft. Review rights before publishing." });
}
