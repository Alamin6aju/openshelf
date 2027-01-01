import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import type { Book } from "@/lib/books";
import { BookCover } from "./cover";

export function BookCard({ book }: { book: Book }) {
  return (
    <article className="book-card">
      <Link
        href={`/books/${book.slug}`}
        className="book-card-cover"
        aria-label={`View ${book.title} by ${book.author}`}
      >
        <BookCover book={book} />
        <span className="cover-open" aria-hidden="true">
          <ArrowUpRight size={18} />
        </span>
      </Link>
      <div className="book-card-copy">
        <div className="book-card-meta">
          <span>{book.category}</span>
          <span>{book.year > 0 ? book.year : "Classic"}</span>
        </div>
        <h3>
          <Link href={`/books/${book.slug}`}>{book.title}</Link>
        </h3>
        <p>{book.author}</p>
        <div className="book-card-foot">
          <span className="availability">
            <BookOpen size={13} />
            {book.canRead ? "Read online" : "Record only"}
          </span>
          <span>{book.language}</span>
        </div>
      </div>
    </article>
  );
}
