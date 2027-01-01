import { z } from "zod";

export const bookMetadataSchema = z.object({
  title: z.string().trim().min(1).max(300),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(300),
  description: z.string().trim().min(1).max(10_000),
  language: z.string().trim().min(2).max(35),
  publicationYear: z.number().int().min(-3000).max(new Date().getFullYear()),
  license: z.string().trim().min(1).max(120),
  sourceUrl: z.string().url().max(2048).nullable(),
  canRead: z.boolean(),
  canDownload: z.boolean(),
  rightsConfirmed: z.literal(true),
});

export const adminBookMetadataSchema = bookMetadataSchema.extend({
  author: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(120),
  publisher: z.string().trim().max(200).nullable(),
  isbn: z.string().trim().max(32).nullable().default(null),
  pageCount: z.number().int().positive().max(1_000_000).nullable().default(null),
  licenseUrl: z.string().url().max(2048).nullable(),
  rightsHolder: z.string().trim().max(200).nullable(),
  attribution: z.string().trim().min(1).max(2000),
  tags: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
});

export const MAX_BOOK_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_COVER_FILE_BYTES = 5 * 1024 * 1024;

export const uploadDescriptorSchema = z.object({
  name: z.string().min(1).max(255),
  type: z.string().max(100),
  size: z.number().int().positive(),
});

export function validateBookFile(file: Pick<File, "name" | "size" | "type">) {
  const extension = file.name.split(".").pop()?.toLocaleLowerCase();
  const allowed =
    (extension === "pdf" && file.type === "application/pdf") ||
    (extension === "txt" && (file.type === "text/plain" || file.type === "text/plain;charset=utf-8" || file.type === "application/octet-stream")) ||
    (extension === "epub" &&
      (file.type === "application/epub+zip" || file.type === "application/octet-stream"));
  return allowed && file.size > 0 && file.size <= MAX_BOOK_FILE_BYTES;
}

export function validateCoverFile(file: Pick<File, "name" | "size" | "type">) {
  const extension = file.name.split(".").pop()?.toLocaleLowerCase();
  const matchingType =
    (["jpg", "jpeg"].includes(extension ?? "") && file.type === "image/jpeg") ||
    (extension === "png" && file.type === "image/png") ||
    (extension === "webp" && file.type === "image/webp");
  return (
    matchingType &&
    file.size > 0 &&
    file.size <= MAX_COVER_FILE_BYTES
  );
}
