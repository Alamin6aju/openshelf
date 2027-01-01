import { describe, expect, it } from "vitest";
import {
  adminBookMetadataSchema,
  MAX_BOOK_FILE_BYTES,
  MAX_COVER_FILE_BYTES,
  validateBookFile,
  validateCoverFile,
} from "./validation";

const adminMetadata = {
  title: "A public-domain book",
  author: "A. Author",
  category: "Classics",
  slug: "a-public-domain-book",
  description: "A lawful catalog record.",
  language: "English",
  publicationYear: 1900,
  publisher: null,
  license: "Public domain",
  licenseUrl: null,
  sourceUrl: null,
  rightsHolder: null,
  attribution: "Original publication, 1900.",
  canRead: false,
  canDownload: false,
  rightsConfirmed: true as const,
};

describe("book file validation", () => {
  it("accepts supported PDF, EPUB, and TXT descriptors within the size limit", () => {
    expect(validateBookFile({ name: "sample.pdf", type: "application/pdf", size: 16 })).toBe(true);
    expect(validateBookFile({ name: "sample.epub", type: "application/octet-stream", size: MAX_BOOK_FILE_BYTES })).toBe(true);
    expect(validateBookFile({ name: "sample.txt", type: "text/plain", size: 16 })).toBe(true);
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

describe("admin book metadata", () => {
  it("defaults edition fields and tags for catalog records", () => {
    expect(adminBookMetadataSchema.parse(adminMetadata)).toMatchObject({
      isbn: null,
      pageCount: null,
      tags: [],
    });
  });

  it("requires rights confirmation and caps a book at twenty tags", () => {
    expect(adminBookMetadataSchema.safeParse({ ...adminMetadata, rightsConfirmed: false }).success).toBe(false);
    expect(adminBookMetadataSchema.safeParse({
      ...adminMetadata,
      tags: Array.from({ length: 21 }, (_, index) => `tag-${index}`),
    }).success).toBe(false);
  });
});
