import { CDN_CACHE_CONTROL } from "@refugies-info/api-types";
import type { Controller } from "tsoa";

/** Only for responses that are the same for every anonymous caller. */
export const allowCdnCache = (controller: Controller, cacheTags: string[]) => {
  controller.setHeader("Cache-Control", CDN_CACHE_CONTROL);
  controller.setHeader("Cache-Tag", cacheTags.join(","));
};

/** Purges once the write succeeded, before answering: Cloud Run throttles CPU after the response. */
export const thenPurgeCdn = async <T>(
  write: Promise<T>,
  purge: () => Promise<void>,
): Promise<T> => {
  const result = await write;
  await purge();
  return result;
};
