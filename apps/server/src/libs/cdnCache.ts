import { CDN_CACHE_CONTROL } from "@refugies-info/api-types";
import type { Controller } from "tsoa";

export const allowCdnCache = (controller: Controller, cacheTags: string[]) => {
  controller.setHeader("Cache-Control", CDN_CACHE_CONTROL);
  controller.setHeader("Cache-Tag", cacheTags.join(","));
};

// Awaited before answering: Cloud Run throttles CPU once the response is sent.
export const thenPurgeCdn = async <T>(
  write: Promise<T>,
  purge: () => Promise<void>,
): Promise<T> => {
  const result = await write;
  await purge();
  return result;
};
