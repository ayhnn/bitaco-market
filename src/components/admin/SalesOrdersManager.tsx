import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatIqd, type Product } from "@/data/products";
import {
  createManualOrder,
  deleteOrder,
  getAdminOrders,
  updateOrderStatus,
} from "@/lib/admin.functions";
import { useAdminI18n } from "@/lib/admin-i18n";
import { localizeProductName, useI18n } from "@/lib/i18n";
import type { OrderStatus, StoreOrder } from "@/lib/orders";

import { computeSalesAnalytics, parseSqliteDate } from "@/lib/sales-analytics";

interface CatalogOverviewStats {
  totalProducts: number;
  discountedCount: number;
  lowStockCount: number;
  categoriesCount: number;
  onOpenProducts: () => void;
  onOpenDiscounts: () => void;
  onOpenAlerts: () => void;
  onOpenCategories: () => void;
}

interface SalesOrdersManagerProps {
  products: Product[];
  disabled?: boolean;
  previewReadOnly?: boolean;
  overviewStats?: CatalogOverviewStats;
}

type DateRange = "today" | "7d" | "30d" | "all";
type StatusFilter = "all" | OrderStatus;

function getStatusBadgeClasses(status: OrderStatus): string {
  if (status === "delivered") return "bg-emerald-100 text-emerald-900";
  if (status === "confirmed") return "bg-blue-100 text-blue-900";
  if (status === "cancelled") return "bg-rose-100 text-rose-900";
  return "bg-amber-100 text-amber-900";
}

export function SalesOrdersManager({
  products,
  disabled = false,
  previewReadOnly = false,
  overviewStats,
}: SalesOrdersManagerProps) {
  const { locale, ta } = useAdminI18n();
  const { t } = useI18n();

  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [range, setRange] = useState<DateRange>("30d");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StoreOrder | null>(null);

  // Manual order drawer state
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCustomerName, setManualCustomerName] = useState("");
  const [manualPhoneNumber, setManualPhoneNumber] = useState("");
  const [manualAddress, setManualAddress] = useState("");
  const [manualDeliveryFee, setManualDeliveryFee] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [manualStatus, setManualStatus] = useState<OrderStatus>("confirmed");
  const [manualProductSearch, setManualProductSearch] = useState("");
  const [manualLines, setManualLines] = useState<Array<{ product: Product; quantity: number }>>([]);
  const [creatingManual, setCreatingManual] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminOrders({ data: { limit: 300 } });
      setOrders(res.orders);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setLoading(false);
    }
  }, [ta]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const ordersInRange = useMemo(() => {
    if (range === "all") return orders;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const cutoff =
      range === "today"
        ? startOfToday
        : range === "7d"
          ? now.getTime() - 7 * 24 * 60 * 60 * 1000
          : now.getTime() - 30 * 24 * 60 * 60 * 1000;

    return orders.filter((order) => parseSqliteDate(order.createdAt).getTime() >= cutoff);
  }, [orders, range]);

  const analytics = useMemo(
    () => computeSalesAnalytics(orders, ordersInRange, locale),
    [orders, ordersInRange, locale],
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ordersInRange.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderCode.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.phoneNumber.toLowerCase().includes(q) ||
        order.deliveryAddress.toLowerCase().includes(q)
      );
    });
  }, [ordersInRange, statusFilter, searchQuery]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    if (disabled || previewReadOnly) return;
    setBusyId(orderId);
    try {
      await updateOrderStatus({ data: { id: orderId, status: nextStatus } });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
      toast.success(ta("salesStatusUpdated"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOrder = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    if (!target || previewReadOnly) return;
    setBusyId(target.id);
    try {
      await deleteOrder({ data: { id: target.id } });
      setOrders((prev) => prev.filter((o) => o.id !== target.id));
      toast.success(ta("salesOrderDeleted"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setBusyId(null);
    }
  };

  const manualProductSuggestions = useMemo(() => {
    const q = manualProductSearch.trim().toLowerCase();
    if (!q) return [];
    const results: Product[] = [];
    for (const p of products) {
      const loc = localizeProductName(p.id, p.name, locale).toLowerCase();
      if (p.name.toLowerCase().includes(q) || loc.includes(q)) {
        results.push(p);
        if (results.length >= 8) break;
      }
    }
    return results;
  }, [products, manualProductSearch, locale]);

  const handleAddManualProduct = (product: Product) => {
    setManualLines((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setManualProductSearch("");
  };

  const manualSubtotal = manualLines.reduce(
    (sum, line) => sum + line.product.priceIqd * line.quantity,
    0,
  );
  const manualFeeNum = manualDeliveryFee.trim() ? Math.max(0, Number(manualDeliveryFee) || 0) : 0;

  const handleCreateManualOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (creatingManual || previewReadOnly || manualLines.length === 0) return;
    setCreatingManual(true);
    try {
      await createManualOrder({
        data: {
          customerName: manualCustomerName.trim(),
          phoneNumber: manualPhoneNumber.trim(),
          deliveryAddress: manualAddress.trim(),
          items: manualLines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          deliveryFeeIqd: manualDeliveryFee.trim() ? manualFeeNum : null,
          status: manualStatus,
          notes: manualNotes.trim(),
        },
      });
      toast.success(ta("salesOrderCreated"));
      setManualOpen(false);
      setManualCustomerName("");
      setManualPhoneNumber("");
      setManualAddress("");
      setManualDeliveryFee("");
      setManualNotes("");
      setManualLines([]);
      await loadOrders();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setCreatingManual(false);
    }
  };

  const getStatusLabel = (status: OrderStatus): string => {
    if (status === "confirmed") return ta("salesStatusConfirmed");
    if (status === "delivered") return ta("salesStatusDelivered");
    if (status === "cancelled") return ta("salesStatusCancelled");
    return ta("salesStatusPending");
  };

  return (
    <div className="space-y-4">
      {overviewStats && (
        <section
          aria-label={ta("catalogOverviewTitle")}
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3"
        >
          <button
            type="button"
            onClick={overviewStats.onOpenProducts}
            className="rounded-xl border border-border bg-card p-3.5 text-start transition-colors hover:border-primary/40 sm:p-4"
          >
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              {ta("statProducts")}
            </p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground sm:text-2xl">
              {overviewStats.totalProducts}
            </p>
          </button>
          <button
            type="button"
            onClick={overviewStats.onOpenDiscounts}
            className="rounded-xl border border-border bg-card p-3.5 text-start transition-colors hover:border-primary/40 sm:p-4"
          >
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              {ta("statDiscounted")}
            </p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-primary sm:text-2xl">
              {overviewStats.discountedCount}
            </p>
          </button>
          <button
            type="button"
            onClick={overviewStats.onOpenAlerts}
            className="rounded-xl border border-border bg-card p-3.5 text-start transition-colors hover:border-primary/40 sm:p-4"
          >
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              {ta("statLowStock")}
            </p>
            <p
              className={`mt-1 text-xl font-extrabold tabular-nums sm:text-2xl ${
                overviewStats.lowStockCount > 0 ? "text-amber-700" : "text-foreground"
              }`}
            >
              {overviewStats.lowStockCount}
            </p>
          </button>
          <button
            type="button"
            onClick={overviewStats.onOpenCategories}
            className="rounded-xl border border-border bg-card p-3.5 text-start transition-colors hover:border-primary/40 sm:p-4"
          >
            <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
              {ta("statCategories")}
            </p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-foreground sm:text-2xl">
              {overviewStats.categoriesCount}
            </p>
          </button>
        </section>
      )}

      {/* Header + Actions + Date Range */}
      <section className="rounded-xl border border-border bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
              <BarChart3 className="h-4 w-4 text-primary" />
              {ta("salesTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{ta("salesSubtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => void loadOrders()}
              className="min-h-11 flex-1 sm:flex-initial"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {ta("salesRefresh")}
            </Button>
            <Button
              type="button"
              disabled={disabled || previewReadOnly}
              onClick={() => setManualOpen(true)}
              className="min-h-11 flex-1 sm:flex-initial"
            >
              <Plus className="h-4 w-4" />
              {ta("salesAddOrder")}
            </Button>
          </div>
        </div>

        {/* Date range selector */}
        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ["today", ta("salesRangeToday")],
              ["7d", ta("salesRange7d")],
              ["30d", ta("salesRange30d")],
              ["all", ta("salesRangeAll")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`min-h-10 shrink-0 rounded-lg px-3.5 text-xs font-bold transition-colors ${
                range === key
                  ? "bg-primary text-white"
                  : "bg-muted/70 text-foreground hover:bg-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Daily & Weekly Revenue Summary + Range KPIs */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-emerald-900">
                {ta("salesTodayRevenueLabel")}
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-emerald-950 tabular-nums sm:text-xl">
                {formatIqd(analytics.todayRevenueIqd, locale)}{" "}
                <span className="text-xs font-semibold">{t("currencyIqd")}</span>
              </p>
            </div>
            <span className="rounded-lg bg-white/90 px-2.5 py-1 text-xs font-bold text-emerald-900 tabular-nums">
              {ta("salesOrdersShort", { count: analytics.todayOrdersCount })}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-foreground">{ta("sales7dRevenueLabel")}</p>
              <p className="mt-0.5 text-lg font-extrabold text-primary tabular-nums sm:text-xl">
                {formatIqd(analytics.sevenDayRevenueIqd, locale)}{" "}
                <span className="text-xs font-semibold">{t("currencyIqd")}</span>
              </p>
            </div>
            <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-foreground tabular-nums">
              {ta("salesOrdersShort", { count: analytics.sevenDayOrdersCount })}
            </span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs font-medium text-muted-foreground">{ta("salesRevenueLabel")}</p>
            <p className="mt-1 text-lg font-extrabold text-primary tabular-nums sm:text-xl">
              {formatIqd(analytics.revenueIqd, locale)}{" "}
              <span className="text-xs font-semibold">{t("currencyIqd")}</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs font-medium text-muted-foreground">{ta("salesOrdersLabel")}</p>
            <p className="mt-1 text-lg font-extrabold text-foreground tabular-nums sm:text-xl">
              {analytics.totalOrders}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs font-medium text-muted-foreground">{ta("salesAvgOrderLabel")}</p>
            <p className="mt-1 text-lg font-extrabold text-foreground tabular-nums sm:text-xl">
              {formatIqd(analytics.avgOrderIqd, locale)}{" "}
              <span className="text-xs font-semibold">{t("currencyIqd")}</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-xs font-medium text-muted-foreground">{ta("salesPendingLabel")}</p>
            <p className="mt-1 text-lg font-extrabold text-amber-700 tabular-nums sm:text-xl">
              {analytics.pendingCount}
            </p>
          </div>
        </div>
      </section>

      {/* 7-Day Revenue Bar Chart + Busiest Neighborhoods + Top 10 Products */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="rounded-xl border border-border bg-white p-4 sm:p-5">
            <h3 className="text-sm font-bold text-foreground">{ta("salesDailyChartTitle")}</h3>
            <div className="mt-4 flex h-36 items-end gap-2">
              {analytics.dayBuckets.map((bucket) => {
                const heightPct =
                  bucket.revenue > 0
                    ? Math.max(10, Math.round((bucket.revenue / analytics.maxDayRevenue) * 100))
                    : 4;
                return (
                  <div key={bucket.key} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] font-semibold text-muted-foreground tabular-nums">
                      {bucket.count > 0 ? `${bucket.count}` : ""}
                    </span>
                    <div className="flex h-24 w-full items-end">
                      <div
                        title={`${formatIqd(bucket.revenue, locale)} ${t("currencyIqd")}`}
                        className={`w-full rounded-t-md transition-all ${
                          bucket.revenue > 0 ? "bg-primary" : "bg-muted"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {bucket.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-white p-4 sm:p-5">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <MapPin className="h-4 w-4 text-primary" />
              {ta("salesTopNeighborhoodsTitle")}
            </h3>
            {analytics.topNeighborhoods.length === 0 ? (
              <p className="mt-5 text-center text-xs text-muted-foreground">{ta("salesEmpty")}</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {analytics.topNeighborhoods.map((area, idx) => {
                  const maxAreaOrders = analytics.topNeighborhoods[0]?.orderCount || 1;
                  const barPct = Math.max(12, Math.round((area.orderCount / maxAreaOrders) * 100));
                  return (
                    <div key={`${area.neighborhood}-${idx}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-foreground">
                          {idx + 1}. {area.neighborhood}
                        </span>
                        <span className="shrink-0 text-muted-foreground tabular-nums">
                          <strong className="text-foreground">
                            {ta("salesNeighborhoodOrders", { count: area.orderCount })}
                          </strong>{" "}
                          · {formatIqd(area.revenueIqd, locale)} {t("currencyIqd")}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary/80"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <section className="rounded-xl border border-border bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">{ta("salesTopProductsTitle")}</h3>
            <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-bold text-primary">
              {ta("salesTopProductsCountHint")}
            </span>
          </div>
          {analytics.topProducts.length === 0 ? (
            <p className="mt-6 text-center text-xs text-muted-foreground">{ta("salesEmpty")}</p>
          ) : (
            <div className="mt-3 divide-y divide-border">
              {analytics.topProducts.map((item, idx) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-secondary text-[11px] font-bold text-primary">
                      {idx + 1}
                    </span>
                    <span className="truncate text-xs font-semibold text-foreground sm:text-sm">
                      {localizeProductName(item.productId, item.name, locale)}
                    </span>
                  </div>
                  <div className="shrink-0 text-end text-xs tabular-nums">
                    <span className="font-bold text-foreground">
                      {formatIqd(item.revenue, locale)} {t("currencyIqd")}
                    </span>
                    <span className="ms-1.5 text-muted-foreground">×{item.quantity}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Orders Pipeline List */}
      <section className="rounded-xl border border-border bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={ta("searchPlaceholder")}
              className="h-11 ps-9"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                ["all", ta("salesStatusAll")],
                ["pending", ta("salesStatusPending")],
                ["confirmed", ta("salesStatusConfirmed")],
                ["delivered", ta("salesStatusDelivered")],
                ["cancelled", ta("salesStatusCancelled")],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`min-h-10 shrink-0 rounded-lg px-3 text-xs font-semibold ${
                  statusFilter === key
                    ? "bg-foreground text-background"
                    : "border border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <ShoppingBag className="mx-auto h-7 w-7 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">{ta("salesEmpty")}</p>
            </div>
          ) : (
            filteredOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-border bg-background p-3.5 sm:p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        #{order.orderCode}
                      </span>
                      <span className="text-sm font-bold text-foreground">
                        {order.customerName}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${getStatusBadgeClasses(order.status)}`}
                      >
                        {getStatusLabel(order.status)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {order.source === "manual"
                          ? ta("salesSourceManual")
                          : ta("salesSourceWhatsapp")}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <a
                        href={`tel:${order.phoneNumber}`}
                        className="inline-flex items-center gap-1 hover:text-primary"
                        dir="ltr"
                      >
                        <Phone className="h-3 w-3" />
                        {order.phoneNumber}
                      </a>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {order.deliveryAddress}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3 w-3" />
                        {parseSqliteDate(order.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="text-end tabular-nums">
                    <p className="text-base font-extrabold text-foreground">
                      {formatIqd(order.totalIqd, locale)} {t("currencyIqd")}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{order.itemsCount} items</p>
                  </div>
                </div>

                {/* Line Items */}
                <div className="mt-3 rounded-lg border border-border/70 bg-white px-3 py-2 text-xs">
                  {order.items.map((line, i) => (
                    <div
                      key={`${order.id}-${line.productId}-${i}`}
                      className="flex items-center justify-between gap-2 py-1"
                    >
                      <span className="truncate text-foreground">
                        {line.quantity}× {localizeProductName(line.productId, line.name, locale)}{" "}
                        <span className="text-muted-foreground">({line.unit})</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-foreground">
                        {formatIqd(line.priceIqd * line.quantity, locale)} {t("currencyIqd")}
                      </span>
                    </div>
                  ))}
                  {order.notes && (
                    <p className="mt-1 border-t border-border/60 pt-1 text-[11px] text-muted-foreground">
                      {order.notes}
                    </p>
                  )}
                </div>

                {/* Quick Status & Delete Actions (44px touch targets) */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["pending", Clock, ta("salesStatusPending")],
                        ["confirmed", CheckCircle2, ta("salesStatusConfirmed")],
                        ["delivered", CheckCircle2, ta("salesStatusDelivered")],
                        ["cancelled", XCircle, ta("salesStatusCancelled")],
                      ] as const
                    ).map(([statusKey, Icon, label]) => (
                      <Button
                        key={statusKey}
                        type="button"
                        size="sm"
                        variant={order.status === statusKey ? "default" : "outline"}
                        disabled={busyId === order.id || disabled || previewReadOnly}
                        onClick={() => void handleStatusChange(order.id, statusKey)}
                        className="min-h-10 text-xs"
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </Button>
                    ))}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busyId === order.id || disabled || previewReadOnly}
                    onClick={() => setDeleteTarget(order)}
                    className="min-h-10 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Manual Order Sheet Drawer */}
      <Sheet open={manualOpen} onOpenChange={setManualOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{ta("salesManualTitle")}</SheetTitle>
            <SheetDescription>{ta("salesSubtitle")}</SheetDescription>
          </SheetHeader>
          <form onSubmit={(e) => void handleCreateManualOrder(e)} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="manual-customer">{ta("salesCustomerName")}</Label>
              <Input
                id="manual-customer"
                required
                value={manualCustomerName}
                onChange={(e) => setManualCustomerName(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="manual-phone">{ta("salesPhoneNumber")}</Label>
                <Input
                  id="manual-phone"
                  required
                  dir="ltr"
                  value={manualPhoneNumber}
                  onChange={(e) => setManualPhoneNumber(e.target.value)}
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-status">{ta("salesOrdersLabel")}</Label>
                <select
                  id="manual-status"
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value as OrderStatus)}
                  className="h-11 w-full rounded-md border border-input bg-white px-3 text-sm"
                >
                  <option value="pending">{ta("salesStatusPending")}</option>
                  <option value="confirmed">{ta("salesStatusConfirmed")}</option>
                  <option value="delivered">{ta("salesStatusDelivered")}</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-address">{ta("salesDeliveryAddress")}</Label>
              <Input
                id="manual-address"
                required
                value={manualAddress}
                onChange={(e) => setManualAddress(e.target.value)}
                className="h-11"
              />
            </div>

            {/* Product Picker */}
            <div className="space-y-2">
              <Label>{ta("salesAddLineItem")}</Label>
              <Input
                value={manualProductSearch}
                onChange={(e) => setManualProductSearch(e.target.value)}
                placeholder={ta("popularSearchAdd")}
                className="h-11"
              />
              {manualProductSuggestions.length > 0 && (
                <div className="max-h-48 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {manualProductSuggestions.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAddManualProduct(p)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-xs hover:bg-muted"
                    >
                      <span className="truncate font-semibold">
                        {localizeProductName(p.id, p.name, locale)} ({p.unit})
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-primary">
                        {formatIqd(p.priceIqd, locale)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {manualLines.length > 0 && (
                <div className="divide-y divide-border rounded-lg border border-border bg-background p-2">
                  {manualLines.map((line) => (
                    <div
                      key={line.product.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {localizeProductName(line.product.id, line.product.name, locale)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          min={1}
                          max={99}
                          value={line.quantity}
                          onChange={(e) => {
                            const q = Math.max(1, Math.min(99, Number(e.target.value) || 1));
                            setManualLines((prev) =>
                              prev.map((l) =>
                                l.product.id === line.product.id ? { ...l, quantity: q } : l,
                              ),
                            );
                          }}
                          className="h-9 w-16 text-center tabular-nums"
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            setManualLines((prev) =>
                              prev.filter((l) => l.product.id !== line.product.id),
                            )
                          }
                          className="h-9 w-9 text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="manual-fee">{ta("salesDeliveryFee")}</Label>
                <Input
                  id="manual-fee"
                  type="number"
                  min={0}
                  dir="ltr"
                  value={manualDeliveryFee}
                  onChange={(e) => setManualDeliveryFee(e.target.value)}
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-notes">{ta("salesNotes")}</Label>
                <Input
                  id="manual-notes"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="h-11"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-secondary/60 px-3.5 py-2.5 text-sm font-bold">
              <span>{ta("salesRevenueLabel")}</span>
              <span className="tabular-nums text-primary">
                {formatIqd(manualSubtotal + manualFeeNum, locale)} {t("currencyIqd")}
              </span>
            </div>

            <Button
              type="submit"
              disabled={creatingManual || manualLines.length === 0 || previewReadOnly}
              className="min-h-11 w-full"
            >
              {ta("salesCreateOrder")}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ta("salesDeleteConfirm")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget ? `#${deleteTarget.orderCode} · ${deleteTarget.customerName}` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>{ta("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDeleteOrder()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {ta("confirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
