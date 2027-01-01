"use client";

import dynamic from "next/dynamic";
import { ArrowLeft } from "lucide-react";
import type { Book } from "@/lib/books";
import { PdfJsReader } from "./reader-pdf";
import { TextReader } from "./reader-text";

const EpubReader = dynamic(() => import("./reader-epub"), { ssr: false });

export function Reader({ book, fileUrl, format, isAuthenticated, initialPage, initialCfi }: { book: Book; fileUrl: string; format: "PDF" | "EPUB" | "TXT"; isAuthenticated: boolean; initialPage: number; initialCfi: string | null }) {
  return (
    <div className="reader-page">
      <div className="reader-bar"><a href={`/books/${book.slug}`}><ArrowLeft size={15} /> Book details</a><span>{book.title}</span><span className="reader-format">{format}</span></div>
      {format === "TXT" ? (
        <TextReader bookId={book.id} fileUrl={fileUrl} title={book.title} />
      ) : format === "EPUB" ? (
        <EpubReader book={book} fileUrl={fileUrl} isAuthenticated={isAuthenticated} initialCfi={initialCfi} />
      ) : (
        <PdfJsReader bookId={book.id} fileUrl={fileUrl} title={book.title} isAuthenticated={isAuthenticated} initialPage={initialPage} />
      )}
    </div>
  );
}
