import { picture } from "./cast";
import { TITLES } from "./titles";

/** Game of Thrones: a walk through a snowstorm between banners, up to a wall of ice. */
export const WINTER_TITLE = TITLES.snow;

export const BANNERS = [
  { drive: "1sr3YatYUDex13Ze1raxygoneKrMWhuqd", image: picture("nights") },
  { drive: "17LpYtheE5MdiEMNPJr9_suV6hiEg8NJ0", image: picture("fire") },
  { drive: "13vm53hb4Zpfq4U8Cpoa10wmY0WyflGsu", image: picture("north") },
  { drive: "1gghlqJWot0nAjWdsJnpQ2n22qUeHvTnb", image: picture("gotred") },
  { drive: "1qomU7NM0W1fQp32iJ89wC3s8uAUYFQE7", image: picture("castle") },
  { drive: "1Bbc7Q5VYHlQGVscEPrtRg_2YNSc644-4", image: picture("wic") },
];

export const WALL_AT = BANNERS.length + 1;
export const WINTER_END = WALL_AT + 1.35;
export const WINTER_CHAPTERS = [{ at: 0, label: "البداية" }, ...BANNERS.map((_, i) => ({ at: i + 1, label: `الراية ${i + 1}` })), { at: WALL_AT, label: "الجدار" }];
