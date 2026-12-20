import { useMemo, useState } from "react";
import { CheckCircle2, HardDrive, Search, Trash2 } from "lucide-react";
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
import { deleteR2ImageObjects, scanOrphanR2Images } from "@/lib/admin.functions";
import { useAdminI18n } from "@/lib/admin-i18n";

interface R2MediaCleanerProps {
  disabled?: boolean;
  previewReadOnly?: boolean;
}

type ScanResult = Awaited<ReturnType<typeof scanOrphanR2Images>>;

const DELETE_BATCH_SIZE = 200;
const PREVIEW_PAGE_SIZE = 60;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function R2MediaCleaner({ disabled = false, previewReadOnly = false }: R2MediaCleanerProps) {
  const { ta } = useAdminI18n();
  const [scanning, setScanning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(PREVIEW_PAGE_SIZE);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selectedKeySet = useMemo(() => new Set(selectedKeys), [selectedKeys]);

  const handleScan = async () => {
    if (scanning || deleting || disabled) return;
    setScanning(true);
    try {
      const result = await scanOrphanR2Images();
      setScanResult(result);
      setSelectedKeys(result.orphans.map((o) => o.key));
      setVisibleCount(PREVIEW_PAGE_SIZE);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setScanning(false);
    }
  };

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const handleConfirmDelete = async () => {
    setConfirmOpen(false);
    if (deleting || previewReadOnly || selectedKeys.length === 0) return;
    setDeleting(true);
    const total = selectedKeys.length;
    let deletedTotal = 0;
    setDeleteProgress({ done: 0, total });
    try {
      for (let i = 0; i < total; i += DELETE_BATCH_SIZE) {
        const chunk = selectedKeys.slice(i, i + DELETE_BATCH_SIZE);
        const res = await deleteR2ImageObjects({ data: { keys: chunk } });
        deletedTotal += res.deletedCount ?? chunk.length;
        setDeleteProgress({ done: Math.min(i + chunk.length, total), total });
      }
      toast.success(ta("mediaCleanerDeleted", { count: deletedTotal }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      try {
        const refreshed = await scanOrphanR2Images();
        setScanResult(refreshed);
        setSelectedKeys(refreshed.orphans.map((o) => o.key));
        setVisibleCount(PREVIEW_PAGE_SIZE);
      } catch {
        // Keep current scan state if refresh fails transiently.
      }
      setDeleteProgress(null);
      setDeleting(false);
    }
  };

  const isBusy = disabled || scanning || deleting;
  const visibleOrphans = scanResult ? scanResult.orphans.slice(0, visibleCount) : [];
  const remainingOrphans = scanResult ? Math.max(0, scanResult.orphans.length - visibleCount) : 0;

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <HardDrive className="h-4 w-4 text-primary" />
            {ta("mediaCleanerTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{ta("mediaCleanerSubtitle")}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={isBusy || previewReadOnly}
          onClick={() => void handleScan()}
          className="shrink-0"
        >
          <Search className="h-4 w-4" />
          {scanning ? ta("scanningMedia") : ta("scanUnusedMedia")}
        </Button>
      </div>

      {scanResult && (
        <div className="mt-4 space-y-4 border-t border-border pt-4">
          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {ta("mediaCleanerStats", {
              total: scanResult.totalObjects,
              used: scanResult.referencedCount,
              unused: scanResult.orphans.length,
            })}
          </p>

          {scanResult.orphans.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{ta("mediaCleanerAllClean")}</span>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2.5">
                <span className="text-xs font-semibold text-foreground tabular-nums">
                  {ta("mediaCleanerUnusedSummary", {
                    count: scanResult.orphans.length,
                    size: formatBytes(scanResult.totalOrphanBytes),
                  })}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs"
                    disabled={isBusy}
                    onClick={() =>
                      setSelectedKeys(
                        selectedKeys.length === scanResult.orphans.length
                          ? []
                          : scanResult.orphans.map((o) => o.key),
                      )
                    }
                  >
                    {selectedKeys.length === scanResult.orphans.length
                      ? ta("mediaCleanerDeselectAll")
                      : ta("mediaCleanerSelectAll")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    className="h-8 text-xs tabular-nums"
                    disabled={isBusy || previewReadOnly || selectedKeys.length === 0}
                    onClick={() => setConfirmOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {deleting && deleteProgress
                      ? ta("mediaCleanerDeleting", {
                          done: deleteProgress.done,
                          total: deleteProgress.total,
                        })
                      : ta("mediaCleanerDeleteSelected", { count: selectedKeys.length })}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {visibleOrphans.map((item) => {
                  const checked = selectedKeySet.has(item.key);
                  return (
                    <label
                      key={item.key}
                      className={`flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-white p-2 transition-colors ${
                        checked
                          ? "border-destructive ring-1 ring-destructive/40"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleKey(item.key)}
                          className="h-4 w-4 accent-destructive"
                        />
                        <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                          {formatBytes(item.size)}
                        </span>
                      </div>
                      <img
                        src={item.url}
                        alt={item.key}
                        loading="lazy"
                        className="aspect-square w-full rounded bg-surface object-contain"
                      />
                      <span
                        title={item.key}
                        className="mt-1.5 truncate font-mono text-[10px] text-muted-foreground"
                        dir="ltr"
                      >
                        {item.key}
                      </span>
                    </label>
                  );
                })}
              </div>

              {remainingOrphans > 0 && (
                <div className="flex justify-center pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => setVisibleCount((count) => count + PREVIEW_PAGE_SIZE)}
                    className="h-9 text-xs tabular-nums"
                  >
                    {ta("mediaCleanerShowMore", { remaining: remainingOrphans })}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ta("mediaCleanerConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {ta("mediaCleanerConfirmDesc", { count: selectedKeys.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>{ta("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleConfirmDelete()}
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
