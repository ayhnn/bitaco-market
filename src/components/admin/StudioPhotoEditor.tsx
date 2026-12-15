import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Eraser, Eye, Paintbrush, Redo2, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createStudioDraft,
  drawStudioPreview,
  exportStudioImage,
  getStudioImageGeometry,
  releaseStudioPreview,
  type StudioDraft,
} from "@/lib/studio-image";

interface StudioPhotoEditorProps {
  source: Blob;
  onApprove: (image: Blob) => Promise<void>;
  onCancel: () => void;
  useAiBackgroundRemoval?: boolean;
  title?: string;
}

const HISTORY_LIMIT = 12;

export function StudioPhotoEditor({
  source,
  onApprove,
  onCancel,
  useAiBackgroundRemoval = true,
  title = "Edit product photo",
}: StudioPhotoEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskRef = useRef<Uint8Array | null>(null);
  const baselineMaskRef = useRef<Uint8Array | null>(null);
  const undoRef = useRef<Uint8Array[]>([]);
  const redoRef = useRef<Uint8Array[]>([]);
  const draftRef = useRef<StudioDraft | null>(null);
  const drawingRef = useRef(false);
  const renderFrameRef = useRef<number | null>(null);
  const [draft, setDraft] = useState<StudioDraft | null>(null);
  const [maskVersion, setMaskVersion] = useState(0);
  const [brushMode, setBrushMode] = useState<"erase" | "restore">("erase");
  const [brushSize, setBrushSize] = useState(30);
  const [showOriginal, setShowOriginal] = useState(false);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState("Preparing photo…");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setBusy(true);
    setError("");
    setDraft(null);
    void createStudioDraft(
      source,
      (message) => {
        if (active) setProgress(message);
      },
      useAiBackgroundRemoval,
      controller.signal,
    )
      .then((result) => {
        if (!active) return;
        const mask = new Uint8Array(result.mask);
        draftRef.current = result;
        maskRef.current = mask;
        baselineMaskRef.current = new Uint8Array(result.mask);
        undoRef.current = [];
        redoRef.current = [];
        setDraft(result);
        setMaskVersion((version) => version + 1);
        setProgress(
          result.diagnostic ??
            (result.backend === "flood-fill"
              ? "AI unavailable; review the local edge-cleanup result."
              : `Background removed with ${result.backend === "webgpu" ? "WebGPU" : "WASM"}.`),
        );
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "The photo could not be prepared.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });

    return () => {
      active = false;
      controller.abort();
      if (draftRef.current) releaseStudioPreview(draftRef.current);
      draftRef.current = null;
      maskRef.current = null;
      baselineMaskRef.current = null;
      undoRef.current = [];
      redoRef.current = [];
    };
  }, [source, useAiBackgroundRemoval]);

  useEffect(() => {
    if (!draft || !canvasRef.current) return;
    drawStudioPreview(
      canvasRef.current,
      draft,
      maskRef.current,
      showOriginal,
      baselineMaskRef.current,
    );
  }, [draft, maskVersion, showOriginal]);

  useEffect(
    () => () => {
      if (renderFrameRef.current !== null) cancelAnimationFrame(renderFrameRef.current);
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
    },
    [],
  );

  const renderPreview = useCallback(() => {
    const currentDraft = draftRef.current;
    const canvas = canvasRef.current;
    if (!currentDraft || !canvas) return;
    drawStudioPreview(canvas, currentDraft, maskRef.current, showOriginal, baselineMaskRef.current);
  }, [showOriginal]);

  const render = useCallback(() => {
    if (renderFrameRef.current !== null) return;
    renderFrameRef.current = requestAnimationFrame(() => {
      renderFrameRef.current = null;
      renderPreview();
    });
  }, [renderPreview]);

  const applyBrush = (clientX: number, clientY: number) => {
    const currentDraft = draftRef.current;
    const mask = maskRef.current;
    const canvas = canvasRef.current;
    if (!currentDraft || !mask || !canvas) return;

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const geometry = getStudioImageGeometry(currentDraft, baselineMaskRef.current ?? mask);
    const canvasX = ((clientX - rect.left) / rect.width) * canvas.width;
    const canvasY = ((clientY - rect.top) / rect.height) * canvas.height;
    const { crop, draw } = geometry;
    if (
      canvasX < draw.x ||
      canvasY < draw.y ||
      canvasX >= draw.x + draw.width ||
      canvasY >= draw.y + draw.height
    ) {
      return;
    }

    const sourceX = crop.x + ((canvasX - draw.x) / draw.width) * crop.width;
    const sourceY = crop.y + ((canvasY - draw.y) / draw.height) * crop.height;
    const radiusX = (brushSize * canvas.width * crop.width) / (rect.width * draw.width * 2);
    const radiusY = (brushSize * canvas.height * crop.height) / (rect.height * draw.height * 2);
    const minX = Math.max(0, Math.floor(sourceX - radiusX));
    const maxX = Math.min(currentDraft.width - 1, Math.ceil(sourceX + radiusX));
    const minY = Math.max(0, Math.floor(sourceY - radiusY));
    const maxY = Math.min(currentDraft.height - 1, Math.ceil(sourceY + radiusY));

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const dx = (x - sourceX) / radiusX;
        const dy = (y - sourceY) / radiusY;
        if (dx * dx + dy * dy > 1) continue;
        const index = y * currentDraft.width + x;
        mask[index] = brushMode === "erase" ? 0 : 255;
      }
    }
    render();
  };

  const startBrush = (event: PointerEvent<HTMLCanvasElement>) => {
    if (busy || saving || showOriginal || !maskRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    undoRef.current.push(new Uint8Array(maskRef.current));
    if (undoRef.current.length > HISTORY_LIMIT) undoRef.current.shift();
    redoRef.current = [];
    drawingRef.current = true;
    applyBrush(event.clientX, event.clientY);
  };

  const moveBrush = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    event.preventDefault();
    applyBrush(event.clientX, event.clientY);
  };

  const finishBrush = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setMaskVersion((version) => version + 1);
  };

  const undo = () => {
    const previous = undoRef.current.pop();
    const current = maskRef.current;
    if (!previous || !current) return;
    redoRef.current.push(new Uint8Array(current));
    maskRef.current = previous;
    setMaskVersion((version) => version + 1);
  };

  const redo = () => {
    const next = redoRef.current.pop();
    const current = maskRef.current;
    if (!next || !current) return;
    undoRef.current.push(new Uint8Array(current));
    maskRef.current = next;
    setMaskVersion((version) => version + 1);
  };

  const reset = () => {
    const baseline = baselineMaskRef.current;
    if (!baseline) return;
    undoRef.current.push(new Uint8Array(maskRef.current ?? baseline));
    if (undoRef.current.length > HISTORY_LIMIT) undoRef.current.shift();
    redoRef.current = [];
    maskRef.current = new Uint8Array(baseline);
    setShowOriginal(false);
    setMaskVersion((version) => version + 1);
  };

  const approve = async () => {
    const currentDraft = draftRef.current;
    const currentMask = maskRef.current;
    if (!currentDraft || !currentMask || busy || saving) return;
    setSaving(true);
    setError("");
    setProgress("Preparing WebP preview…");
    try {
      const output = await exportStudioImage(currentDraft, currentMask, baselineMaskRef.current);
      await onApprove(output);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The edited photo could not be saved.");
    } finally {
      setSaving(false);
      setProgress("");
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-primary/30 bg-card p-3 sm:p-4">
      <div>
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {busy || saving
            ? progress
            : draft
              ? `${progress} Your source photo stays on this device until approval.`
              : ""}
        </p>
      </div>

      <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-lg border border-border bg-white">
        <canvas
          ref={canvasRef}
          aria-label={
            showOriginal ? "Original photo preview" : "Edited white-background photo preview"
          }
          className="block aspect-square w-full touch-none"
          onPointerDown={startBrush}
          onPointerMove={moveBrush}
          onPointerUp={finishBrush}
          onPointerCancel={finishBrush}
          onLostPointerCapture={finishBrush}
        />
      </div>

      {draft && !busy && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={brushMode === "erase" ? "default" : "outline"}
              onClick={() => setBrushMode("erase")}
              disabled={saving}
            >
              <Eraser className="h-4 w-4" />
              Erase
            </Button>
            <Button
              type="button"
              size="sm"
              variant={brushMode === "restore" ? "default" : "outline"}
              onClick={() => setBrushMode("restore")}
              disabled={saving}
            >
              <Paintbrush className="h-4 w-4" />
              Restore
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={undo}
              disabled={saving || undoRef.current.length === 0}
              aria-label="Undo brush stroke"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={redo}
              disabled={saving || redoRef.current.length === 0}
              aria-label="Redo brush stroke"
            >
              <Redo2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowOriginal((visible) => !visible)}
              disabled={saving}
            >
              <Eye className="h-4 w-4" />
              {showOriginal ? "Show edited" : "Compare original"}
            </Button>
          </div>

          <label className="flex items-center gap-3 text-xs font-medium text-foreground">
            Brush size
            <input
              type="range"
              min="8"
              max="96"
              step="2"
              value={brushSize}
              onChange={(event) => setBrushSize(Number(event.target.value))}
              disabled={saving}
              className="min-w-0 flex-1 accent-primary"
              aria-label="Brush size"
            />
            <span className="w-8 text-right tabular-nums">{brushSize}px</span>
          </label>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" variant="outline" onClick={reset} disabled={saving}>
              <RotateCcw className="h-4 w-4" />
              Edit Again
            </Button>
            <Button type="button" onClick={() => void approve()} disabled={saving}>
              {saving ? "Saving…" : "Approve & Save"}
            </Button>
          </div>
        </div>
      )}

      {busy && (
        <div className="space-y-2" role="status" aria-live="polite">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
          </div>
          <p className="text-xs text-muted-foreground">{progress}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {!draft && !busy && (
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      )}
    </section>
  );
}
