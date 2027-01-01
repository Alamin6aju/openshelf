"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";
import type { Book } from "@/lib/books";
import { BookCard } from "./book-card";
import { BookCover } from "./cover";

type SortOption = "newest" | "oldest" | "title" | "featured";
type SearchResult = { books: Book[]; total: number };
const PAGE_SIZE = 9;

export function ExploreLibrary({
  books: initialBooks,
  total: initialTotal,
  categories,
  initialQuery,
  initialCategory,
}: {
  books: Book[];
  total: number;
  categories: string[];
  initialQuery: string;
  initialCategory: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(
    categories.includes(initialCategory) ? initialCategory : "All subjects",
  );
  const [language, setLanguage] = useState("");
  const [format, setFormat] = useState("");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const [results, setResults] = useState(initialBooks);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ page: String(page) });
      if (query.trim()) params.set("q", query.trim());
      if (category !== "All subjects") params.set("category", category);
      if (language.trim()) params.set("language", language.trim());
      if (format) params.set("format", format);
      if (yearFrom.trim()) params.set("yearFrom", yearFrom);
      if (yearTo.trim()) params.set("yearTo", yearTo);
      if (sort !== "newest") params.set("sort", sort);

      fetch(`/api/books?${params.toString()}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("The catalog could not be refreshed. Please try again.");
          return response.json() as Promise<SearchResult>;
        })
        .then((result) => {
          setResults(result.books);
          setTotal(result.total);
          setError("");
          setLoading(false);
        })
        .catch((fetchError: unknown) => {
          if (controller.signal.aborted) return;
          setError(fetchError instanceof Error ? fetchError.message : "The catalog could not be refreshed.");
          setLoading(false);
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [category, format, language, page, query, sort, yearFrom, yearTo]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function updateFilter<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setPage(1);
    setLoading(true);
  }

  function clearFilters() {
    setQuery("");
    setCategory("All subjects");
    setLanguage("");
    setFormat("");
    setYearFrom("");
    setYearTo("");
    setPage(1);
    setLoading(true);
  }

  return (
    <div className="explore-page">
      <div className="explore-hero">
        <div className="explore-inner">
          <Link href="/" className="back-link"><ArrowLeft size={14} /> Back to OpenShelf</Link>
          <span className="eyebrow"><span className="eyebrow-dot" /> TAKE YOUR TIME</span>
          <h1>Find your <em>next read.</em></h1>
          <p>A shelf full of stories, ideas, and somewhere-new-to-begin.</p>
          <label className="explore-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">Search books by title, author, or subject</span>
            <input value={query} onChange={(event) => updateFilter(setQuery, event.target.value)} placeholder="Search a title, author, or subject…" />
            {query && <button type="button" onClick={() => updateFilter(setQuery, "")}>Clear</button>}
          </label>
        </div>
      </div>
      <section className="explore-content section-wrap">
        <aside className="filters-panel">
          <div className="filters-title"><SlidersHorizontal size={16} /><h2>Refine your search</h2></div>
          <label className="filter-label" htmlFor="category-filter">Subject</label>
          <select id="category-filter" value={category} onChange={(event) => updateFilter(setCategory, event.target.value)}>
            <option>All subjects</option>{categories.map((value) => <option key={value}>{value}</option>)}
          </select>
          <label className="filter-label" htmlFor="language-filter">Language</label>
          <input className="filter-input" id="language-filter" value={language} onChange={(event) => updateFilter(setLanguage, event.target.value)} placeholder="Any language" list="language-options" />
          <datalist id="language-options"><option value="English" /><option value="Bengali" /><option value="Arabic" /><option value="French" /><option value="Spanish" /></datalist>
          <label className="filter-label" htmlFor="format-filter">Available format</label>
          <select id="format-filter" value={format} onChange={(event) => updateFilter(setFormat, event.target.value)}>
            <option value="">All formats</option><option>PDF</option><option>EPUB</option><option>TXT</option>
          </select>
          <div className="year-filters">
            <label className="filter-label" htmlFor="year-from">Published from<input className="filter-input" id="year-from" type="number" min="-3000" max="3000" value={yearFrom} onChange={(event) => updateFilter(setYearFrom, event.target.value)} /></label>
            <label className="filter-label" htmlFor="year-to">Through<input className="filter-input" id="year-to" type="number" min="-3000" max="3000" value={yearTo} onChange={(event) => updateFilter(setYearTo, event.target.value)} /></label>
          </div>
          <div className="filter-note"><span className="eyebrow-dot" /><p>Each record includes a rights statement. A record does not mean a file is currently available.</p></div>
        </aside>
        <div className="results-panel">
          <div className="results-toolbar">
            <div><h2>On the shelves <span>({total})</span></h2><p>{query ? `Results for “${query}”` : "A small collection with room to grow"}</p></div>
            <div className="results-controls">
              <label htmlFor="sort-books" className="sr-only">Sort books</label>
              <select id="sort-books" value={sort} onChange={(event) => updateFilter(setSort, event.target.value as SortOption)}>
                <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A–Z</option><option value="featured">Featured first</option>
              </select>
              <div className="view-switch" role="group" aria-label="Results layout">
                <button type="button" className={layout === "grid" ? "selected" : ""} aria-label="Grid view" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")}><LayoutGrid size={16} /></button>
                <button type="button" className={layout === "list" ? "selected" : ""} aria-label="List view" aria-pressed={layout === "list"} onClick={() => setLayout("list")}><List size={17} /></button>
              </div>
            </div>
          </div>
          {loading && <p className="catalog-loading" role="status">Updating the shelves…</p>}
          {error && <p className="form-message form-error" role="alert">{error}</p>}
          {results.length ? (
            <div className={`book-grid results-grid ${layout === "list" ? "list-view" : ""}`} aria-live="polite">
              {results.map((book) => layout === "grid" ? <BookCard key={book.id} book={book} /> : (
                <article className="result-row" key={book.id}>
                  <Link href={`/books/${book.slug}`}><BookCover book={book} /></Link>
                  <div className="result-row-copy"><div className="book-card-meta"><span>{book.category}</span><span>{book.year}</span></div><h3><Link href={`/books/${book.slug}`}>{book.title}</Link></h3><p className="result-author">{book.author}</p><p className="result-description">{book.description}</p><span className="availability">{book.canRead ? "Reading file available" : "Catalog record · file not available"}</span></div>
                  <Link className="result-open" href={`/books/${book.slug}`} aria-label={`View ${book.title}`}><ArrowRight size={17} /></Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state"><Search size={23} /><h3>No books found just yet.</h3><p>Try another title or clear a filter to widen your search.</p><button type="button" className="text-link" onClick={clearFilters}>Clear your filters <ArrowRight size={15} /></button></div>
          )}
          {pageCount > 1 && <nav className="pagination" aria-label="Pagination"><button type="button" disabled={page === 1 || loading} onClick={() => { setPage(page - 1); setLoading(true); }}><ArrowLeft size={14} /> Previous</button><span>Page {page} of {pageCount}</span><button type="button" disabled={page === pageCount || loading} onClick={() => { setPage(page + 1); setLoading(true); }}>Next <ArrowRight size={14} /></button></nav>}
        </div>
      </section>
    </div>
  );
}
