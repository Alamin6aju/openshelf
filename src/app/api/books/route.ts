import { NextResponse, type NextRequest } from "next/server";
import { searchLibraryBooks, type LibrarySearchOptions } from "@/lib/library";

function numericParameter(value: string | null) {
  if (value === null || value.trim() === "") return undefined;
  const number = Number(value);
  return Number.isInteger(number) ? number : undefined;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const sort = params.get("sort");
  const options: LibrarySearchOptions = {
    query: params.get("q")?.slice(0, 200) ?? "",
    category: params.get("category") || undefined,
    language: params.get("language") || undefined,
    format: ["PDF", "EPUB"].includes(params.get("format") ?? "") ? params.get("format")! : undefined,
    yearFrom: numericParameter(params.get("yearFrom")),
    yearTo: numericParameter(params.get("yearTo")),
    sort: sort === "oldest" || sort === "title" || sort === "featured" ? sort : "newest",
    page: Math.max(1, numericParameter(params.get("page")) ?? 1),
    pageSize: 9,
  };
  const result = await searchLibraryBooks(options);
  return NextResponse.json(result, {
    headers: { "Cache-Control": "private, max-age=0, must-revalidate" },
  });
}
