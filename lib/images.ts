// Archive photos are in the public domain. The Unsplash photos are free to use under the Unsplash License.
export const IMAGES = {
  towers: { src: "/images/towers.jpg", credit: "Office towers, Unsplash" },
  offices: { src: "/images/offices.jpg", credit: "Office towers, Unsplash" },
  newspaper: { src: "/images/newspaper.jpg", credit: "Business pages, Unsplash" },
  floorToday: { src: "/images/floor-today.jpg", credit: "New York Stock Exchange, Carol M. Highsmith, Library of Congress" },
  exchange: { src: "/images/exchange.jpg", credit: "New York Stock Exchange, Carol M. Highsmith, Library of Congress" },
  floor: { src: "/images/floor.jpg", credit: "New York Stock Exchange, Carol M. Highsmith, Library of Congress" },
  hidden: { src: "/images/hidden.jpg", credit: "New York Stock Exchange, Carol M. Highsmith, Library of Congress" },
  ticker: { src: "/images/ticker.jpg", credit: "New York Stock Exchange, Carol M. Highsmith, Library of Congress" },
  treasury: { src: "/images/treasury.jpg", credit: "Office towers, Unsplash" },
  fed: { src: "/images/fed.jpg", credit: "Office towers, Unsplash" },
  note: { src: "/images/note.jpg", credit: "US dollar bills, Unsplash" },
  certificate: { src: "/images/certificate.jpg", credit: "US dollar bills, Unsplash" },
  woolworth: { src: "/images/woolworth.jpg", credit: "Office towers, Unsplash" },
} as const;
export type ImageName = keyof typeof IMAGES;
