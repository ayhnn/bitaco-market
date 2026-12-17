export const ALLOWED_IMAGE_MIME_TYPES = new Map<string, string>([
  ["image/webp", "webp"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
]);

export function matchesImageMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (mimeType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  return false;
}

export function detectImageMimeType(
  bytes: Uint8Array,
): "image/webp" | "image/jpeg" | "image/png" | null {
  if (matchesImageMagicBytes(bytes, "image/webp")) return "image/webp";
  if (matchesImageMagicBytes(bytes, "image/jpeg")) return "image/jpeg";
  if (matchesImageMagicBytes(bytes, "image/png")) return "image/png";
  return null;
}
