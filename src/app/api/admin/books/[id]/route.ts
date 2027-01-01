import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const updateSchema = z.union([
  z.object({ published: z.boolean() }),
  z.object({ archived: z.boolean() }),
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
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid publication or archive state." }, { status: 400 });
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
    .select("id, cover_path, book_files(storage_path)").eq("id", id).maybeSingle();
  if (bookError) return NextResponse.json({ error: "The book could not be loaded for deletion." }, { status: 500 });
  if (!book) return NextResponse.json({ error: "The book could not be found." }, { status: 404 });

  const { error: unpublishError } = await supabase.from("books")
    .update({ is_published: false, published_at: null }).eq("id", id);
  if (unpublishError) return NextResponse.json({ error: "The book could not be unpublished before deletion." }, { status: 500 });

  const filePaths = (book.book_files ?? []).map((file) => file.storage_path);
  if (filePaths.length) {
    const { error } = await supabase.storage.from("book-files").remove(filePaths);
    if (error) return NextResponse.json({ error: "The book files could not be removed; the record remains unpublished." }, { status: 502 });
  }
  if (book.cover_path) {
    const { error } = await supabase.storage.from("book-covers").remove([book.cover_path]);
    if (error) return NextResponse.json({ error: "The cover could not be removed; the record remains unpublished." }, { status: 502 });
  }

  const { error: deleteError } = await supabase.from("books").delete().eq("id", id);
  if (deleteError) return NextResponse.json({ error: "Files were removed, but the book record could not be deleted." }, { status: 500 });
  return NextResponse.json({ message: "Book and its stored files were deleted." });
}
