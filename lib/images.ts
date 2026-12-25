// Archive photos are in the public domain. The Unsplash photos are free to use under the Unsplash License.
export const IMAGES = {
  towers: { src: "/images/towers.jpg", credit: "Office towers, Unsplash" },
  offices: { src: "/images/offices.jpg", credit: "Office towers, Unsplash" },
  newspaper: { src: "/images/newspaper.jpg", credit: "Business pages, Unsplash" },
  floorToday: { src: "/images/floor-today.jpg", credit: "New York Stock Exchange, Carol M. Highsmith, Library of Congress" },
  exchange: { src: "/images/exchange.jpg", credit: "New York Stock Exchange, Carol M. Highsmith, Library of Congress" },
  floor: { src: "/images/floor.jpg", credit: "New York Stock Exchange traders, Thomas J. O'Halloran, Library of Congress" },
  hidden: { src: "/images/hidden.jpg", credit: "Exchange floor, shot with a hidden camera, Library of Congress" },
  ticker: { src: "/images/ticker.jpg", credit: "Ticker control station, New York Stock Exchange, Library of Congress" },
  treasury: { src: "/images/treasury.jpg", credit: "US Treasury Department, Cornell University Library" },
  fed: { src: "/images/fed.jpg", credit: "Federal Reserve, Washington" },
  note: { src: "/images/note.jpg", credit: "Proof of an 1863 $500 gold certificate, National Museum of American History" },
  certificate: { src: "/images/certificate.jpg", credit: "1882 $5,000 gold certificate, National Museum of American History" },
  woolworth: { src: "/images/woolworth.jpg", credit: "Woolworth Building, Carol M. Highsmith, Library of Congress" },
} as const;
export type ImageName = keyof typeof IMAGES;
