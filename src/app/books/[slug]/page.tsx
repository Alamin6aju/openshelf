import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Download, FileText } from "lucide-react";
import { books } from "@/lib/books";
import { getLibraryBook, getRelatedLibraryBooks } from "@/lib/library";
import { BookCover } from "@/components/cover";
import { BookCard } from "@/components/book-card";
import { BookActions } from "@/components/book-actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export function generateStaticParams() {
  return books.map((book) => ({ slug: book.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const book = await getLibraryBook(slug);
  return book ? {
    title: `${book.title} by ${book.author}`,
    description: book.description,
    openGraph: { title: `${book.title} — OpenShelf`, description: book.description, type: "book" },
  } : {};
}

export default async function BookDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const book = await getLibraryBook(slug);
  if (!book) notFound();
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  const [{ data: savedItem }, { data: bookmark }] = user && supabase
    ? await Promise.all([
        supabase.from("reading_list_items").select("book_id").eq("user_id", user.id).eq("book_id", book.id).maybeSingle(),
        supabase.from("bookmarks").select("id").eq("user_id", user.id).eq("book_id", book.id).maybeSingle(),
      ])
    : [{ data: null }, { data: null }];
  const related = await getRelatedLibraryBooks(book);
  return (
    <div className="detail-page">
      <div className="detail-top"><div className="section-wrap"><Link href="/explore" className="back-link"><ArrowLeft size={14} /> Back to the library</Link></div></div>
      <section className="detail-main section-wrap">
        <div className="detail-cover"><BookCover book={book} /></div>
        <div className="detail-copy">
          <div className="detail-breadcrumb"><Link href="/explore">{book.category}</Link><span>/</span><span>{book.year}</span></div>
          <h1>{book.title}</h1>
          <p className="detail-author">by <span>{book.author}</span></p>
          <p className="detail-description">{book.description}</p>
          <div className="detail-buttons">
            {book.canRead ? <Link href={`/read/${book.slug}`} className="button button-dark"><BookOpen size={16} /> Read online</Link> : <button className="button button-disabled" type="button" disabled title="A reading file has not been added yet"><BookOpen size={16} /> Reading file not available</button>}
            {book.canDownload && <a className="button button-outline" href={`/api/books/${book.id}/download`}><Download size={16} /> Download</a>}
          </div>
          <BookActions book={book} isAuthenticated={Boolean(user)} initialSaved={Boolean(savedItem)} initialBookmarked={Boolean(bookmark)} />
          {!book.canRead && !book.canDownload && <div className="availability-note"><span className="availability-dot" /><div><strong>Public file access is not enabled</strong><p>This edition does not currently have a verified reading or downloadable copy enabled on OpenShelf. We only offer access after the file and its distribution rights have been reviewed.</p></div></div>}
          {book.tags?.length ? <div className="detail-tags" aria-label="Book tags">{book.tags.map((tag) => <span key={tag}>{tag}</span>)}</div> : null}
          <dl className="book-facts">
            <div><dt>Original publisher</dt><dd>{book.publisher}</dd></div>
            <div><dt>First published</dt><dd>{book.year > 0 ? book.year : `${Math.abs(book.year)} BCE`}</dd></div>
            <div><dt>Language</dt><dd>{book.language}</dd></div>
            <div><dt>Length</dt><dd>{book.pages ? `${book.pages} pages (edition-dependent)` : "Not specified"}</dd></div>
            <div><dt>ISBN</dt><dd>{book.isbn ?? "Not assigned to original edition"}</dd></div>
            <div><dt>Formats</dt><dd>{book.format.join(" · ") || "Not available"}</dd></div>
            <div><dt>Rights statement</dt><dd>{book.license}</dd></div>
            <div className="fact-full"><dt>Attribution</dt><dd>{book.attribution}</dd></div>
          </dl>
          <p className="rights-detail"><FileText size={14} /> Rights information reflects the original work only. The status of any particular edition or translation may differ.</p>
        </div>
      </section>
      {related.length > 0 && <section className="related-section"><div className="section-wrap"><div className="section-heading"><div><span className="eyebrow"><span className="eyebrow-dot" /> KEEP WANDERING</span><h2>More from this <em>shelf.</em></h2></div><Link href="/explore" className="text-link">Explore all books <ArrowRight size={16} /></Link></div><div className="book-grid">{related.map((item) => <BookCard key={item.id} book={item} />)}</div></div></section>}
    </div>
  );
}
