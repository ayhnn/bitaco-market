import { useState } from "react";
import { Download, Share, Wifi, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useOnlineStatus, usePWAInstall } from "@/lib/use-pwa";

export function PWAInstallButton({ variant = "header" }: { variant?: "header" | "drawer" }) {
  const { canInstall, isIOS, promptInstall } = usePWAInstall();
  const { t } = useI18n();
  const [showIOSHelp, setShowIOSHelp] = useState(false);

  if (!canInstall) return null;

  const handleClick = async () => {
    if (isIOS) {
      setShowIOSHelp((open) => !open);
      return;
    }
    await promptInstall();
  };

  if (variant === "drawer") {
    return (
      <div className="mt-4 rounded-2xl border border-primary/20 bg-secondary/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-foreground">{t("installAppTitle")}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              {t("installAppDescription")}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={handleClick}
            className="h-8 shrink-0 rounded-full px-3 text-xs font-bold"
          >
            <Download className="h-3.5 w-3.5" />
            {t("installApp")}
          </Button>
        </div>
        {showIOSHelp && (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-white p-2 text-[11px] text-foreground">
            <Share className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{t("iosInstallSteps")}</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="relative hidden sm:block">
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-lime-300/35 bg-lime-400/15 px-3 text-xs font-bold text-lime-200 transition-colors hover:bg-lime-400/25 sm:h-9"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden xl:inline">{t("installApp")}</span>
      </button>
      {showIOSHelp && (
        <div className="absolute end-0 top-11 z-50 w-64 rounded-2xl border border-border bg-white p-3 text-foreground shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-extrabold">{t("iosInstallTitle")}</p>
            <button
              type="button"
              onClick={() => setShowIOSHelp(false)}
              aria-label={t("close")}
              className="rounded-full p-1 text-muted-foreground hover:bg-surface"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            {t("iosInstallSteps")}
          </p>
        </div>
      )}
    </div>
  );
}

export function OfflineIndicator() {
  const { isOnline, justReconnected } = useOnlineStatus();
  const { t } = useI18n();

  if (isOnline && !justReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-18 z-50 flex justify-center px-4 lg:bottom-4"
    >
      <div
        className={`pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold shadow-lg ${
          isOnline
            ? "bg-emerald-600 text-white"
            : "border border-amber-300 bg-amber-950 text-amber-50"
        }`}
      >
        {isOnline ? (
          <Wifi className="h-3.5 w-3.5" />
        ) : (
          <WifiOff className="h-3.5 w-3.5 text-amber-300" />
        )}
        <span>
          {isOnline ? t("backOnline") : `${t("offlineTitle")} · ${t("offlineDescription")}`}
        </span>
      </div>
    </div>
  );
}
