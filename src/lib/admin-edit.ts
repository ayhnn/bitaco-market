import { createContext, useContext } from "react";
import type { Category, Product } from "@/data/products";
import type { AdminTranslationKey } from "@/lib/admin-i18n";

export interface AdminEditContextValue {
  isAdmin: boolean;
  editMode: boolean;
  busyId: string | null;
  ta: (key: AdminTranslationKey, vars?: Record<string, string | number>) => string;
  setEditMode: (enabled: boolean) => void;
  toggleEditMode: () => void;
  openProductEditor: (product: Product) => void;
  openNewProductEditor: (defaultCategoryId?: string) => void;
  openCategoryEditor: (category: Category) => void;
  openNewCategoryEditor: () => void;
  requestDeleteProduct: (product: Product) => void;
  requestDeleteCategory: (category: Category) => void;
  quickToggleProductFlag: (product: Product, field: "featured" | "available") => Promise<void>;
  quickToggleCategoryFlag: (category: Category) => Promise<void>;
}

export const DEFAULT_ADMIN_EDIT_CONTEXT: AdminEditContextValue = {
  isAdmin: false,
  editMode: false,
  busyId: null,
  ta: () => "",
  setEditMode: () => {},
  toggleEditMode: () => {},
  openProductEditor: () => {},
  openNewProductEditor: () => {},
  openCategoryEditor: () => {},
  openNewCategoryEditor: () => {},
  requestDeleteProduct: () => {},
  requestDeleteCategory: () => {},
  quickToggleProductFlag: async () => {},
  quickToggleCategoryFlag: async () => {},
};

export const AdminEditContext = createContext<AdminEditContextValue>(DEFAULT_ADMIN_EDIT_CONTEXT);

export function useAdminEdit() {
  return useContext(AdminEditContext);
}
