import type { Metadata } from "next";
import { ExploreLibrary } from "@/components/explore-library";
import { getLibraryCategories, searchLibraryBooks } from "@/lib/library";

export const metadata: Metadata = {
  title: "Explore books",
  description: "Search the OpenShelf catalog by title, author, subject, language, and format.",
};

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const params = await searchParams;
  const initialQuery = params.q ?? "";
  const categories = await getLibraryCategories();
  const requestedCategory = params.category ?? "All subjects";
  const initialCategory = categories.includes(requestedCategory) ? requestedCategory : "All subjects";
  const { books, total } = await searchLibraryBooks({
    query: initialQuery,
    category: initialCategory,
    page: 1,
    pageSize: 9,
  });
  return <ExploreLibrary books={books} total={total} categories={categories} initialQuery={initialQuery} initialCategory={initialCategory} />;
}
