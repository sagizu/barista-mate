export function roasterToSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[–—/\\]+/g, ' ')
    .replace(/[^\u0590-\u05FFa-z0-9\s-]/gi, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function findRoasterBySlug(slug: string, roasters: string[]): string | null {
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    // Keep original slug if malformed
  }
  const normalizedTarget = roasterToSlug(decoded);
  if (!normalizedTarget) return null;

  return roasters.find((r) => roasterToSlug(r) === normalizedTarget) || null;
}
