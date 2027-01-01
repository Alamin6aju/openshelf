import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const updateSchema = z.object({ published: z.boolean() });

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
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid publication state." }, { status: 400 });
  if (parsed.data.published) {
    const { data: book, error } = await supabase.from("books")
      .select("id, rights_confirmed, book_files(id)")
      .eq("id", id).maybeSingle();
    if (error || !book) return NextResponse.json({ error: "The book could not be found." }, { status: 404 });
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
