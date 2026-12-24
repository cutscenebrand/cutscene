// Read by the storefront and by the server, so the price shown is the price charged.
export const POSTER_PRICES = { small: 150, large: 250 };

export const posterPrice = (size?: string): number =>
  String(size || "").includes("20*30") ? POSTER_PRICES.small : POSTER_PRICES.large;
