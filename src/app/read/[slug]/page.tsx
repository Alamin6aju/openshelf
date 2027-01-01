import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { createBackblazePresignedUrl } from "@/lib/backblaze";
import { getLibraryBook } from "@/lib/library";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Reader } from "@/components/reader";

export default async function ReadBookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const book = await getLibraryBook(slug);
  if (!book) notFound();
  let fileUrl: string | null = null;
  let format: "PDF" | "EPUB" | "TXT" | null = null;
  let isAuthenticated = false;
  let initialPage = 1;
  let initialCfi: string | null = null;
  const supabase = await createSupabaseServerClient();
  if (!supabase && book.localFile) {
    fileUrl = book.localFile;
    format = "TXT";
  }
  if (supabase && book.canRead) {
    const { data: { user } } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
    if (user) {
      const { data: progress } = await supabase.from("reading_progress").select("position")
        .eq("user_id", user.id).eq("book_id", book.id).maybeSingle();
      const position = progress?.position;
      if (position && typeof position === "object") {
        if ("page" in position && typeof position.page === "number" && Number.isInteger(position.page) && position.page > 0) {
          initialPage = position.page;
        }
        if ("cfi" in position && typeof position.cfi === "string") initialCfi = position.cfi;
      }
    }
    const { data: record, error } = await supabase
      .from("books")
      .select("id, book_files(format, storage_path, storage_provider)")
      .eq("slug", slug)
      .eq("is_published", true)
      .eq("can_read", true)
      .maybeSingle();
    if (error) throw new Error(`Unable to locate the authorized reading file: ${error.message}`);
    const file = record?.book_files?.[0];
    if (file) {
      if (file.storage_provider === "backblaze") {
        try {
          fileUrl = await createBackblazePresignedUrl(file.storage_path, "GET", 3600);
        } catch {
          throw new Error("Unable to create a protected Backblaze B2 reading link.");
        }
      } else {
        const { data: signed, error: signingError } = await supabase.storage
          .from("book-files")
          .createSignedUrl(file.storage_path, 3600);
        if (signingError) throw new Error(`Unable to create a protected reading link: ${signingError.message}`);
        fileUrl = signed.signedUrl;
      }
      format = file.format;
    }
  }

  if (!book.canRead || !fileUrl || !format) {
    return <section className="reader-unavailable section-wrap"><Link href={`/books/${book.slug}`} className="back-link"><ArrowLeft size={14} /> Book details</Link><div className="reader-unavailable-card"><BookOpen size={25} /><span className="eyebrow"><span className="eyebrow-dot" /> NOT AVAILABLE AS A FILE</span><h1>There’s no reading copy <em>just yet.</em></h1><p>The catalog record for <strong>{book.title}</strong> is here, but OpenShelf does not currently host an authorized reading file for it. We’ll only make one available once the edition and its distribution rights have been reviewed.</p><Link href={`/books/${book.slug}`} className="button button-dark">Return to book details</Link></div></section>;
  }
  return <Reader book={book} fileUrl={fileUrl} format={format} isAuthenticated={isAuthenticated} initialPage={initialPage} initialCfi={initialCfi} />;
}
