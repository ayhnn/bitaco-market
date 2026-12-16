import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { HeroSlideCard } from "@/components/HeroCarousel";
import { ImageUpload } from "@/components/admin/ImageUpload";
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
import { Textarea } from "@/components/ui/textarea";
import {
  resolveProductImage,
  type Category,
  type HeroAccentColor,
  type HeroOverlayStrength,
  type HeroSlide,
  type HeroTextAlign,
} from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";
import { deleteHeroSlide, reorderHeroSlides, saveHeroSlide } from "@/lib/admin.functions";

interface HeroBannerManagerProps {
  slides: HeroSlide[];
  categories: Category[];
  disabled?: boolean;
  previewReadOnly?: boolean;
  onRefresh: () => Promise<void>;
}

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

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDatetimeLocalValue(value: string): string | null {
  if (!value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function getSlideScheduleStatus(
  slide: HeroSlide,
  ta: ReturnType<typeof useAdminI18n>["ta"],
): { label: string; tone: string } {
  if (!slide.isActive) {
    return { label: ta("bannerStatusHidden"), tone: "bg-muted text-muted-foreground" };
  }
  const now = Date.now();
  if (slide.startsAt) {
    const startMs = Date.parse(slide.startsAt);
    if (Number.isFinite(startMs) && now < startMs) {
      return { label: ta("bannerStatusScheduled"), tone: "bg-amber-100 text-amber-900" };
    }
  }
  if (slide.endsAt) {
    const endMs = Date.parse(slide.endsAt);
    if (Number.isFinite(endMs) && now > endMs) {
      return { label: ta("bannerStatusExpired"), tone: "bg-rose-100 text-rose-900" };
    }
  }
  return { label: ta("bannerStatusActive"), tone: "bg-emerald-100 text-emerald-900" };
}

const ACCENT_OPTIONS: Array<{ value: HeroAccentColor; swatch: string; label: string }> = [
  { value: "lime", swatch: "bg-lime-400", label: "Lime" },
  { value: "amber", swatch: "bg-amber-300", label: "Amber" },
  { value: "emerald", swatch: "bg-emerald-300", label: "Emerald" },
  { value: "white", swatch: "bg-white border border-border", label: "White" },
];

export function HeroBannerManager({
  slides,
  categories,
  disabled = false,
  previewReadOnly = false,
  onRefresh,
}: HeroBannerManagerProps) {
  const { ta } = useAdminI18n();
  const [draft, setDraft] = useState<HeroSlide | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [idManual, setIdManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<HeroSlide | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!draft || typeof window === "undefined") return;
    if (window.matchMedia("(max-width: 1023px)").matches) {
      editorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    }
  }, [draft]);

  const linkPresetValue = (() => {
    if (!draft) return "/shop";
    const href = draft.ctaHref;
    if (
      href === "/shop" ||
      href === "/delivery" ||
      href === "/contact" ||
      href === "/about" ||
      categories.some((cat) => `/shop?category=${cat.id}` === href)
    ) {
      return href;
    }
    return "__custom__";
  })();

  const startNewSlide = () => {
    setIsNew(true);
    setIdManual(false);
    setDraft({
      id: "",
      badgeText: "Fresh in Duhok",
      titleTop: "",
      titleAccent: "",
      subtitle: "",
      ctaLabel: "Shop now",
      ctaHref: "/shop",
      image: "local:hero-basket.jpg",
      accentColor: "lime",
      overlayStrength: "medium",
      textAlign: "start",
      sortOrder: (slides.length + 1) * 10,
      isActive: true,
      startsAt: null,
      endsAt: null,
    });
  };

  const duplicateSlide = (source: HeroSlide) => {
    const suffix = Math.random().toString(36).slice(2, 6);
    setIsNew(true);
    setIdManual(true);
    setDraft({
      ...source,
      id: `${source.id}-copy-${suffix}`.slice(0, 120),
      sortOrder: (slides.length + 1) * 10,
    });
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || busy || imageUploading || previewReadOnly) return;
    setBusy(true);
    try {
      await saveHeroSlide({ data: draft });
      await onRefresh();
      setDraft(null);
      toast.success(ta("bannerSaved"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete || busy || previewReadOnly) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setBusy(true);
    try {
      await deleteHeroSlide({ data: { id: target.id } });
      if (draft?.id === target.id) setDraft(null);
      await onRefresh();
      toast.success(ta("bannerDeleted"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= slides.length || busy || previewReadOnly) return;
    const reordered = [...slides];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(targetIndex, 0, moved);
    setBusy(true);
    try {
      await reorderHeroSlides({ data: { orderedIds: reordered.map((s) => s.id) } });
      await onRefresh();
      toast.success(ta("bannerReordered"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (slide: HeroSlide) => {
    if (busy || previewReadOnly) return;
    setBusy(true);
    try {
      await saveHeroSlide({ data: { ...slide, isActive: !slide.isActive } });
      await onRefresh();
      toast.success(ta("bannerSaved"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,1.05fr)]">
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-foreground">{ta("tabBanners")}</h2>
            <p className="text-xs text-muted-foreground">
              {ta("bannersCount", { count: slides.length })}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={startNewSlide}
            disabled={disabled || busy || imageUploading}
          >
            <Plus className="h-4 w-4" />
            {ta("addBanner")}
          </Button>
        </div>

        <div className="mt-4 divide-y divide-border">
          {slides.map((slide, index) => {
            const status = getSlideScheduleStatus(slide, ta);
            return (
              <div key={slide.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <img
                    src={resolveProductImage(slide.image)}
                    alt={slide.titleTop}
                    className="h-12 w-20 shrink-0 rounded-lg border border-border/60 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {slide.titleTop} {slide.titleAccent}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${status.tone}`}
                      >
                        {status.label}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {slide.ctaLabel} → {slide.ctaHref}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={ta("moveUp")}
                    onClick={() => void handleMove(index, -1)}
                    disabled={disabled || busy || previewReadOnly || index === 0}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={ta("moveDown")}
                    onClick={() => void handleMove(index, 1)}
                    disabled={disabled || busy || previewReadOnly || index === slides.length - 1}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={
                      slide.isActive ? ta("bannerStatusHidden") : ta("bannerStatusActive")
                    }
                    onClick={() => void handleToggleActive(slide)}
                    disabled={disabled || busy || previewReadOnly}
                  >
                    {slide.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={ta("duplicateBanner")}
                    onClick={() => duplicateSlide(slide)}
                    disabled={disabled || busy}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setIsNew(false);
                      setIdManual(true);
                      setDraft({ ...slide });
                    }}
                  >
                    {ta("edit")}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={ta("deleteTargetLabel", { name: slide.titleTop })}
                    onClick={() => setPendingDelete(slide)}
                    disabled={disabled || busy || previewReadOnly}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            );
          })}
          {slides.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">{ta("noBannersYet")}</p>
          )}
        </div>
      </div>

      <div
        ref={editorRef}
        className="scroll-mt-4 rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-foreground">
            {draft ? (isNew ? ta("newBanner") : ta("editBanner")) : ta("bannerDetails")}
          </h2>
          {draft && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={ta("closeBannerEditor")}
              onClick={() => setDraft(null)}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {draft ? (
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {ta("bannerLivePreview")}
              </p>
              <HeroSlideCard slide={draft} interactive={false} compactPreview />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="banner-title-top">{ta("bannerTitleTop")}</Label>
                <Input
                  id="banner-title-top"
                  required
                  minLength={2}
                  maxLength={80}
                  value={draft.titleTop}
                  placeholder={ta("bannerTitleTopPlaceholder")}
                  onChange={(event) => {
                    const nextTitle = event.target.value;
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            titleTop: nextTitle,
                            id: isNew && !idManual ? slugify(nextTitle) : prev.id,
                          }
                        : prev,
                    );
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="banner-title-accent">{ta("bannerTitleAccent")}</Label>
                <Input
                  id="banner-title-accent"
                  maxLength={80}
                  value={draft.titleAccent}
                  placeholder={ta("bannerTitleAccentPlaceholder")}
                  onChange={(event) =>
                    setDraft((prev) => (prev ? { ...prev, titleAccent: event.target.value } : prev))
                  }
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="banner-badge">{ta("bannerBadgeText")}</Label>
                <Input
                  id="banner-badge"
                  maxLength={60}
                  value={draft.badgeText}
                  placeholder={ta("bannerBadgePlaceholder")}
                  onChange={(event) =>
                    setDraft((prev) => (prev ? { ...prev, badgeText: event.target.value } : prev))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="banner-id">{ta("categoryId")}</Label>
                <Input
                  id="banner-id"
                  required
                  dir="ltr"
                  readOnly={!isNew}
                  disabled={!isNew}
                  value={draft.id}
                  onChange={(event) => {
                    setIdManual(true);
                    setDraft((prev) =>
                      prev ? { ...prev, id: slugify(event.target.value) } : prev,
                    );
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="banner-subtitle">{ta("bannerSubtitle")}</Label>
              <Textarea
                id="banner-subtitle"
                rows={2}
                maxLength={180}
                value={draft.subtitle}
                placeholder={ta("bannerSubtitlePlaceholder")}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, subtitle: event.target.value } : prev))
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="banner-cta-label">{ta("bannerCtaLabel")}</Label>
                <Input
                  id="banner-cta-label"
                  required
                  maxLength={40}
                  value={draft.ctaLabel}
                  placeholder={ta("bannerCtaPlaceholder")}
                  onChange={(event) =>
                    setDraft((prev) => (prev ? { ...prev, ctaLabel: event.target.value } : prev))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="banner-link-preset">{ta("bannerLinkPreset")}</Label>
                <select
                  id="banner-link-preset"
                  className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-foreground"
                  value={linkPresetValue}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "__custom__") return;
                    setDraft((prev) => (prev ? { ...prev, ctaHref: value } : prev));
                  }}
                >
                  <option value="/shop">{ta("bannerLinkShop")}</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={`/shop?category=${cat.id}`}>
                      {ta("bannerLinkCategory", { name: cat.name })}
                    </option>
                  ))}
                  <option value="/delivery">{ta("bannerLinkDelivery")}</option>
                  <option value="/contact">{ta("bannerLinkContact")}</option>
                  <option value="/about">{ta("bannerLinkAbout")}</option>
                  <option value="__custom__">{ta("bannerLinkCustom")}</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="banner-cta-href">{ta("bannerCtaHref")}</Label>
              <Input
                id="banner-cta-href"
                required
                dir="ltr"
                value={draft.ctaHref}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, ctaHref: event.target.value } : prev))
                }
              />
            </div>

            <div className="space-y-2">
              <ImageUpload
                value={draft.image}
                onChange={(image) => setDraft((prev) => (prev ? { ...prev, image } : prev))}
                folder="banners"
                label={ta("bannerImage")}
                disabled={busy || disabled}
                onUploadingChange={setImageUploading}
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">{ta("bannerImagePresets")}:</span>
                <Button
                  type="button"
                  size="sm"
                  variant={draft.image === "local:hero-basket.jpg" ? "default" : "outline"}
                  onClick={() =>
                    setDraft((prev) => (prev ? { ...prev, image: "local:hero-basket.jpg" } : prev))
                  }
                >
                  {ta("bannerPresetBasket")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={draft.image === "local:hero-market.jpg" ? "default" : "outline"}
                  onClick={() =>
                    setDraft((prev) => (prev ? { ...prev, image: "local:hero-market.jpg" } : prev))
                  }
                >
                  {ta("bannerPresetMarket")}
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{ta("bannerAccentColor")}</Label>
                <div className="flex items-center gap-2">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      title={opt.label}
                      aria-label={opt.label}
                      aria-pressed={draft.accentColor === opt.value}
                      onClick={() =>
                        setDraft((prev) => (prev ? { ...prev, accentColor: opt.value } : prev))
                      }
                      className={`h-8 w-8 rounded-full ${opt.swatch} transition-transform ${
                        draft.accentColor === opt.value
                          ? "scale-110 ring-2 ring-primary ring-offset-2"
                          : "opacity-80 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="banner-overlay">{ta("bannerOverlayStrength")}</Label>
                <select
                  id="banner-overlay"
                  className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-foreground"
                  value={draft.overlayStrength}
                  onChange={(event) =>
                    setDraft((prev) =>
                      prev
                        ? { ...prev, overlayStrength: event.target.value as HeroOverlayStrength }
                        : prev,
                    )
                  }
                >
                  <option value="light">{ta("bannerOverlayLight")}</option>
                  <option value="medium">{ta("bannerOverlayMedium")}</option>
                  <option value="dark">{ta("bannerOverlayDark")}</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="banner-align">{ta("bannerTextAlign")}</Label>
                <select
                  id="banner-align"
                  className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-foreground"
                  value={draft.textAlign}
                  onChange={(event) =>
                    setDraft((prev) =>
                      prev ? { ...prev, textAlign: event.target.value as HeroTextAlign } : prev,
                    )
                  }
                >
                  <option value="start">{ta("bannerAlignStart")}</option>
                  <option value="center">{ta("bannerAlignCenter")}</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
              <p className="text-xs font-semibold text-foreground">{ta("bannerScheduleTitle")}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="banner-starts-at" className="text-xs">
                    {ta("bannerStartsAt")}
                  </Label>
                  <Input
                    id="banner-starts-at"
                    type="datetime-local"
                    dir="ltr"
                    value={toDatetimeLocalValue(draft.startsAt)}
                    onChange={(event) =>
                      setDraft((prev) =>
                        prev
                          ? { ...prev, startsAt: fromDatetimeLocalValue(event.target.value) }
                          : prev,
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="banner-ends-at" className="text-xs">
                    {ta("bannerEndsAt")}
                  </Label>
                  <Input
                    id="banner-ends-at"
                    type="datetime-local"
                    dir="ltr"
                    value={toDatetimeLocalValue(draft.endsAt)}
                    onChange={(event) =>
                      setDraft((prev) =>
                        prev
                          ? { ...prev, endsAt: fromDatetimeLocalValue(event.target.value) }
                          : prev,
                      )
                    }
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 sm:items-center">
              <div className="space-y-1">
                <Label htmlFor="banner-sort">{ta("sortOrder")}</Label>
                <Input
                  id="banner-sort"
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
              <label className="mt-4 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(event) =>
                    setDraft((prev) => (prev ? { ...prev, isActive: event.target.checked } : prev))
                  }
                  className="h-4 w-4 accent-primary"
                />
                {ta("visibleInStorefront")}
              </label>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={busy || disabled || imageUploading || previewReadOnly}
            >
              <Save className="h-4 w-4" />
              {ta("bannerSave")}
            </Button>
          </form>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">{ta("bannerHelpText")}</p>
        )}
      </div>

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ta("deleteBannerTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? ta("deleteBannerDescription", {
                    name: `${pendingDelete.titleTop} ${pendingDelete.titleAccent}`.trim(),
                  })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>{ta("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDelete()}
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
