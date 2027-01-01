import { describe, expect, it } from "vitest";
import { books, searchBooks } from "./books";
import { validateBookFile, validateCoverFile } from "./validation";

describe("searchBooks", () => {
  it("matches title, author, and subject case-insensitively", () => {
    expect(searchBooks(books, "austen").map((book) => book.slug)).toContain("pride-and-prejudice");
    expect(searchBooks(books, "SCIENCE FICTION")).toHaveLength(1);
    expect(searchBooks(books, "rest cure")[0]?.slug).toBe("the-yellow-wallpaper");
  });

  it("applies the subject filter and treats whitespace as an empty query", () => {
    expect(searchBooks(books, "   ", "Fiction").map((book) => book.slug)).toEqual([
      "pride-and-prejudice",
      "the-awakening",
    ]);
    expect(searchBooks(books, "not a book")).toEqual([]);
  });
});

describe("upload validation", () => {
  it("accepts only supported book extensions and MIME types within the size limit", () => {
    expect(validateBookFile({ name: "book.pdf", type: "application/pdf", size: 10 })).toBe(true);
    expect(validateBookFile({ name: "book.pdf", type: "text/html", size: 10 })).toBe(false);
    expect(validateBookFile({ name: "book.epub", type: "application/epub+zip", size: 104_857_601 })).toBe(false);
  });

  it("requires a supported cover MIME type, extension, and size", () => {
    expect(validateCoverFile({ name: "cover.webp", type: "image/webp", size: 10 })).toBe(true);
    expect(validateCoverFile({ name: "cover.svg", type: "image/svg+xml", size: 10 })).toBe(false);
  });
});
