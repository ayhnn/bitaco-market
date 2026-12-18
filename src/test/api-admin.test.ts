import { describe, expect, it } from "vitest";
import server from "@/server";
import type { Product } from "@/data/products";
import { createAdminToken } from "@/lib/admin-auth.server";
import { invalidateCatalogCache } from "@/lib/catalog-cache.server";
import { searchCatalogFallback } from "@/lib/catalog-search.server";
import { getD1, getR2 } from "@/lib/cloudflare.server";
import { getLowStockProducts } from "@/lib/low-stock";
import type { StoreOrder } from "@/lib/orders";
import { computeSalesAnalytics, extractNeighborhoodLabel } from "@/lib/sales-analytics";

function makeWebpBytes(): Uint8Array {
  return new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
}

function buildMultipartRequest(
  url: string,
  parts: Array<
    | { name: string; value: string }
    | { name: string; filename: string; contentType: string; bytes: Uint8Array }
  >,
  headers: Record<string, string> = {},
): Request {
  const boundary = `----bitacotest${Math.random().toString(16).slice(2)}`;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];

  for (const part of parts) {
    if ("value" in part) {
      chunks.push(
        encoder.encode(
          `--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"\r\n\r\n${part.value}\r\n`,
        ),
      );
    } else {
      chunks.push(
        encoder.encode(
          `--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"; filename="${part.filename}"\r\nContent-Type: ${part.contentType}\r\n\r\n`,
        ),
      );
      chunks.push(part.bytes);
      chunks.push(encoder.encode("\r\n"));
    }
  }
  chunks.push(encoder.encode(`--${boundary}--\r\n`));

  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const body = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": `multipart/form-data; boundary=${boundary}`,
      ...headers,
    },
    body,
  });
}

function makeSampleOrder(id: string, overrides: Partial<StoreOrder> = {}): StoreOrder {
  const nowIso = new Date().toISOString();
  return {
    id,
    orderCode: "4100",
    customerName: "Dara Ali",
    phoneNumber: "+964 750 123 4567",
    deliveryAddress: "Masike, near mosque, Duhok",
    items: [
      {
        productId: "veg-tomatoes",
        name: "Duhok Mountain Tomatoes",
        unit: "1 kg",
        priceIqd: 1500,
        quantity: 2,
      },
    ],
    itemsCount: 2,
    subtotalIqd: 3000,
    deliveryFeeIqd: 2500,
    totalIqd: 5500,
    status: "confirmed",
    source: "whatsapp",
    notes: "",
    createdAt: nowIso,
    updatedAt: nowIso,
    ...overrides,
  };
}

describe("API routes, admin helpers, analytics, and multilingual search", () => {
  it("handles /api/orders/whatsapp creation, validation, atomic stock deduction, and idempotency", async () => {
    const malformed = await server.fetch(
      new Request("https://bitaco.test/api/orders/whatsapp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{bad-json",
      }),
      {},
      {},
    );
    expect(malformed.status).toBe(400);

    const unknownProduct = await server.fetch(
      new Request("https://bitaco.test/api/orders/whatsapp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: `ORD-UNK-${Date.now()}`,
          orderCode: "1234",
          customerName: "Test Customer",
          phoneNumber: "0750 111 2233",
          deliveryAddress: "Malta, Duhok",
          items: [{ productId: "non-existent-item-xyz", quantity: 1 }],
        }),
      }),
      {},
      {},
    );
    expect(unknownProduct.status).toBe(400);

    const db = await getD1();
    const targetId = "veg-tomatoes";
    const before = await db
      .prepare("SELECT stock_quantity, price_iqd, variants_json FROM products WHERE id = ?")
      .bind(targetId)
      .first<{ stock_quantity: number | null; price_iqd: number; variants_json: string | null }>();
    expect(before).not.toBeNull();

    const orderId = `ORD-INT-${Date.now()}`;
    try {
      await db.prepare("UPDATE products SET stock_quantity = 14 WHERE id = ?").bind(targetId).run();

      const payload = {
        id: orderId,
        orderCode: "8891",
        customerName: "Zozan Hasan",
        phoneNumber: "+964 750 444 5566",
        deliveryAddress: "KRO Road, Building 7, Duhok",
        items: [{ productId: targetId, quantity: 3 }],
      };

      const firstRes = await server.fetch(
        new Request("https://bitaco.test/api/orders/whatsapp", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }),
        {},
        {},
      );
      expect(firstRes.status).toBe(200);
      const firstBody = (await firstRes.json()) as {
        ok: boolean;
        orderId: string;
        deducted: boolean;
      };
      expect(firstBody).toEqual({ ok: true, orderId, deducted: true });

      const afterFirstStock = await db
        .prepare("SELECT stock_quantity FROM products WHERE id = ?")
        .bind(targetId)
        .first<{ stock_quantity: number | null }>();
      expect(afterFirstStock?.stock_quantity).toBe(11);

      const savedOrder = await db
        .prepare("SELECT id, subtotal_iqd, customer_name FROM orders WHERE id = ?")
        .bind(orderId)
        .first<{ id: string; subtotal_iqd: number; customer_name: string }>();
      expect(savedOrder?.id).toBe(orderId);
      expect(savedOrder?.customer_name).toBe("Zozan Hasan");
      expect(Number(savedOrder?.subtotal_iqd)).toBe(Number(before!.price_iqd) * 3);

      // Re-submitting same order id must be idempotent for stock deduction.
      const repeatRes = await server.fetch(
        new Request("https://bitaco.test/api/orders/whatsapp", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }),
        {},
        {},
      );
      expect(repeatRes.status).toBe(200);
      const repeatBody = (await repeatRes.json()) as {
        ok: boolean;
        orderId: string;
        deducted: boolean;
      };
      expect(repeatBody).toEqual({ ok: true, orderId, deducted: false });

      const afterRepeatStock = await db
        .prepare("SELECT stock_quantity FROM products WHERE id = ?")
        .bind(targetId)
        .first<{ stock_quantity: number | null }>();
      expect(afterRepeatStock?.stock_quantity).toBe(11);
    } finally {
      await db
        .prepare("UPDATE products SET stock_quantity = ?, variants_json = ? WHERE id = ?")
        .bind(before?.stock_quantity ?? null, before?.variants_json ?? "[]", targetId)
        .run();
      await db.prepare("DELETE FROM orders WHERE id = ?").bind(orderId).run();
      await db
        .prepare("DELETE FROM order_stock_deductions WHERE order_key = ?")
        .bind(orderId)
        .run();
      await invalidateCatalogCache();
    }
  });

  it("enforces admin auth + magic bytes on /api/admin/upload and serves ?w=360 thumbnails with fallback", async () => {
    const unauthRes = await server.fetch(
      buildMultipartRequest("https://bitaco.test/api/admin/upload", [
        {
          name: "file",
          filename: "test.webp",
          contentType: "image/webp",
          bytes: makeWebpBytes(),
        },
      ]),
      {},
      {},
    );
    expect(unauthRes.status).toBe(401);

    const token = await createAdminToken("admin@bitacomarket.iq");

    const spoofedRes = await server.fetch(
      buildMultipartRequest(
        "https://bitaco.test/api/admin/upload",
        [
          {
            name: "file",
            filename: "evil.webp",
            contentType: "image/webp",
            bytes: new TextEncoder().encode("<svg><script>alert(1)</script></svg>"),
          },
        ],
        { authorization: `Bearer ${token}` },
      ),
      {},
      {},
    );
    expect(spoofedRes.status).toBe(415);

    const uniqueName = `test-upload-${Date.now()}`;
    const validBytes = makeWebpBytes();
    const uploadRes = await server.fetch(
      buildMultipartRequest(
        "https://bitaco.test/api/admin/upload",
        [
          {
            name: "file",
            filename: `${uniqueName}.webp`,
            contentType: "image/webp",
            bytes: validBytes,
          },
          {
            name: "thumb",
            filename: `${uniqueName}-360.webp`,
            contentType: "image/webp",
            bytes: validBytes,
          },
          { name: "folder", value: "products" },
          { name: "filename", value: uniqueName },
        ],
        { authorization: `Bearer ${token}` },
      ),
      {},
      {},
    );
    expect(uploadRes.status).toBe(201);
    const uploaded = (await uploadRes.json()) as { key: string; url: string; hasThumb: boolean };
    expect(uploaded.key).toBe(`products/${uniqueName}.webp`);
    expect(uploaded.hasThumb).toBe(true);

    const noThumbName = `${uniqueName}-nothumb`;
    const noThumbUploadRes = await server.fetch(
      buildMultipartRequest(
        "https://bitaco.test/api/admin/upload",
        [
          {
            name: "file",
            filename: `${noThumbName}.webp`,
            contentType: "image/webp",
            bytes: validBytes,
          },
          { name: "folder", value: "products" },
          { name: "filename", value: noThumbName },
        ],
        { authorization: `Bearer ${token}` },
      ),
      {},
      {},
    );
    expect(noThumbUploadRes.status).toBe(201);
    const uploadedNoThumb = (await noThumbUploadRes.json()) as {
      key: string;
      hasThumb: boolean;
    };
    expect(uploadedNoThumb.hasThumb).toBe(false);

    try {
      const thumbGet = await server.fetch(
        new Request(`https://bitaco.test/api/images/${uploaded.key}?w=360`),
        {},
        {},
      );
      expect(thumbGet.status).toBe(200);
      expect(thumbGet.headers.get("x-image-variant")).toBe("thumb-360");

      const thumbHead = await server.fetch(
        new Request(`https://bitaco.test/api/images/${uploaded.key}?w=360`, { method: "HEAD" }),
        {},
        {},
      );
      expect(thumbHead.status).toBe(200);
      expect(thumbHead.headers.get("x-image-variant")).toBe("thumb-360");

      const originalGet = await server.fetch(
        new Request(`https://bitaco.test/api/images/${uploaded.key}`),
        {},
        {},
      );
      expect(originalGet.status).toBe(200);
      expect(originalGet.headers.get("x-image-variant")).toBeNull();

      // Missing thumb falls back transparently to original image.
      const fallbackGet = await server.fetch(
        new Request(`https://bitaco.test/api/images/${uploadedNoThumb.key}?w=360`),
        {},
        {},
      );
      expect(fallbackGet.status).toBe(200);
      expect(fallbackGet.headers.get("x-image-variant")).toBeNull();
    } finally {
      const bucket = await getR2();
      await bucket.delete([uploaded.key, `thumbs/360/${uploaded.key}`, uploadedNoThumb.key]);
    }
  });

  it("identifies and sorts critical low-stock products by lowest stock first", () => {
    const base: Product = {
      id: "base",
      categoryId: "fresh-produce",
      category: "Fresh Produce",
      name: "Base Item",
      unit: "1 pcs",
      priceIqd: 1000,
      description: "",
      image: "",
      available: true,
      stockQuantity: 10,
      featured: false,
      sortOrder: 10,
    };

    const items: Product[] = [
      { ...base, id: "unlimited", name: "Unlimited", stockQuantity: null },
      { ...base, id: "healthy", name: "Healthy", stockQuantity: 12 },
      { ...base, id: "low-5", name: "Bread", stockQuantity: 5 },
      { ...base, id: "low-2", name: "Milk", stockQuantity: 2 },
      { ...base, id: "out-0", name: "Eggs", stockQuantity: 0, available: false },
    ];

    const critical5 = getLowStockProducts(items, 5);
    expect(critical5.map((p) => p.id)).toEqual(["out-0", "low-2", "low-5"]);

    const critical2 = getLowStockProducts(items, 2);
    expect(critical2.map((p) => p.id)).toEqual(["out-0", "low-2"]);
  });

  it("computes today and 7-day revenue, top 10 products, and busiest neighborhoods", () => {
    expect(extractNeighborhoodLabel("KRO Road, Building 4, Duhok")).toBe("KRO Road");
    expect(extractNeighborhoodLabel("ماسیكێ، نزیك مزگەفتێ، دهۆك")).toBe("ماسیكێ");
    expect(extractNeighborhoodLabel("   ")).toBe("Other");

    const now = new Date("2026-06-15T12:00:00.000Z");
    const todayIso = "2026-06-15T09:30:00.000Z";
    const threeDaysAgoIso = "2026-06-12T10:00:00.000Z";
    const twentyDaysAgoIso = "2026-05-26T10:00:00.000Z";

    // Create 12 distinct products across orders to verify Top 10 cap
    const bulkItems = Array.from({ length: 12 }, (_, idx) => ({
      productId: `prod-${idx + 1}`,
      name: `Product ${idx + 1}`,
      unit: "1 pcs",
      priceIqd: (idx + 1) * 1000,
      quantity: 1,
    }));

    const orders: StoreOrder[] = [
      makeSampleOrder("ord-1", {
        createdAt: todayIso,
        totalIqd: 10000,
        deliveryAddress: "Masike, near park, Duhok",
        items: bulkItems.slice(0, 6),
      }),
      makeSampleOrder("ord-2", {
        createdAt: todayIso,
        totalIqd: 15000,
        deliveryAddress: "Masike, Street 4, Duhok",
        items: bulkItems.slice(6, 12),
      }),
      makeSampleOrder("ord-3", {
        createdAt: threeDaysAgoIso,
        totalIqd: 20000,
        deliveryAddress: "Malta, Building 2, Duhok",
        items: [bulkItems[11]!],
      }),
      makeSampleOrder("ord-4-cancelled", {
        createdAt: todayIso,
        status: "cancelled",
        totalIqd: 99000,
        deliveryAddress: "Cancelled Zone, Duhok",
      }),
      makeSampleOrder("ord-5-old", {
        createdAt: twentyDaysAgoIso,
        totalIqd: 30000,
        deliveryAddress: "Zerka, Duhok",
      }),
    ];

    const summary = computeSalesAnalytics(orders, orders, "en", now);
    expect(summary.todayRevenueIqd).toBe(25000);
    expect(summary.todayOrdersCount).toBe(2);
    expect(summary.sevenDayRevenueIqd).toBe(45000);
    expect(summary.sevenDayOrdersCount).toBe(3);
    expect(summary.topProducts).toHaveLength(10);
    expect(summary.topProducts[0]?.productId).toBe("prod-12");
    expect(summary.topNeighborhoods[0]).toEqual({
      neighborhood: "Masike",
      orderCount: 2,
      revenueIqd: 25000,
    });
    expect(summary.topNeighborhoods.some((n) => n.neighborhood === "Cancelled Zone")).toBe(false);
  });

  it("returns ranked typo-tolerant and Kurdish/Arabic multilingual search matches from D1", async () => {
    const db = await getD1();
    const categoryNames = new Map([["fresh-produce", "Fruits, Vegetables & Greens"]]);

    const typoResult = await searchCatalogFallback({
      db,
      query: "tomatoe",
      categoryNames,
      sortBy: "featured",
      limit: 12,
      offset: 0,
    });
    expect(typoResult.products.length).toBeGreaterThan(0);

    const arabicResult = await searchCatalogFallback({
      db,
      query: "طماطم",
      categoryNames,
      sortBy: "featured",
      limit: 12,
      offset: 0,
    });
    expect(arabicResult.products.length).toBeGreaterThan(0);

    const kurdishResult = await searchCatalogFallback({
      db,
      query: "تەماتە",
      categoryNames,
      sortBy: "featured",
      limit: 12,
      offset: 0,
    });
    expect(kurdishResult.products.length).toBeGreaterThan(0);
  });
});
