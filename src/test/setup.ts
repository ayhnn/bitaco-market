import "@testing-library/jest-dom/vitest";
import { registerLocaleBundle } from "@/lib/i18n";
import { arBundle } from "@/lib/i18n/ar";
import { kuBundle } from "@/lib/i18n/ku";

registerLocaleBundle("ku", kuBundle);
registerLocaleBundle("ar", arBundle);

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
