import { useState } from "react";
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
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleScan = async () => {
    if (scanning || deleting || disabled) return;
    setScanning(true);
    try {
      const result = await scanOrphanR2Images();
      setScanResult(result);
      setSelectedKeys(result.orphans.map((o) => o.key));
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
    try {
      const count = selectedKeys.length;
      await deleteR2ImageObjects({ data: { keys: selectedKeys } });
      toast.success(ta("mediaCleanerDeleted", { count }));
      const refreshed = await scanOrphanR2Images();
      setScanResult(refreshed);
      setSelectedKeys(refreshed.orphans.map((o) => o.key));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setDeleting(false);
    }
  };

  const isBusy = disabled || scanning || deleting;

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
          <p className="text-xs font-medium text-muted-foreground">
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
                <span className="text-xs font-semibold text-foreground">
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
                    className="h-8 text-xs"
                    disabled={isBusy || previewReadOnly || selectedKeys.length === 0}
                    onClick={() => setConfirmOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {ta("mediaCleanerDeleteSelected", { count: selectedKeys.length })}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {scanResult.orphans.map((item) => {
                  const checked = selectedKeys.includes(item.key);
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
