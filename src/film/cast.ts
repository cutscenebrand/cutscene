import { DOORS, PORTAL } from "./timing";

export { CUT, DOORS, FILM_END, NAME, PORTAL, WHITE } from "./timing";
export const picture = (name: string) => `${import.meta.env.BASE_URL}film/${name}.webp`;

export interface Piece {
  /** The product picture's Drive id. The name and price are always read from the live product that uses it. */
  drive: string;
  film: string;
  image: string;
}

/** What hangs in the foyer's lit alcoves. */
export const STOPS: Piece[] = [
  { drive: "1LqcqhyD0XIpyLAkA7to79IdyN6rWdXjf", film: "Spider-Man", image: picture("spider") },
  { drive: "1XrrfGXC4MY8MbN3WosfE2DuoIWzBJghP", film: "Demon Slayer", image: picture("akaza") },
  { drive: "1sr3YatYUDex13Ze1raxygoneKrMWhuqd", film: "Game of Thrones", image: picture("nights") },
  { drive: "1cogZyqfYtWJKbZD6rQnkK17NKrOwWOtf", film: "Michael Jackson", image: picture("thriller") },
  { drive: "1V_5U-kduRJ4IZjHlKSpTxAWGiEVKnzMa", film: "The Walking Dead", image: picture("twd") },
];

/** The posters in the frames: the first ones hang outside, beside the door. */
export const POSTERS: Piece[] = [
  { drive: "1elf0Smhw8xLZ8bOf9dmAjM-gDn0KCX2c", film: "The Godfather", image: picture("poster-godfather") },
  { drive: "1fIgaXw80VGO1O55QcD59KRMdZF8O7NmI", film: "The Batman", image: picture("poster-batman") },
  { drive: "1BYYOEKMLJXorLroB-w5_P-MIq_nSBPQF", film: "Inception", image: picture("poster-inception") },
  { drive: "14rBZZVYM8YnkcaUJ_CBVBPinWKkxF2Q5", film: "Joker", image: picture("poster-joker") },
  { drive: "1gz7F6aJubNzymwNSfjMMGo58JNgMS765", film: "Fight Club", image: picture("poster-fightclub") },
  { drive: "1vYjyRL6OdXn-ZPXEWZdLxEv9SbTz9RbR", film: "Nobody", image: picture("poster-nobody") },
  { drive: "14lbdylivY85M2nsCbg8tvL_-hG2rPfab", film: "American Psycho", image: picture("poster-psycho") },
  { drive: "1_-mNcgaJk_2LReiPNFwtl_D_xSI456yA", film: "The Brutalist", image: picture("poster-brutalist") },
];


export const CHAPTERS = [
  { at: 0, label: "البداية" },
  { at: DOORS + 0.2, label: "المعروض" },
  { at: PORTAL + 0.35, label: "القاعة" },
];
