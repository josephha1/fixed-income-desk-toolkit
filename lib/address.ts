/** Where the site lives. The address in EDIT-THE-SITE.json comes first. Without one, Vercel gives a name while it builds. Shared links and search engines need the full address. */
import { SITE } from "./site";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const ADDRESS = SITE.address ?? (host ? `https://${host}` : "http://localhost:3000");
