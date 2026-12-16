import { CheckCircle2, PauseCircle, Truck } from "lucide-react";
import { formatIqd, type StoreSettings } from "@/data/products";
import { useI18n } from "@/lib/i18n";

interface CartDeliveryProgressProps {
  subtotalIqd: number;
  settings: Pick<
    StoreSettings,
    | "minimumOrderIqd"
    | "freeDeliveryThresholdIqd"
    | "deliveryFeeIqd"
    | "deliveryOpen"
    | "deliveryClosedNote"
  >;
  compact?: boolean;
}

export function CartDeliveryProgress({
  subtotalIqd,
  settings,
  compact = false,
}: CartDeliveryProgressProps) {
  const { locale, t } = useI18n();
  const minOrder = settings.minimumOrderIqd || 0;
  const freeThreshold = settings.freeDeliveryThresholdIqd ?? null;
  const deliveryClosed = settings.deliveryOpen === false;

  const hasMinGoal = minOrder > 0;
  const hasFreeGoal = freeThreshold !== null && freeThreshold > 0;

  if (!hasMinGoal && !hasFreeGoal && !deliveryClosed) {
    return null;
  }

  // Prioritize minimum order bar if still below minimum order; otherwise show free delivery bar.
  const showMinBar = hasMinGoal && subtotalIqd < minOrder;
  const activeTarget = showMinBar
    ? minOrder
    : hasFreeGoal
      ? freeThreshold
      : hasMinGoal
        ? minOrder
        : 0;
  const remaining = Math.max(0, activeTarget - subtotalIqd);
  const progressPct =
    activeTarget > 0 ? Math.min(100, Math.round((subtotalIqd / activeTarget) * 100)) : 100;
  const isFreeUnlocked = hasFreeGoal && subtotalIqd >= freeThreshold;
  const isMinReached = hasMinGoal && subtotalIqd >= minOrder;

  let label = "";
  let reached = false;
  if (showMinBar) {
    label = t("minOrderProgressRemaining").replace("{amount}", formatIqd(remaining, locale));
  } else if (hasFreeGoal) {
    if (isFreeUnlocked) {
      label = t("freeDeliveryUnlocked");
      reached = true;
    } else {
      label = t("freeDeliveryRemaining").replace("{amount}", formatIqd(remaining, locale));
    }
  } else if (hasMinGoal && isMinReached) {
    label = t("minOrderReached");
    reached = true;
  }

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2.5"}>
      {deliveryClosed && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 text-xs text-amber-950 ${
            compact ? "px-3 py-2" : "px-3.5 py-2.5"
          }`}
        >
          <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="min-w-0">
            <p className="font-bold">{t("deliveryClosedNow")}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-amber-900/85">
              {settings.deliveryClosedNote?.trim() || t("deliveryClosedDefaultNote")}
            </p>
          </div>
        </div>
      )}

      {activeTarget > 0 && label && (
        <div
          className={`rounded-2xl border ${compact ? "px-3 py-2" : "px-3.5 py-2.5"} ${
            reached
              ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
              : "border-primary/20 bg-secondary/60 text-foreground"
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="flex items-center gap-1.5">
              {reached ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <Truck className="h-3.5 w-3.5 shrink-0 text-primary" />
              )}
              <span>{label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-[11px] text-muted-foreground">
              {progressPct}%
            </span>
          </div>
          <div
            className={`${compact ? "mt-1.5 h-1.5" : "mt-2 h-2"} w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-black/5`}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                reached ? "bg-emerald-500" : "bg-primary"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
