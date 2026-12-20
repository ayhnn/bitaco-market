import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminI18n } from "@/lib/admin-i18n";

interface AdminAuthScreenProps {
  setupMode: "env" | "claimed" | "unclaimed";
  email: string;
  password: string;
  authError: string;
  busy: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function AdminAuthScreen({
  setupMode,
  email,
  password,
  authError,
  busy,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: AdminAuthScreenProps) {
  const { ta } = useAdminI18n();
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="bg-surface px-4 py-14 sm:py-20">
      <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {ta("brand")}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-foreground">{ta("title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {setupMode === "unclaimed" ? ta("setupPrompt") : ta("signInPrompt")}
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="admin-email">{ta("email")}</Label>
            <Input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              dir="ltr"
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="admin-password">
              {setupMode === "unclaimed" ? ta("createPasswordLabel") : ta("passwordLabel")}
            </Label>
            <div className="relative">
              <Input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={setupMode === "unclaimed" ? "new-password" : "current-password"}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                minLength={setupMode === "unclaimed" ? 8 : 1}
                dir="ltr"
                className="pr-11"
                value={password}
                onChange={(event) => onPasswordChange(event.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? ta("hidePassword") : ta("showPassword")}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {authError && (
            <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {authError}
            </p>
          )}
          <Button type="submit" className="h-11 w-full" disabled={busy}>
            {busy
              ? setupMode === "unclaimed"
                ? ta("creatingAccount")
                : ta("signingIn")
              : setupMode === "unclaimed"
                ? ta("setUpAdmin")
                : ta("signIn")}
          </Button>
        </form>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{ta("securityNote")}</p>
      </div>
    </div>
  );
}
