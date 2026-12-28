// Every photo on the site, with where it came from and why it may be used. The Legal page shows this list. All of the photos are
// decoration: no number on the site comes from a picture. A new photo needs all four entries before it goes online.
const LOC = "Library of Congress";
export const IMAGES = {
  floor: { src: "/images/floor.webp", credit: `New York Stock Exchange traders, Thomas J. O'Halloran, ${LOC}`, license: "Public domain", source: "https://commons.wikimedia.org/wiki/File:NY_stock_exchange_traders_floor_LC-U9-10548-6.jpg" },
  hidden: { src: "/images/hidden.webp", credit: `Exchange floor, 1907, ${LOC}`, license: "Public domain", source: "https://commons.wikimedia.org/wiki/File:The_floor_of_the_New_York_Stock_Exchange,_secretly_shot_with_a_camera_hidden_in_the_photographer's_sleeve_LCCN2006685055.jpg" },
  ticker: { src: "/images/ticker.webp", credit: `Ticker control station, New York Stock Exchange, ${LOC}`, license: "Public domain", source: "https://commons.wikimedia.org/wiki/File:Automatic_ticker_apparatus,_New_York_Stock_Exchange._Central_control_station_LCCN2013647237.jpg" },
  floorToday: { src: "/images/floor-today.webp", credit: `New York Stock Exchange, Carol M. Highsmith, ${LOC}`, license: "No known restrictions", source: "https://commons.wikimedia.org/wiki/File:No_Known_Restrictions_Trading_Floor,_New_York_Stock_Exchange_(Highsmith_LOC)_(6718386525).jpg" },
  chrysler: { src: "/images/chrysler.webp", credit: `Chrysler Building, Carol M. Highsmith, ${LOC}`, license: "Public domain", source: "https://commons.wikimedia.org/wiki/File:Chrysler_Building_spire,_Manhattan,_by_Carol_Highsmith_(LOC_highsm.04444).jpg" },
  treasury: { src: "/images/treasury.webp", credit: "US Treasury Department, Cornell University Library", license: "No known restrictions", source: "https://commons.wikimedia.org/wiki/File:U.S._Treasury_Department_(3678969098).jpg" },
  boardroom: { src: "/images/boardroom.webp", credit: "The door to the Fed's meeting room, Federal Reserve", license: "Public domain", source: "https://commons.wikimedia.org/wiki/File:The_Entrance_to_the_FOMC_Board_Room.jpg" },
  towers: { src: "/images/towers.webp", credit: "Office towers, Unsplash", license: "Unsplash License", source: "https://images.unsplash.com/photo-1449157291145-7efd050a4d0e" },
  offices: { src: "/images/offices.webp", credit: "Office towers, Unsplash", license: "Unsplash License", source: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab" },
  newspaper: { src: "/images/newspaper.webp", credit: "Business pages, Unsplash", license: "Unsplash License", source: "https://images.unsplash.com/photo-1444653614773-995cb1ef9efa" },
  bills: { src: "/images/bills.webp", credit: "US dollar bills, Unsplash", license: "Unsplash License", source: "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e" },
  coins: { src: "/images/coins.webp", credit: "Coins, Unsplash", license: "Unsplash License", source: "https://images.unsplash.com/photo-1534951009808-766178b47a4f" },
} as const;
export type ImageName = keyof typeof IMAGES;
