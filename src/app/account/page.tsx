import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/app/auth/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your library" };

type JoinedBook = { slug: string; title: string } | { slug: string; title: string }[] | null;

function unpackBook(book: JoinedBook) {
  return Array.isArray(book) ? book[0] : book;
}

export default async function AccountPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <section className="account-page section-wrap">
        <h1>Your <em>library.</em></h1>
        <p>Accounts need a configured Supabase project. You can still browse OpenShelf without signing in.</p>
        <Link className="text-link" href="/explore">Explore books →</Link>
      </section>
    );
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [
    { data: profile },
    { data: list },
    { data: bookmarks },
    { data: progress },
  ] = await Promise.all([
    supabase.from("profiles").select("display_name, role").eq("id", user.id).maybeSingle(),
    supabase.from("reading_list_items").select("book_id, created_at, books(slug, title)").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("bookmarks").select("book_id, created_at, books(slug, title)").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("reading_progress").select("book_id, percent_complete, updated_at, books(slug, title)").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(10),
  ]);

  return (
    <section className="account-page section-wrap">
      <div className="account-header">
        <div>
          <span className="eyebrow"><span className="eyebrow-dot" /> YOUR OPEN SHELF</span>
          <h1>Hello, <em>{profile?.display_name || user.email?.split("@")[0] || "reader"}.</em></h1>
        </div>
        <form action={signOutAction}><button className="button button-outline" type="submit">Sign out</button></form>
      </div>
      <div className="account-sections">
        <div className="account-card">
          <h2>Reading list <span>({list?.length ?? 0})</span></h2>
          {list?.length ? <ul>{list.map((item) => {
            const book = unpackBook(item.books as JoinedBook);
            return book ? <li key={item.book_id}><Link href={`/books/${book.slug}`}>{book.title}</Link><span>Saved for later</span></li> : null;
          })}</ul> : <div className="empty-state"><p>Your reading list is waiting for its first book.</p><Link href="/explore" className="text-link">Find one to keep <span>→</span></Link></div>}
        </div>
        <div className="account-card">
          <h2>Bookmarks <span>({bookmarks?.length ?? 0})</span></h2>
          {bookmarks?.length ? <ul>{bookmarks.map((item) => {
            const book = unpackBook(item.books as JoinedBook);
            return book ? <li key={item.book_id}><Link href={`/books/${book.slug}`}>{book.title}</Link><span>Bookmarked</span></li> : null;
          })}</ul> : <div className="empty-state"><p>No bookmarks saved yet.</p><Link href="/explore" className="text-link">Find something to mark <span>→</span></Link></div>}
        </div>
        <div className="account-card">
          <h2>Recently read <span>({progress?.length ?? 0})</span></h2>
          {progress?.length ? <ul>{progress.map((item) => {
            const book = unpackBook(item.books as JoinedBook);
            return book ? <li key={item.book_id}><Link href={`/books/${book.slug}`}>{book.title}</Link><span>{Math.round(Number(item.percent_complete))}% complete</span></li> : null;
          })}</ul> : <div className="empty-state"><p>Your reading history will appear here.</p></div>}
        </div>
      </div>
      <p className="account-note">Only you can access this reading data. OpenShelf remains browseable without an account.</p>
    </section>
  );
}
