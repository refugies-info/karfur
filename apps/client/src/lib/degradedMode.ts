import type { ServerResponse } from "node:http";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

// Read at request time so it can be switched on Cloud Run without a rebuild.
export const isDegradedMode = () => process.env.DEGRADED_MODE === "true";

export const isBuildPhase = () => process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;

// 503 is never cached by Cloud CDN: the copy already cached keeps being served
// and the page recovers by itself once the backend is back.
export const setServiceUnavailable = (res: ServerResponse) => {
  res.statusCode = 503;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Retry-After", "60");
};
