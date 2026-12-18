import { lazy, Suspense, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { KeyRound, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { StoreSettings } from "@/data/products";
import { useAdminI18n } from "@/lib/admin-i18n";

const R2ImageSync = lazy(() =>
  import("@/components/admin/R2ImageSync").then((m) => ({ default: m.R2ImageSync })),
);
const R2MediaCleaner = lazy(() =>
  import("@/components/admin/R2MediaCleaner").then((m) => ({ default: m.R2MediaCleaner })),
);

interface AdminSettingsPanelProps {
  settingsDraft: StoreSettings;
  setSettingsDraft: Dispatch<SetStateAction<StoreSettings | null>>;
  setupMode: "env" | "claimed" | "unclaimed";
  busy: boolean;
  imageUploading: boolean;
  previewReadOnly: boolean;
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
  onCurrentPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onConfirmNewPasswordChange: (value: string) => void;
  onSaveSettings: (event: FormEvent<HTMLFormElement>) => void;
  onPasswordChange: (event: FormEvent<HTMLFormElement>) => void;
  onRefreshAdminData: () => Promise<void>;
}

export function AdminSettingsPanel({
  settingsDraft,
  setSettingsDraft,
  setupMode,
  busy,
  imageUploading,
  previewReadOnly,
  currentPassword,
  newPassword,
  confirmNewPassword,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmNewPasswordChange,
  onSaveSettings,
  onPasswordChange,
  onRefreshAdminData,
}: AdminSettingsPanelProps) {
  const { ta } = useAdminI18n();

  return (
    <div className="mt-4 space-y-6">
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
        <h2 className="text-lg font-bold text-foreground">{ta("settingsTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{ta("settingsSubtitle")}</p>
        <form onSubmit={onSaveSettings} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="setting-whatsapp">{ta("whatsappNumber")}</Label>
            <Input
              id="setting-whatsapp"
              dir="ltr"
              value={settingsDraft.whatsappNumber}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft ? { ...draft, whatsappNumber: event.target.value } : draft,
                )
              }
              placeholder={ta("whatsappPlaceholder")}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="setting-phone">{ta("storePhone")}</Label>
            <Input
              id="setting-phone"
              dir="ltr"
              value={settingsDraft.storePhone}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft ? { ...draft, storePhone: event.target.value } : draft,
                )
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="setting-delivery-fee">{ta("deliveryFee")}</Label>
            <Input
              id="setting-delivery-fee"
              type="number"
              min="0"
              dir="ltr"
              value={settingsDraft.deliveryFeeIqd ?? ""}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft
                    ? {
                        ...draft,
                        deliveryFeeIqd:
                          event.target.value === "" ? null : Number(event.target.value),
                      }
                    : draft,
                )
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="setting-minimum">{ta("minimumOrder")}</Label>
            <Input
              id="setting-minimum"
              type="number"
              min="0"
              dir="ltr"
              value={settingsDraft.minimumOrderIqd}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft ? { ...draft, minimumOrderIqd: Number(event.target.value) } : draft,
                )
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="setting-free-threshold">{ta("freeDeliveryThresholdLabel")}</Label>
            <Input
              id="setting-free-threshold"
              type="number"
              min="0"
              dir="ltr"
              value={settingsDraft.freeDeliveryThresholdIqd ?? ""}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft
                    ? {
                        ...draft,
                        freeDeliveryThresholdIqd:
                          event.target.value === "" ? null : Number(event.target.value),
                      }
                    : draft,
                )
              }
            />
          </div>
          <div className="flex items-end pb-1">
            <label className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-md border border-input bg-surface px-3 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={settingsDraft.deliveryOpen !== false}
                onChange={(event) =>
                  setSettingsDraft((draft) =>
                    draft ? { ...draft, deliveryOpen: event.target.checked } : draft,
                  )
                }
                className="h-4 w-4 accent-primary"
              />
              <span>{ta("deliveryOpenLabel")}</span>
            </label>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="setting-closed-note">{ta("deliveryClosedNoteLabel")}</Label>
            <Input
              id="setting-closed-note"
              value={settingsDraft.deliveryClosedNote ?? ""}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft ? { ...draft, deliveryClosedNote: event.target.value } : draft,
                )
              }
              placeholder={ta("deliveryClosedNotePlaceholder")}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="setting-zones">{ta("deliveryZones")}</Label>
            <Textarea
              id="setting-zones"
              rows={2}
              value={settingsDraft.deliveryZones}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft ? { ...draft, deliveryZones: event.target.value } : draft,
                )
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="setting-window">{ta("deliveryWindow")}</Label>
            <Input
              id="setting-window"
              value={settingsDraft.deliveryWindow}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft ? { ...draft, deliveryWindow: event.target.value } : draft,
                )
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="setting-hours">{ta("openingHours")}</Label>
            <Input
              id="setting-hours"
              value={settingsDraft.openingHours}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft ? { ...draft, openingHours: event.target.value } : draft,
                )
              }
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="setting-address">{ta("storeAddress")}</Label>
            <Textarea
              id="setting-address"
              rows={2}
              value={settingsDraft.storeAddress}
              onChange={(event) =>
                setSettingsDraft((draft) =>
                  draft ? { ...draft, storeAddress: event.target.value } : draft,
                )
              }
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              className="h-11 w-full sm:w-auto"
              disabled={busy || imageUploading || previewReadOnly}
            >
              <Save className="h-4 w-4" />
              {ta("saveSettings")}
            </Button>
          </div>
        </form>
      </section>

      <Suspense
        fallback={
          <div className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            …
          </div>
        }
      >
        <R2ImageSync
          disabled={busy || imageUploading}
          previewReadOnly={previewReadOnly}
          onSynced={onRefreshAdminData}
        />
        <R2MediaCleaner disabled={busy || imageUploading} previewReadOnly={previewReadOnly} />
      </Suspense>

      {setupMode === "claimed" && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <KeyRound className="h-4 w-4 text-primary" />
            {ta("passwordSectionTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{ta("passwordSectionSubtitle")}</p>
          <form onSubmit={onPasswordChange} className="mt-5 grid max-w-xl gap-4 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="current-admin-password">{ta("currentPassword")}</Label>
              <Input
                id="current-admin-password"
                type="password"
                autoComplete="current-password"
                required
                dir="ltr"
                value={currentPassword}
                onChange={(event) => onCurrentPasswordChange(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-admin-password">{ta("newPassword")}</Label>
              <Input
                id="new-admin-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                dir="ltr"
                value={newPassword}
                onChange={(event) => onNewPasswordChange(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="confirm-admin-password">{ta("confirmNewPassword")}</Label>
              <Input
                id="confirm-admin-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                dir="ltr"
                value={confirmNewPassword}
                onChange={(event) => onConfirmNewPasswordChange(event.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                variant="outline"
                className="h-11 w-full sm:w-auto"
                disabled={busy || previewReadOnly}
              >
                <KeyRound className="h-4 w-4" />
                {busy ? ta("updatingPassword") : ta("updatePassword")}
              </Button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
