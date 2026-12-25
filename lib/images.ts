// Archive photos are in the public domain, or have no known restrictions. The Unsplash photos are free to use under the
// Unsplash License. All of them are decoration: no number on the site comes from a picture.
const LOC = "Library of Congress";
export const IMAGES = {
  floor: { src: "/images/floor.webp", credit: `New York Stock Exchange traders, Thomas J. O'Halloran, ${LOC}` },
  hidden: { src: "/images/hidden.webp", credit: `Exchange floor, 1907, ${LOC}` },
  ticker: { src: "/images/ticker.webp", credit: `Ticker control station, New York Stock Exchange, ${LOC}` },
  floorToday: { src: "/images/floor-today.webp", credit: `New York Stock Exchange, Carol M. Highsmith, ${LOC}` },
  chrysler: { src: "/images/chrysler.webp", credit: `Chrysler Building, Carol M. Highsmith, ${LOC}` },
  treasury: { src: "/images/treasury.webp", credit: "US Treasury Department, Cornell University Library" },
  boardroom: { src: "/images/boardroom.webp", credit: "The door to the Fed's meeting room, Federal Reserve" },
  towers: { src: "/images/towers.webp", credit: "Office towers, Unsplash" },
  offices: { src: "/images/offices.webp", credit: "Office towers, Unsplash" },
  newspaper: { src: "/images/newspaper.webp", credit: "Business pages, Unsplash" },
  bills: { src: "/images/bills.webp", credit: "US dollar bills, Unsplash" },
  coins: { src: "/images/coins.webp", credit: "Coins, Unsplash" },
} as const;
export type ImageName = keyof typeof IMAGES;
