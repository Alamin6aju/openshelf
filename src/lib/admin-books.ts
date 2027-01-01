import { createSupabaseServerClient } from "@/lib/supabase/server";

type AdminSupabaseClient = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

export function slugify(value: string) {
  const normalized = value.toLocaleLowerCase().trim();
  const slug = normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (slug) return slug;
  const encoded = Array.from(normalized, (character) => character.codePointAt(0)?.toString(16)).join("-");
  return `item-${encoded || "empty"}`;
}

export async function syncBookTags(supabase: AdminSupabaseClient, bookId: string, names: string[]) {
  const bySlug = new Map<string, { name: string; slug: string }>();
  for (const value of names) {
    const name = value.trim();
    if (!name) continue;
    const slug = slugify(name);
    if (!bySlug.has(slug)) bySlug.set(slug, { name, slug });
  }
  const tagRows = [...bySlug.values()];
  let tagIds: string[] = [];

  if (tagRows.length) {
    const { error: saveError } = await supabase.from("tags")
      .upsert(tagRows, { onConflict: "slug", ignoreDuplicates: true });
    if (saveError) return { error: "Book tags could not be saved." };
    const { data, error: lookupError } = await supabase.from("tags")
      .select("id, name, slug").in("slug", tagRows.map((tag) => tag.slug));
    if (lookupError) return { error: "Book tags could not be loaded." };
    const requestedNames = new Map(tagRows.map((tag) => [tag.slug, tag.name.toLocaleLowerCase()]));
    if ((data ?? []).some((tag) => requestedNames.get(tag.slug) !== tag.name.toLocaleLowerCase())) {
      return { error: "A tag URL is already assigned to a different tag name." };
    }
    tagIds = (data ?? []).map((tag) => tag.id);
    if (tagIds.length) {
      const { error } = await supabase.from("book_tags").upsert(
        tagIds.map((tagId) => ({ book_id: bookId, tag_id: tagId })),
        { onConflict: "book_id,tag_id", ignoreDuplicates: true },
      );
      if (error) return { error: "Book tag relationships could not be saved." };
    }
  }

  let removeRequest = supabase.from("book_tags").delete().eq("book_id", bookId);
  if (tagIds.length) removeRequest = removeRequest.not("tag_id", "in", `(${tagIds.join(",")})`);
  const { error: removeError } = await removeRequest;
  if (removeError) return { error: "Outdated book tags could not be removed." };
  return { error: null };
}
