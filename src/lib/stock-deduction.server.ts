import type { D1Database, D1PreparedStatement } from "@/lib/cloudflare.server";
import {
  computeDeductedProductStock,
  type DeductOrderStockInput,
  type OrderStockLine,
} from "@/lib/stock-deduction";

interface D1ProductStockRow {
  id: string;
  stock_quantity: number | null;
  variants_json: string | null;
}

export interface DeductOrderStockResult {
  ok: boolean;
  deducted: boolean;
  alreadyProcessed: boolean;
  updatedCount: number;
}

export async function deductOrderStockInDb(
  db: D1Database,
  input: DeductOrderStockInput,
): Promise<DeductOrderStockResult> {
  const claimResult = await db
    .prepare(
      "INSERT OR IGNORE INTO order_stock_deductions (order_key, order_code, items_json) VALUES (?, ?, ?)",
    )
    .bind(input.orderKey, input.orderCode, JSON.stringify(input.items))
    .run();

  if (!claimResult.meta.changes || claimResult.meta.changes === 0) {
    return {
      ok: true,
      deducted: false,
      alreadyProcessed: true,
      updatedCount: 0,
    };
  }

  try {
    const linesByProduct = new Map<string, OrderStockLine[]>();
    for (const item of input.items) {
      const list = linesByProduct.get(item.productId) ?? [];
      list.push(item);
      linesByProduct.set(item.productId, list);
    }

    const productIds = Array.from(linesByProduct.keys());
    if (productIds.length === 0) {
      return { ok: true, deducted: false, alreadyProcessed: false, updatedCount: 0 };
    }

    const placeholders = productIds.map(() => "?").join(", ");
    const rowsRes = await db
      .prepare(
        `SELECT id, stock_quantity, variants_json FROM products WHERE id IN (${placeholders})`,
      )
      .bind(...productIds)
      .all<D1ProductStockRow>();

    const statements: D1PreparedStatement[] = [];
    for (const row of rowsRes.results) {
      const productLines = linesByProduct.get(row.id);
      if (!productLines || productLines.length === 0) continue;

      const updated = computeDeductedProductStock(
        {
          stockQuantity:
            row.stock_quantity === null || row.stock_quantity === undefined
              ? null
              : Number(row.stock_quantity),
          variantsJson: row.variants_json,
        },
        productLines,
      );

      if (!updated.changed) continue;

      statements.push(
        db
          .prepare(
            "UPDATE products SET stock_quantity = ?, variants_json = ?, updated_at = datetime('now') WHERE id = ?",
          )
          .bind(updated.stockQuantity, JSON.stringify(updated.variants), row.id),
      );
    }

    if (statements.length > 0) {
      await db.batch(statements);
    }

    return {
      ok: true,
      deducted: statements.length > 0,
      alreadyProcessed: false,
      updatedCount: statements.length,
    };
  } catch (error) {
    await db
      .prepare("DELETE FROM order_stock_deductions WHERE order_key = ?")
      .bind(input.orderKey)
      .run()
      .catch(() => {
        // Best-effort rollback of deduction claim on failure.
      });
    throw error;
  }
}
