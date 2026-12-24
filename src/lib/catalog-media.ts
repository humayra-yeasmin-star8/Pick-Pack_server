/** Shared slug and image fallbacks for catalog and homepage data. */

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const PRODUCT_IMAGE_POOL = [
  "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
];

/** For products without a photo: a shop shelf, never another product's picture. */
export const PRODUCT_PLACEHOLDER_IMAGE = PRODUCT_IMAGE_POOL[1]!;

export const BANNER_IMAGE_POOL = [
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1600&q=80",
  "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=1600&q=80",
  "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1600&q=80",
  "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=1600&q=80",
  "https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1600&q=80",
];

function pickImage(seed: string, pool: string[]): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return pool[hash % pool.length] ?? pool[0]!;
}

export function resolveImage(value: unknown, seed: string, pool = PRODUCT_IMAGE_POOL): string {
  const raw = typeof value === "string" ? value : "";
  if (raw && /^https?:\/\//i.test(raw)) {
    // Avoid broken placeholder hosts; keep real image CDNs.
    try {
      const host = new URL(raw).hostname.toLowerCase();
      if (host === "example.com" || host === "www.example.com" || host.endsWith(".example.com")) {
        return pickImage(seed || raw, pool);
      }
    } catch {
      return pickImage(seed || raw, pool);
    }
    return raw;
  }
  // Local /images/* paths from seed JSON may not exist in web/public; use a stable
  // high-quality fallback so the UI renders reliably.
  if (raw.startsWith("/images/") || !raw) return pickImage(seed || raw || "pick-pack", pool);
  if (raw.startsWith("/")) return raw;
  return pickImage(seed || raw, pool);
}
