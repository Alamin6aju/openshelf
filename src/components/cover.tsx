import type { Book } from "@/lib/books";
import Image from "next/image";

const accents: Record<Book["cover"], string> = {
  sage: "cover-sage",
  ochre: "cover-ochre",
  blue: "cover-blue",
  rose: "cover-rose",
  plum: "cover-plum",
  rust: "cover-rust",
};

export function BookCover({
  book,
  className = "",
}: {
  book: Book;
  className?: string;
}) {
  return (
    <div
      className={`book-cover ${accents[book.cover]} ${book.coverImage ? "has-cover-image" : ""} ${className}`}
      role="img"
      aria-label={`Decorative cover for ${book.title} by ${book.author}`}
    >
      {book.coverImage && <Image className="cover-photo" src={book.coverImage} alt="" fill sizes="(max-width: 680px) 45vw, 28vw" unoptimized />}
      <span className="cover-orbit" aria-hidden="true" />
      <span className="cover-label">OPENSHELF · CLASSICS</span>
      <span className="cover-title">{book.title}</span>
      <span className="cover-rule" aria-hidden="true" />
      <span className="cover-author">{book.author}</span>
      <span className="cover-year">{book.year > 0 ? book.year : "CLASSIC TEXT"}</span>
    </div>
  );
}
