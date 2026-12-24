/** Where each page of the shop is. */
export const pages = {
  Home: () => import("./Home"),
  BoxOffice: () => import("./BoxOffice"),
  Shop: () => import("./Shop"),
  FilmWorld: () => import("./FilmWorld"),
  Watchlist: () => import("./Watchlist"),
  Login: () => import("./Login"),
  Register: () => import("./Register"),
  CreateYourSheet: () => import("./CreateYourSheet"),
  BundlesPage: () => import("./BundlesPage"),
  CartPage: () => import("./CartPage"),
  Checkout: () => import("./Checkout"),
  OrderSuccess: () => import("./OrderSuccess"),
  Account: () => import("./Profile/Account"),
  ViewingHistory: () => import("./Profile/ViewingHistory"),
  SearchResults: () => import("./SearchResults"),
  ProductDetails: () => import("./ProductDetails"),
  InfoPages: () => import("./InfoPages"),
};

/** The pages most visitors go to next, fetched while the first one rests. */
export function fetchNext() {
  if ((navigator as any).connection?.saveData) return;
  const next = [pages.Shop, pages.ProductDetails, pages.FilmWorld, pages.CartPage, pages.BoxOffice, pages.Home, pages.BundlesPage];
  const step = () => { const page = next.shift(); if (page) page().catch(() => {}).then(() => setTimeout(step, 300)); };
  setTimeout(step, 6000);
}
