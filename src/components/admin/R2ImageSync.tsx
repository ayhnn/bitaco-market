import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, CloudUpload, Pause, Play, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolveProductImage } from "@/data/products";
import { getR2SyncStatus, syncR2ImageBatch, updateCatalogImagePath } from "@/lib/admin.functions";
import { useAdminI18n } from "@/lib/admin-i18n";
import { uploadAdminImage } from "@/lib/admin-session";

interface R2ImageSyncProps {
  disabled?: boolean;
  previewReadOnly?: boolean;
  onSynced?: () => Promise<void> | void;
}

type R2SyncStatus = Awaited<ReturnType<typeof getR2SyncStatus>>;

function sanitizeFilenameBase(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || crypto.randomUUID();
}

export function R2ImageSync({
  disabled = false,
  previewReadOnly = false,
  onSynced,
}: R2ImageSyncProps) {
  const { ta } = useAdminI18n();
  const [checking, setChecking] = useState(false);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<R2SyncStatus | null>(null);
  const [progressDone, setProgressDone] = useState(0);
  const [progressTotal, setProgressTotal] = useState(0);
  const [progressFailed, setProgressFailed] = useState(0);
  const cancelRequestedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const loadStatus = useCallback(async () => {
    setChecking(true);
    try {
      const next = await getR2SyncStatus();
      setStatus(next);
      return next;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
      return null;
    } finally {
      setChecking(false);
    }
  }, [ta]);

  useEffect(() => {
    return () => {
      cancelRequestedRef.current = true;
      abortControllerRef.current?.abort();
    };
  }, []);

  const handlePause = () => {
    cancelRequestedRef.current = true;
    abortControllerRef.current?.abort();
  };

  const handleStartSync = async () => {
    if (running || checking || disabled || previewReadOnly) return;

    cancelRequestedRef.current = false;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setRunning(true);

    let uploadedCount = 0;
    let failedCount = 0;
    let processedCount = 0;

    try {
      const initial = await getR2SyncStatus();
      setStatus(initial);

      const totalWork = initial.remoteItems.length + initial.localItems.length;
      if (totalWork === 0) {
        toast.success(ta("r2SyncAllSynced"));
        return;
      }

      setProgressTotal(totalWork);
      setProgressDone(0);
      setProgressFailed(0);

      // 1. Transfer any local: bundled images in bounded concurrency=3 batches.
      const LOCAL_CONCURRENCY = 3;
      const localQueue = [...initial.localItems];
      for (let i = 0; i < localQueue.length; i += LOCAL_CONCURRENCY) {
        if (cancelRequestedRef.current) break;
        const slice = localQueue.slice(i, i + LOCAL_CONCURRENCY);
        await Promise.all(
          slice.map(async (localItem) => {
            if (cancelRequestedRef.current) return;
            try {
              const assetUrl = resolveProductImage(localItem.image);
              let response: Response | null = null;
              let lastError: unknown = null;
              for (let attempt = 0; attempt < 2; attempt += 1) {
                if (cancelRequestedRef.current) return;
                try {
                  const timeoutSignal = AbortSignal.timeout(15_000);
                  const signal =
                    typeof AbortSignal.any === "function"
                      ? AbortSignal.any([controller.signal, timeoutSignal])
                      : controller.signal;
                  response = await fetch(assetUrl, {
                    signal,
                    cache: "force-cache",
                  });
                  if (response.ok) break;
                  if (response.status !== 429 && response.status < 500) {
                    throw new Error(`HTTP ${response.status}`);
                  }
                  lastError = new Error(`HTTP ${response.status}`);
                } catch (error) {
                  if (controller.signal.aborted) return;
                  lastError = error;
                  if (
                    error instanceof Error &&
                    /HTTP 4\d\d/.test(error.message) &&
                    !/HTTP 429/.test(error.message)
                  ) {
                    throw error;
                  }
                }
                if (attempt < 1) {
                  await new Promise((resolve) => setTimeout(resolve, 350));
                }
              }
              if (cancelRequestedRef.current) return;
              if (!response?.ok) {
                throw lastError instanceof Error
                  ? lastError
                  : new Error("Image request failed after retries");
              }
              const blob = await response.blob();
              const folder =
                localItem.kind === "category"
                  ? "categories"
                  : localItem.kind === "hero"
                    ? "banners"
                    : "products";
              const uploaded = await uploadAdminImage({
                blob,
                folder,
                filename: sanitizeFilenameBase(localItem.id),
                signal: controller.signal,
              });
              await updateCatalogImagePath({
                data: {
                  kind: localItem.kind,
                  id: localItem.id,
                  image: uploaded.key,
                },
              });
              uploadedCount += 1;
              processedCount += 1;
            } catch (error) {
              if (controller.signal.aborted) return;
              console.error("Could not transfer local asset to R2", { localItem, error });
              failedCount += 1;
              processedCount += 1;
            }
          }),
        );
        setProgressDone(processedCount);
        setProgressFailed(failedCount);
        await new Promise((resolve) => setTimeout(resolve, 15));
      }

      // 2. Transfer pending remote & imported catalog URLs in small reliable batches of 6.
      const REMOTE_BATCH_SIZE = 6;
      const remoteQueue = [...initial.remoteItems];
      for (let i = 0; i < remoteQueue.length; i += REMOTE_BATCH_SIZE) {
        if (cancelRequestedRef.current) break;
        const batch = remoteQueue.slice(i, i + REMOTE_BATCH_SIZE);

        let result: Awaited<ReturnType<typeof syncR2ImageBatch>> | null = null;
        let batchError: unknown = null;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          if (cancelRequestedRef.current) break;
          try {
            result = await syncR2ImageBatch({
              data: { candidates: batch },
            });
            batchError = null;
            break;
          } catch (error) {
            batchError = error;
            const message = error instanceof Error ? error.message : "";
            if (/unauthorized|read-only/i.test(message)) {
              throw error;
            }
            if (attempt < 1) {
              await new Promise((resolve) => setTimeout(resolve, 800));
            }
          }
        }

        if (cancelRequestedRef.current) break;

        if (result) {
          uploadedCount += result.uploaded;
          failedCount += result.failed;
          processedCount += result.processed;
        } else {
          console.warn("R2 sync batch failed after retry; continuing", batchError);
          failedCount += batch.length;
          processedCount += batch.length;
        }

        setProgressDone(processedCount);
        setProgressFailed(failedCount);
        await new Promise((resolve) => setTimeout(resolve, 20));
      }

      const finalStatus = await getR2SyncStatus();
      setStatus(finalStatus);
      await onSynced?.();

      if (cancelRequestedRef.current) {
        toast.info(ta("r2SyncPaused"));
      } else {
        toast.success(
          ta("r2SyncCompleted", {
            uploaded: uploadedCount,
            failed: failedCount,
          }),
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : ta("genericError"));
    } finally {
      setRunning(false);
      cancelRequestedRef.current = false;
      abortControllerRef.current = null;
    }
  };

  const pendingTotal = status ? status.pendingRemoteCount + status.pendingLocalCount : 0;
  const percent =
    progressTotal > 0 ? Math.min(100, Math.round((progressDone / progressTotal) * 100)) : 0;

  return (
    <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
            <CloudUpload className="h-4 w-4 shrink-0 text-primary" />
            {ta("r2SyncTitle")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{ta("r2SyncSubtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1 sm:flex-initial"
            disabled={disabled || checking || running}
            onClick={() => void loadStatus()}
          >
            <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
            {checking ? ta("r2SyncChecking") : ta("r2SyncCheckStatus")}
          </Button>
          {running ? (
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 flex-1 sm:flex-initial"
              onClick={handlePause}
            >
              <Pause className="h-4 w-4" />
              {ta("r2SyncPause")}
            </Button>
          ) : (
            <Button
              type="button"
              className="min-h-11 flex-1 sm:flex-initial"
              disabled={
                disabled || checking || previewReadOnly || (status !== null && pendingTotal === 0)
              }
              onClick={() => void handleStartSync()}
            >
              <Play className="h-4 w-4" />
              {pendingTotal > 0 && status && status.inR2Count > 0
                ? ta("r2SyncResume")
                : ta("r2SyncStart")}
            </Button>
          )}
        </div>
      </div>

      {status && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <p className="text-xs font-medium text-muted-foreground">
            {ta("r2SyncStats", {
              total: status.totalItems,
              synced: status.inR2Count,
              remote: status.pendingRemoteCount,
              local: status.pendingLocalCount,
            })}
          </p>

          {(running || progressDone > 0) && progressTotal > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-foreground">
                <span>
                  {ta("r2SyncProgress", {
                    done: progressDone,
                    total: progressTotal,
                    failed: progressFailed,
                  })}
                </span>
                <span className="tabular-nums">{percent}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          )}

          {!running && progressFailed > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {ta("r2SyncCompleted", {
                  uploaded: Math.max(0, progressDone - progressFailed),
                  failed: progressFailed,
                })}
              </span>
            </div>
          )}

          {!running && pendingTotal === 0 && status.totalItems > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{ta("r2SyncAllSynced")}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
