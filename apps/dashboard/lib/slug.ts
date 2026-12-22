/** A web address made from a name: "Neon Tide!" gives "neon-tide". */
export function slugify(input: string): string {
  return typedSlug(input.trim()).replace(/-+$/u, "");
}

/** The same while it is being typed, so a dash at the end can stay. */
export function typedSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+/u, "")
    .slice(0, 32);
}
