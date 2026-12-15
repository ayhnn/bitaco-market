export const MAX_STUDIO_SAMPLE_PRODUCTS = 5;

export function toggleStudioSample(
  selected: string[],
  productId: string,
  limit = MAX_STUDIO_SAMPLE_PRODUCTS,
): string[] {
  if (selected.includes(productId)) return selected.filter((id) => id !== productId);
  if (selected.length >= limit) return selected;
  return [...selected, productId];
}
