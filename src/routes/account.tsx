import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, RotateCcw, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/lib/cart";
import { checkoutSchema } from "@/lib/checkout-schema";
import { useI18n } from "@/lib/i18n";
import {
  readCustomerDetails,
  saveCustomerDetails,
  type CustomerDetails,
} from "@/lib/customer-profile";

const EMPTY_DETAILS: CustomerDetails = {
  customerName: "",
  phoneNumber: "",
  deliveryAddress: "",
};

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Account — Bitaco Market" },
      { name: "description", content: "Manage your saved delivery details and previous order." },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { hasLastOrder, repeatLastOrder } = useCart();
  const { t } = useI18n();
  const [details, setDetails] = useState<CustomerDetails>(EMPTY_DETAILS);
  const [error, setError] = useState("");

  useEffect(() => {
    setDetails({ ...EMPTY_DETAILS, ...readCustomerDetails() });
  }, []);

  const updateField = (field: keyof CustomerDetails, value: string) => {
    setDetails((current) => ({ ...current, [field]: value }));
    setError("");
  };

  const saveDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = checkoutSchema.safeParse(details);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your details.");
      return;
    }
    saveCustomerDetails(parsed.data);
    setDetails(parsed.data);
    toast.success(t("detailsSaved"));
  };

  return (
    <div className="min-h-[65vh] bg-background py-7 sm:py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mb-6">
          <p className="section-eyebrow">{t("account")}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-foreground sm:text-3xl">
            {t("account")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("savedDetails")}</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-5">
          <section className="rounded-3xl border border-border/80 bg-white p-5 shadow-sm sm:p-6 lg:col-span-3">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-primary">
                <UserRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-bold text-foreground">{t("customer")}</h2>
                <p className="text-xs text-muted-foreground">Guest profile</p>
              </div>
            </div>
            <form onSubmit={saveDetails} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="account-name">{t("fullName")}</Label>
                <Input
                  id="account-name"
                  autoComplete="name"
                  value={details.customerName}
                  onChange={(event) => updateField("customerName", event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="account-phone">{t("phone")}</Label>
                <Input
                  id="account-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={details.phoneNumber}
                  onChange={(event) => updateField("phoneNumber", event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="account-address">{t("address")}</Label>
                <Textarea
                  id="account-address"
                  rows={3}
                  autoComplete="street-address"
                  value={details.deliveryAddress}
                  onChange={(event) => updateField("deliveryAddress", event.target.value)}
                />
              </div>
              {error && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full rounded-full sm:w-auto">
                {t("saveDetails")}
              </Button>
            </form>
          </section>

          <aside className="space-y-4 lg:col-span-2">
            <section className="rounded-3xl border border-border/80 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="font-bold text-foreground">{t("lastOrder")}</h2>
              {hasLastOrder ? (
                <>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t("repeatLastOrderDescription")}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4 w-full rounded-full"
                    onClick={repeatLastOrder}
                  >
                    <RotateCcw className="h-4 w-4" />
                    {t("repeatOrder")}
                  </Button>
                </>
              ) : (
                <>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Your order history will appear after your first order.
                  </p>
                  <Button asChild variant="outline" className="mt-4 w-full rounded-full">
                    <Link to="/shop" search={{ category: undefined, q: undefined }}>
                      {t("browse")} <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </Link>
                  </Button>
                </>
              )}
            </section>
            <p className="rounded-2xl bg-secondary/70 p-4 text-xs leading-relaxed text-secondary-foreground">
              Your profile is saved only in this browser on this device. No customer account is
              required to shop.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
