import type { MetadataRoute } from "next";
import { getLibraryBooks } from "@/lib/library";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const books = await getLibraryBooks();
  return [
    { url: baseUrl, changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/explore`, changeFrequency: "daily", priority: 0.8 },
    ...books.map((book) => ({
      url: `${baseUrl}/books/${book.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
