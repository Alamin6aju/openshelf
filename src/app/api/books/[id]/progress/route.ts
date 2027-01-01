import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const progressSchema = z.object({
  position: z.object({
    page: z.number().int().positive().optional(),
    cfi: z.string().max(1000).optional(),
  }).refine((value) => value.page !== undefined || value.cfi !== undefined),
  percentComplete: z.number().min(0).max(100),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Reading progress sync is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to sync reading progress." }, { status: 401 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Reading position is invalid." }, { status: 400 });
  }
  const parsed = progressSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Reading position is invalid." }, { status: 400 });
  const { data: book, error: bookError } = await supabase.from("books")
    .select("id").eq("id", id).eq("is_published", true).eq("can_read", true).maybeSingle();
  if (bookError || !book) return NextResponse.json({ error: "This book is not available for reading." }, { status: 404 });

  const { error } = await supabase.from("reading_progress").upsert({
    user_id: user.id,
    book_id: id,
    position: parsed.data.position,
    percent_complete: parsed.data.percentComplete,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,book_id" });
  if (error) return NextResponse.json({ error: "Reading progress could not be saved." }, { status: 500 });
  return new Response(null, { status: 204 });
}
