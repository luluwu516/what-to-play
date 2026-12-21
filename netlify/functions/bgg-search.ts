// Netlify Function (v2): proxies BGG search so the browser doesn't need to
// handle CORS or hold the API token. The logic lives in bgg-core's handleBgg,
// shared with the Vite dev server.

import { handleBgg } from "../../src/lib/bgg-core";
import { isSameOrigin, forbidden } from "../shared/guard";

export default async (req: Request): Promise<Response> => {
  if (!isSameOrigin(req)) return forbidden();
  const { status, body } = await handleBgg(
    "search",
    new URL(req.url).searchParams,
    process.env.BGG_API_TOKEN,
  );
  return Response.json(body, { status });
};

export const config = { path: "/api/bgg/search" };
