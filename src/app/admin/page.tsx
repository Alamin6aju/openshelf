import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapBook, type BookRecord } from "@/lib/library";
import { AdminBookForm } from "@/components/admin-book-form";
import { AdminBookList } from "@/components/admin-book-list";

export const metadata: Metadata = { title: "Library administration" };

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <section className="admin-page section-wrap"><h1>Library <em>admin.</em></h1><p>Configure Supabase to enable the secure administration area.</p></section>;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect("/account");

  const [{ count: totalBooks }, { count: publishedBooks }, { count: draftBooks }, { count: archivedBooks }, { count: totalUsers }] = await Promise.all([
    supabase.from("books").select("id", { count: "exact", head: true }),
    supabase.from("books").select("id", { count: "exact", head: true }).eq("is_published", true),
    supabase.from("books").select("id", { count: "exact", head: true }).eq("is_published", false).is("archived_at", null),
    supabase.from("books").select("id", { count: "exact", head: true }).not("archived_at", "is", null),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
  ]);
  const { data: records, error: recordsError } = await supabase.from("books")
    .select("id, slug, title, description, publisher, publication_year, page_count, isbn, language, license_type, license_url, source_url, rights_holder, attribution, can_read, can_download, cover_style, cover_path, is_published, archived_at, authors:book_authors(author:authors(name)), categories(name), book_files(format), book_tags:book_tags(tag:tags(name))")
    .order("created_at", { ascending: false });
  if (recordsError) throw new Error(`Unable to load library administration: ${recordsError.message}`);
  const adminBooks = ((records ?? []) as unknown as BookRecord[]).map((record) => ({
    ...mapBook(record),
    published: Boolean(record.is_published),
    archived: Boolean(record.archived_at),
  }));

  return <section className="admin-page section-wrap"><div className="admin-heading"><div><span className="eyebrow"><span className="eyebrow-dot" /> THE BACK OFFICE</span><h1>Library <em>admin.</em></h1></div><span className="admin-identity">{user.email}</span></div><div className="admin-stats"><div><span>Total books</span><strong>{totalBooks ?? "—"}</strong></div><div><span>Published</span><strong>{publishedBooks ?? "—"}</strong></div><div><span>Drafts</span><strong>{draftBooks ?? "—"}</strong></div><div><span>Archived</span><strong>{archivedBooks ?? "—"}</strong></div><div><span>Members</span><strong>{totalUsers ?? "—"}</strong></div></div><div className="admin-content"><div><h2>Add a book</h2><p>Every book starts as an unpublished draft. Confirm distribution rights before publishing.</p><AdminBookForm /></div><aside className="admin-aside"><h2>Before you publish</h2><ul><li>Check this edition’s distribution rights.</li><li>Record its source and attribution.</li><li>Confirm the license permits the access you enable.</li></ul><p>Publishing requires confirmed rights and an uploaded file. Public access settings are governed by database and Storage policies.</p></aside></div><AdminBookList books={adminBooks} /></section>;
}
