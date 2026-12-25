/** Where the site lives. Vercel gives this name while it builds. Shared links and search engines need the full address. */
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const ADDRESS = host ? `https://${host}` : "http://localhost:3000";
