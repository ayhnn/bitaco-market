import { createContext, useContext } from "react";

export const FAVORITES_STORAGE_KEY = "bitaco-market-favorites-v1";

export interface FavoritesContextValue {
  favoriteIds: readonly string[];
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (productId: string) => void;
}

export const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function useFavorites(): FavoritesContextValue {
  const context = useContext(FavoritesContext);
  if (!context) throw new Error("useFavorites must be used within a FavoritesProvider");
  return context;
}
