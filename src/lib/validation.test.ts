import { describe, expect, it } from "vitest";
import { MAX_BOOK_FILE_BYTES, MAX_COVER_FILE_BYTES, validateBookFile, validateCoverFile } from "./validation";

describe("book file validation", () => {
  it("accepts supported PDF and EPUB descriptors within the size limit", () => {
    expect(validateBookFile({ name: "sample.pdf", type: "application/pdf", size: 16 })).toBe(true);
    expect(validateBookFile({ name: "sample.epub", type: "application/octet-stream", size: MAX_BOOK_FILE_BYTES })).toBe(true);
  });

  it("rejects mismatched, empty, and oversized book files", () => {
    expect(validateBookFile({ name: "sample.pdf", type: "application/epub+zip", size: 16 })).toBe(false);
    expect(validateBookFile({ name: "sample.epub", type: "application/epub+zip", size: 0 })).toBe(false);
    expect(validateBookFile({ name: "sample.pdf", type: "application/pdf", size: MAX_BOOK_FILE_BYTES + 1 })).toBe(false);
  });
});

describe("cover file validation", () => {
  it("accepts supported image descriptors within the size limit", () => {
    expect(validateCoverFile({ name: "cover.webp", type: "image/webp", size: 12 })).toBe(true);
    expect(validateCoverFile({ name: "cover.jpg", type: "image/jpeg", size: MAX_COVER_FILE_BYTES })).toBe(true);
  });

  it("rejects unsupported or mismatched covers", () => {
    expect(validateCoverFile({ name: "cover.gif", type: "image/gif", size: 12 })).toBe(false);
    expect(validateCoverFile({ name: "cover.png", type: "image/jpeg", size: 12 })).toBe(false);
    expect(validateCoverFile({ name: "cover.png", type: "image/png", size: MAX_COVER_FILE_BYTES + 1 })).toBe(false);
  });
});
