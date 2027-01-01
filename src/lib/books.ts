export type Book = {
  id: string;
  slug: string;
  title: string;
  author: string;
  category: string;
  year: number;
  language: string;
  description: string;
  publisher: string;
  pages: number | null;
  isbn: string | null;
  tags?: string[];
  licenseUrl?: string | null;
  sourceUrl?: string | null;
  rightsHolder?: string | null;
  format: ("PDF" | "EPUB")[];
  license: string;
  attribution: string;
  canRead: boolean;
  canDownload: boolean;
  cover: "sage" | "ochre" | "blue" | "rose" | "plum" | "rust";
  coverImage?: string | null;
  featured?: boolean;
};

// Rights metadata is intentionally explicit. Files are not bundled with this starter.
export const books: Book[] = [
  {
    id: "a2f50683-5ca7-4c0d-944e-785e13be301a",
    slug: "pride-and-prejudice",
    title: "Pride and Prejudice",
    author: "Jane Austen",
    category: "Fiction",
    year: 1813,
    language: "English",
    description:
      "A sharp, affectionate comedy of manners about first impressions, family, and the difficult work of seeing one another clearly.",
    publisher: "T. Egerton",
    pages: 432,
    isbn: null,
    format: ["EPUB", "PDF"],
    license: "Public domain",
    attribution: "Jane Austen, first published 1813.",
    canRead: false,
    canDownload: false,
    cover: "sage",
    featured: true,
  },
  {
    id: "93486f3b-fd0d-4567-8bc3-716350213572",
    slug: "the-time-machine",
    title: "The Time Machine",
    author: "H. G. Wells",
    category: "Science fiction",
    year: 1895,
    language: "English",
    description:
      "A Victorian scientist travels into a distant future and discovers a world transformed by time and social division.",
    publisher: "William Heinemann",
    pages: 118,
    isbn: null,
    format: ["EPUB"],
    license: "Public domain",
    attribution: "H. G. Wells, first published 1895.",
    canRead: false,
    canDownload: false,
    cover: "blue",
    featured: true,
  },
  {
    id: "53ea8df4-cff2-4283-89bd-42ed92a86243",
    slug: "the-yellow-wallpaper",
    title: "The Yellow Wallpaper",
    author: "Charlotte Perkins Gilman",
    category: "Short stories",
    year: 1892,
    language: "English",
    description:
      "A landmark short story told through the private journal of a woman confined to a room for a prescribed rest cure.",
    publisher: "The New England Magazine",
    pages: 64,
    isbn: null,
    format: ["PDF"],
    license: "Public domain",
    attribution: "Charlotte Perkins Gilman, first published 1892.",
    canRead: false,
    canDownload: false,
    cover: "ochre",
  },
  {
    id: "ce7885f5-4747-4c64-bb17-52e2aee3d123",
    slug: "the-awakening",
    title: "The Awakening",
    author: "Kate Chopin",
    category: "Fiction",
    year: 1899,
    language: "English",
    description:
      "A quietly radical novel about a woman questioning the roles, expectations, and boundaries of her life.",
    publisher: "Herbert S. Stone & Company",
    pages: 303,
    isbn: null,
    format: ["EPUB", "PDF"],
    license: "Public domain",
    attribution: "Kate Chopin, first published 1899.",
    canRead: false,
    canDownload: false,
    cover: "rose",
    featured: true,
  },
  {
    id: "19407bd5-c384-422f-83d2-dd10d9ed15b6",
    slug: "the-art-of-war",
    title: "The Art of War",
    author: "Sun Tzu",
    category: "History & philosophy",
    year: -500,
    language: "English",
    description:
      "An influential treatise on strategy and conflict, presented here as a classic historical work.",
    publisher: "Traditional text",
    pages: 112,
    isbn: null,
    format: ["EPUB", "PDF"],
    license: "Public domain",
    attribution: "Traditional Chinese military treatise, attributed to Sun Tzu.",
    canRead: false,
    canDownload: false,
    cover: "plum",
  },
  {
    id: "86403f1e-c622-4c08-938b-12b44f5e66e5",
    slug: "the-secret-garden",
    title: "The Secret Garden",
    author: "Frances Hodgson Burnett",
    category: "Children's literature",
    year: 1911,
    language: "English",
    description:
      "A lonely child finds an abandoned garden and, with it, friendship, purpose, and a place to grow.",
    publisher: "Frederick A. Stokes",
    pages: 331,
    isbn: null,
    format: ["EPUB"],
    license: "Public domain",
    attribution: "Frances Hodgson Burnett, first published 1911.",
    canRead: false,
    canDownload: false,
    cover: "rust",
  },
];

export function searchBooks(
  items: Book[],
  query: string,
  category = "All subjects",
): Book[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return items.filter((book) => {
    const matchesCategory = category === "All subjects" || book.category === category;
    const matchesQuery =
      normalizedQuery.length === 0 ||
      [book.title, book.author, book.category, book.description, book.language]
        .join(" ")
        .toLocaleLowerCase()
        .includes(normalizedQuery);
    return matchesCategory && matchesQuery;
  });
}

export function getBookBySlug(slug: string) {
  return books.find((book) => book.slug === slug);
}

export const categories = Array.from(new Set(books.map((book) => book.category)));
