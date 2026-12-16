import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Save, Tag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PromoOfferCard } from "@/components/PromoOfferCard";
import { ProductImage } from "@/components/ProductImage";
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
  formatIqd,
  getDiscountPercentage,
  resolveProductImage,
  type Product,
  type PromoAccentColor,
  type PromoOffer,
} from "@/data/products";
import { deletePromoOffer, reorderPromoOffers, savePromoOffer } from "@/lib/admin.functions";
import { useAdminI18n } from "@/lib/admin-i18n";

interface PromoOfferManagerProps {
  offers: PromoOffer[];
  products: Product[];
  disabled?: boolean;
  previewReadOnly?: boolean;
  onRefresh: () => Promise<void>;
}

const ACCENT_SWATCHES: Array<{ value: PromoAccentColor; dotClass: string; label: string }> = [
  { value: "lime", dotClass: "bg-lime-400", label: "Lime" },
  { value: "amber", dotClass: "bg-amber-300", label: "Amber" },
  { value: "emerald", dotClass: "bg-emerald-300", label: "Emerald" },
];

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

export function PromoOfferManager({
  offers,
  products,
  disabled = false,
  previewReadOnly = false,
  onRefresh,
}: PromoOfferManagerProps) {
  const { ta } = useAdminI18n();
  const [draft, setDraft] = useState<PromoOffer | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [idManual, setIdManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PromoOffer | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!draft || typeof window === "undefined") return;
    if (window.matchMedia("(max-width: 1023px)").matches) {
      editorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    }
  }, [draft]);

  const sortedOffers = [...offers].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
  );
  const productMap = new Map(products.map((product) => [product.id, product]));
  const isBusy = disabled || busy;

  const messageOf = (error: unknown) =>
    error instanceof Error ? error.message : ta("genericError");

  const startNew = () => {
    const defaultProduct = products.find((p) => getDiscountPercentage(p) !== null) ?? products[0];
    if (!defaultProduct) return;
    const maxOrder = sortedOffers.reduce((max, item) => Math.max(max, item.sortOrder), 0);
    setDraft({
      id: `promo-${Date.now().toString(36)}`,
      eyebrow: "Fresh picks",
      productId: defaultProduct.id,
      customTitle: "",
      ctaLabel: "Shop now",
      accentColor: "lime",
      sortOrder: maxOrder + 10,
      isActive: true,
    });
    setIsNew(true);
    setIdManual(false);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || isBusy || previewReadOnly) return;
    setBusy(true);
    try {
      await savePromoOffer({ data: draft });
      await onRefresh();
      setDraft(null);
      toast.success(ta("promoSaved"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (offer: PromoOffer) => {
    if (isBusy || previewReadOnly) return;
    setBusy(true);
    try {
      await savePromoOffer({ data: { ...offer, isActive: !offer.isActive } });
      await onRefresh();
      toast.success(ta("promoSaved"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (isBusy || previewReadOnly) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedOffers.length) return;
    const reordered = [...sortedOffers];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(targetIndex, 0, moved);

    setBusy(true);
    try {
      await reorderPromoOffers({ data: { orderedIds: reordered.map((item) => item.id) } });
      await onRefresh();
      toast.success(ta("promoReordered"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete || isBusy || previewReadOnly) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setBusy(true);
    try {
      await deletePromoOffer({ data: { id: target.id } });
      if (draft?.id === target.id) setDraft(null);
      await onRefresh();
      toast.success(ta("promoDeleted"));
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const previewProduct = draft ? (productMap.get(draft.productId) ?? products[0]) : undefined;

  return (
    <section className="mt-8 border-t border-border pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-foreground sm:text-lg">
            {ta("promoOffersTitle")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {ta("promoOffersCount", { count: sortedOffers.length })}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={startNew}
          disabled={isBusy || products.length === 0}
        >
          <Plus className="h-4 w-4" />
          {ta("addPromoOffer")}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3">
          {sortedOffers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <Tag className="mx-auto h-7 w-7 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">{ta("noPromoOffersYet")}</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedOffers.map((offer, index) => {
                const linkedProduct = productMap.get(offer.productId);
                const cardTitle =
                  offer.customTitle.trim() || linkedProduct?.name || offer.productId;
                return (
                  <div
                    key={offer.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 transition-colors sm:flex-nowrap ${
                      draft?.id === offer.id
                        ? "border-primary bg-secondary/40"
                        : "border-border bg-white"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface">
                        {linkedProduct && (
                          <ProductImage
                            src={resolveProductImage(linkedProduct.image)}
                            alt={cardTitle}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              offer.isActive
                                ? "bg-secondary text-primary"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {offer.isActive ? ta("active") : ta("hidden")}
                          </span>
                          {offer.eyebrow && (
                            <span className="truncate text-[11px] font-medium text-muted-foreground">
                              {offer.eyebrow}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-sm font-bold text-foreground">
                          {cardTitle}
                        </p>
                        {linkedProduct && (
                          <p className="truncate text-xs text-muted-foreground">
                            {formatIqd(linkedProduct.priceIqd)} IQD
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={isBusy || index === 0 || previewReadOnly}
                        onClick={() => void handleMove(index, -1)}
                        aria-label={ta("moveUp")}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={isBusy || index === sortedOffers.length - 1 || previewReadOnly}
                        onClick={() => void handleMove(index, 1)}
                        aria-label={ta("moveDown")}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        disabled={isBusy || previewReadOnly}
                        onClick={() => void handleToggleActive(offer)}
                        aria-label={offer.isActive ? ta("hidden") : ta("active")}
                      >
                        {offer.isActive ? (
                          <Eye className="h-3.5 w-3.5 text-primary" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-2.5 text-xs"
                        onClick={() => {
                          setDraft(offer);
                          setIsNew(false);
                          setIdManual(true);
                        }}
                      >
                        {ta("edit")}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        disabled={isBusy || previewReadOnly}
                        onClick={() => setPendingDelete(offer)}
                        aria-label={ta("deleteTargetLabel", { name: cardTitle })}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div
          ref={editorRef}
          className="h-fit rounded-xl border border-border bg-white p-4 shadow-xs sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-foreground">
              {draft
                ? isNew
                  ? ta("newPromoOffer")
                  : ta("editPromoOffer")
                : ta("promoOffersTitle")}
            </h3>
            {draft && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setDraft(null)}
                aria-label={ta("closePromoEditor")}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          {draft && previewProduct ? (
            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                  {ta("promoLivePreview")}
                </p>
                <PromoOfferCard offer={draft} product={previewProduct} interactive={false} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="promo-product">{ta("promoLinkedProduct")}</Label>
                <select
                  id="promo-product"
                  value={draft.productId}
                  onChange={(event) => {
                    const nextProductId = event.target.value;
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            productId: nextProductId,
                            id:
                              isNew && !idManual
                                ? slugify(`${prev.eyebrow || "promo"}-${nextProductId}`) || prev.id
                                : prev.id,
                          }
                        : prev,
                    );
                  }}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {products.map((product) => {
                    const discount = getDiscountPercentage(product);
                    return (
                      <option key={product.id} value={product.id}>
                        {product.name} · {formatIqd(product.priceIqd)} IQD
                        {discount !== null ? ` (-${discount}%)` : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="promo-eyebrow">{ta("promoEyebrowLabel")}</Label>
                  <Input
                    id="promo-eyebrow"
                    value={draft.eyebrow}
                    maxLength={60}
                    placeholder={ta("promoEyebrowPlaceholder")}
                    onChange={(event) =>
                      setDraft((prev) => (prev ? { ...prev, eyebrow: event.target.value } : prev))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="promo-cta">{ta("promoCtaLabel")}</Label>
                  <Input
                    id="promo-cta"
                    value={draft.ctaLabel}
                    maxLength={40}
                    placeholder={ta("promoCtaPlaceholder")}
                    onChange={(event) =>
                      setDraft((prev) => (prev ? { ...prev, ctaLabel: event.target.value } : prev))
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="promo-custom-title">{ta("promoCustomTitle")}</Label>
                <Input
                  id="promo-custom-title"
                  value={draft.customTitle}
                  maxLength={80}
                  placeholder={ta("promoCustomTitlePlaceholder")}
                  onChange={(event) =>
                    setDraft((prev) => (prev ? { ...prev, customTitle: event.target.value } : prev))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label>{ta("promoAccentColor")}</Label>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.value}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => (prev ? { ...prev, accentColor: swatch.value } : prev))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        draft.accentColor === swatch.value
                          ? "border-primary bg-secondary text-primary"
                          : "border-border bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${swatch.dotClass}`} />
                      {swatch.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid items-end gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="promo-sort">{ta("sortOrder")}</Label>
                  <Input
                    id="promo-sort"
                    type="number"
                    min="0"
                    dir="ltr"
                    value={draft.sortOrder}
                    onChange={(event) =>
                      setDraft((prev) =>
                        prev ? { ...prev, sortOrder: Number(event.target.value) } : prev,
                      )
                    }
                  />
                </div>
                <label className="flex h-10 items-center gap-2 rounded-md border border-border px-3 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.isActive}
                    onChange={(event) =>
                      setDraft((prev) =>
                        prev ? { ...prev, isActive: event.target.checked } : prev,
                      )
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  {ta("visibleInStorefront")}
                </label>
              </div>

              {isNew && (
                <div className="space-y-1">
                  <Label htmlFor="promo-id">{ta("productId")}</Label>
                  <Input
                    id="promo-id"
                    dir="ltr"
                    value={draft.id}
                    required
                    onChange={(event) => {
                      setIdManual(true);
                      setDraft((prev) =>
                        prev ? { ...prev, id: slugify(event.target.value) } : prev,
                      );
                    }}
                  />
                </div>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={isBusy || previewReadOnly || !draft.id}
              >
                <Save className="h-4 w-4" />
                {ta("promoSave")}
              </Button>
            </form>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{ta("promoOffersHelpText")}</p>
          )}
        </div>
      </div>

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ta("deletePromoTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? ta("deletePromoDescription", {
                    name:
                      pendingDelete.customTitle.trim() ||
                      productMap.get(pendingDelete.productId)?.name ||
                      pendingDelete.id,
                  })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{ta("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void confirmDelete()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {ta("confirmDelete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
