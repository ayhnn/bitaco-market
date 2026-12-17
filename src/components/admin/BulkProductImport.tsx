import { useState } from "react";
import { Archive, CheckCircle2, LoaderCircle, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatAdminMessage, useAdminI18n } from "@/lib/admin-i18n";
import { uploadAdminImage } from "@/lib/admin-session";
import { bulkImportCatalog, deleteR2ImageObjects } from "@/lib/admin.functions";
import { normalizeProductImage } from "@/lib/image-processing";
import type { Locale } from "@/lib/i18n";

type CatalogRow = {
  id: string;
  name_badini: string;
  category_id: string;
  category_name_badini: string;
  unit: string;
  price_iqd: number;
  image_filename: string;
  review_note: string;
};

const CATEGORY_ORDER: Record<string, number> = {
  "fresh-produce": 10,
  vegetables: 12,
  "fresh-herbs": 14,
  fruits: 16,
  "pantry-grains": 20,
  "spices-seasonings": 22,
  "sauces-condiments": 24,
  "canned-pickles": 26,
  "honey-breakfast": 28,
  "dairy-bakery": 30,
  "bakery-cakes": 32,
  "ice-cream-desserts": 37,
  beverages: 40,
  "water-mineral": 41,
  "energy-drinks": 42,
  "tea-coffee": 43,
  "chips-snacks": 45,
  "chocolate-bars": 46,
  "candy-gum": 47,
  "nuts-dried-fruit": 48,
  "snacks-sweets": 49,
  household: 50,
  "kitchen-home-supplies": 51,
  "baby-personal-care": 52,
  "baby-care": 53,
  "frozen-meats": 55,
  "pet-supplies": 60,
};

function parseCsv(input: string, locale: Locale): CatalogRow[] {
  const source = input.replace(/^\uFEFF/, "");
  const table: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(field);
      if (row.some((value) => value.trim() !== "")) table.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  row.push(field);
  if (row.some((value) => value.trim() !== "")) table.push(row);

  const headers = (table.shift() ?? []).map((value) => value.trim());
  const index = (name: string) => headers.indexOf(name);
  const required = [
    "id",
    "name_badini",
    "category_id",
    "category_name_badini",
    "unit",
    "price_iqd",
    "image_filename",
  ];
  if (required.some((name) => index(name) < 0)) {
    throw new Error(formatAdminMessage(locale, "bulkCsvFormatError"));
  }

  const products = table.map((values, rowIndex): CatalogRow => {
    const get = (name: string) => (values[index(name)] ?? "").trim();
    const price = Number(get("price_iqd"));
    const product: CatalogRow = {
      id: get("id"),
      name_badini: get("name_badini"),
      category_id: get("category_id"),
      category_name_badini: get("category_name_badini"),
      unit: get("unit"),
      price_iqd: price,
      image_filename: get("image_filename"),
      review_note: headers.includes("review_note") ? get("review_note") : "",
    };
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.id) ||
      product.name_badini.length < 2 ||
      !product.category_id ||
      !product.category_name_badini ||
      !product.unit ||
      !Number.isInteger(price) ||
      price < 0 ||
      !/^[a-z0-9-]+\.webp$/i.test(product.image_filename)
    ) {
      throw new Error(formatAdminMessage(locale, "bulkCsvRowError", { row: rowIndex + 2 }));
    }
    return product;
  });

  if (products.length === 0) throw new Error(formatAdminMessage(locale, "bulkCsvEmptyError"));
  if (new Set(products.map((product) => product.id)).size !== products.length) {
    throw new Error(formatAdminMessage(locale, "bulkCsvDuplicateError"));
  }
  return products;
}

async function unzipArchive(file: File, locale: Locale): Promise<Map<string, Uint8Array>> {
  if (file.size > 20 * 1024 * 1024) {
    throw new Error(formatAdminMessage(locale, "bulkZipTooLarge"));
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let endRecord = -1;
  const minimum = Math.max(0, bytes.length - 65_557);

  for (let offset = bytes.length - 22; offset >= minimum; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      endRecord = offset;
      break;
    }
  }
  if (endRecord < 0) throw new Error(formatAdminMessage(locale, "bulkZipUnreadable"));

  const entryCount = view.getUint16(endRecord + 10, true);
  let cursor = view.getUint32(endRecord + 16, true);
  const decoder = new TextDecoder();
  const result = new Map<string, Uint8Array>();

  for (let entry = 0; entry < entryCount; entry += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error(formatAdminMessage(locale, "bulkZipInvalidDir"));
    }
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const fileNameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + fileNameLength));
    cursor += 46 + fileNameLength + extraLength + commentLength;

    if (name.endsWith("/") || (!name.endsWith(".webp") && !name.endsWith(".csv"))) continue;
    if (view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error(formatAdminMessage(locale, "bulkZipDamagedEntry", { name }));
    }
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(dataStart, dataStart + compressedSize);
    let content: Uint8Array;

    if (method === 0) {
      content = compressed;
    } else if (method === 8) {
      if (typeof DecompressionStream === "undefined") {
        throw new Error(formatAdminMessage(locale, "bulkZipNoDecompression"));
      }
      const stream = new Blob([compressed])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      content = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      throw new Error(formatAdminMessage(locale, "bulkZipUnsupportedCompression", { name }));
    }
    result.set(name, content);
    const simpleName = name.split("/").pop() ?? name;
    if (simpleName !== name) result.set(simpleName, content);
  }
  return result;
}

export function BulkProductImport({
  onImported,
  disabled = false,
}: {
  onImported: () => Promise<void>;
  disabled?: boolean;
}) {
  const { locale, ta } = useAdminI18n();
  const previewReadOnly = import.meta.env["VITE_PREVIEW_READ_ONLY"] === "true";
  const [archive, setArchive] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const importCatalog = async () => {
    if (!archive || busy || previewReadOnly || disabled) return;
    setBusy(true);
    setMessage("");

    const uploadedPaths: string[] = [];
    let catalogSaved = false;
    try {
      const files = await unzipArchive(archive, locale);
      const csvEntry = [...files.entries()].find(([name]) =>
        name.endsWith("bitaco_products_catalog.csv"),
      );
      if (!csvEntry) throw new Error(ta("bulkMissingCsv"));

      const rows = parseCsv(new TextDecoder("utf-8").decode(csvEntry[1]), locale);
      const missing = rows.filter((product) => !files.has(product.image_filename));
      if (missing.length) {
        throw new Error(
          ta("bulkMissingImages", {
            names: missing
              .slice(0, 3)
              .map((item) => item.name_badini)
              .join(", "),
          }),
        );
      }
      const provisionalProducts = rows.filter((product) => product.review_note.trim());
      if (provisionalProducts.length) {
        setMessage(ta("bulkProvisionalWarning", { count: provisionalProducts.length }));
      }

      const categoryIds = [...new Set(rows.map((product) => product.category_id))];
      const categoryNames = new Map<string, string>();
      for (const product of rows)
        categoryNames.set(product.category_id, product.category_name_badini);

      const categoryPayload = [...categoryNames.entries()].map(([id, name]) => ({
        id,
        name,
        description: "",
        image: "",
        sortOrder: CATEGORY_ORDER[id] ?? 100,
        isActive: true,
      }));

      const imagePathById = new Map<string, string>();

      for (let start = 0; start < rows.length; start += 4) {
        const batch = rows.slice(start, start + 4);
        const uploadResults = await Promise.allSettled(
          batch.map(async (product) => {
            const imageBytes = files.get(product.image_filename);
            if (!imageBytes) {
              throw new Error(ta("bulkImageNotFound", { filename: product.image_filename }));
            }
            const sourceImage = new Blob(
              [
                imageBytes.buffer.slice(
                  imageBytes.byteOffset,
                  imageBytes.byteOffset + imageBytes.byteLength,
                ) as ArrayBuffer,
              ],
              { type: "image/webp" },
            );
            const processed = await normalizeProductImage(sourceImage);
            const uploaded = await uploadAdminImage({
              blob: processed.blob,
              folder: "products/imported",
              filename: `${product.id}-${crypto.randomUUID().slice(0, 8)}`,
              extension: processed.extension,
            });
            uploadedPaths.push(uploaded.key);
            imagePathById.set(product.id, uploaded.key);
          }),
        );
        const failedUpload = uploadResults.find(
          (result): result is PromiseRejectedResult => result.status === "rejected",
        );
        if (failedUpload) throw failedUpload.reason;
      }

      const categoryPosition = new Map(categoryIds.map((id) => [id, CATEGORY_ORDER[id] ?? 100]));
      const categoryCounters = new Map<string, number>();
      const productPayload = rows.map((product) => {
        const nextPosition = (categoryCounters.get(product.category_id) ?? 0) + 1;
        categoryCounters.set(product.category_id, nextPosition);
        return {
          id: product.id,
          categoryId: product.category_id,
          name: product.name_badini,
          unit: product.unit,
          priceIqd: product.price_iqd,
          originalPriceIqd: null,
          description: "",
          image: imagePathById.get(product.id) ?? "",
          available: true,
          stockQuantity: null,
          featured: false,
          sortOrder: (categoryPosition.get(product.category_id) ?? 100) * 100 + nextPosition,
        };
      });

      await bulkImportCatalog({
        data: {
          categories: categoryPayload,
          products: productPayload,
        },
      });
      catalogSaved = true;

      const successMessage = `${ta("bulkSuccess", {
        count: rows.length,
        categories: categoryPayload.length,
      })}${
        provisionalProducts.length
          ? ta("bulkSuccessProvisional", { count: provisionalProducts.length })
          : ""
      }`;
      setMessage(successMessage);
      toast.success(successMessage);
      setArchive(null);
      try {
        await onImported();
      } catch {
        setMessage(`${successMessage}${ta("bulkRefreshHint")}`);
      }
    } catch (error) {
      if (!catalogSaved && uploadedPaths.length) {
        await deleteR2ImageObjects({ data: { keys: uploadedPaths } }).catch(() => undefined);
      }
      const errorMessage = error instanceof Error ? error.message : ta("bulkFailed");
      setMessage(catalogSaved ? ta("bulkSavedRefreshError") : errorMessage);
      toast.error(errorMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <Archive className="h-5 w-5 text-primary" />
            {ta("bulkTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{ta("bulkSubtitle")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
          <CheckCircle2 className="h-4 w-4" />
          {ta("bulkKeepExisting")}
        </div>
      </div>

      {previewReadOnly && (
        <p className="mt-3 text-sm text-amber-700">{ta("bulkDisabledPreview")}</p>
      )}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="file"
          accept=".zip,application/zip"
          disabled={busy || previewReadOnly || disabled}
          onChange={(event) => setArchive(event.target.files?.[0] ?? null)}
          className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
          aria-label={ta("bulkFileInputLabel")}
        />
        <Button
          type="button"
          onClick={() => void importCatalog()}
          disabled={!archive || busy || previewReadOnly || disabled}
        >
          {busy ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {busy ? ta("bulkImporting") : ta("bulkImportButton")}
        </Button>
      </div>

      {archive && (
        <p className="mt-2 text-xs text-muted-foreground">
          {ta("bulkSelected", { name: archive.name, size: (archive.size / 1024).toFixed(0) })}
        </p>
      )}
      {message && (
        <p role="status" className="mt-3 rounded-md bg-muted px-3 py-2 text-sm text-foreground">
          {message}
        </p>
      )}
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{ta("bulkFooterNote")}</p>
    </section>
  );
}
