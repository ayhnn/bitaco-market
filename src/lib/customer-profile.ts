export interface CustomerDetails {
  customerName: string;
  phoneNumber: string;
  deliveryAddress: string;
}

export const CUSTOMER_DETAILS_KEY = "bitaco-market-checkout-details-v1";

export function readCustomerDetails(): Partial<CustomerDetails> {
  try {
    const saved = window.localStorage.getItem(CUSTOMER_DETAILS_KEY);
    if (!saved) return {};
    const parsed: unknown = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object") return {};
    const details = parsed as Partial<CustomerDetails>;
    return {
      ...(typeof details.customerName === "string" && { customerName: details.customerName }),
      ...(typeof details.phoneNumber === "string" && { phoneNumber: details.phoneNumber }),
      ...(typeof details.deliveryAddress === "string" && {
        deliveryAddress: details.deliveryAddress,
      }),
    };
  } catch {
    return {};
  }
}

export function saveCustomerDetails(details: CustomerDetails): void {
  try {
    window.localStorage.setItem(CUSTOMER_DETAILS_KEY, JSON.stringify(details));
  } catch {
    // The form remains usable when browser storage is unavailable.
  }
}
