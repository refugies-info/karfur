import type { IncomingMessage, ServerResponse } from "node:http";
import {
  CDN_CACHE_CONTROL,
  DispositifStatus,
  type GetDispositifResponse,
  getContentCacheTags,
  ViewsType,
} from "@refugies-info/api-types";
import { useEffect } from "react";
import API from "~/utils/API";

export const updateNbViews = (dispositif: GetDispositifResponse) => {
  if (dispositif.status === DispositifStatus.ACTIVE) {
    return API.addDispositifViews(dispositif._id.toString(), { types: [ViewsType.WEB] });
  }
  return null;
};

// A page served from the CDN never reaches getServerSideProps.
export const useDispositifView = (dispositif: GetDispositifResponse | null) => {
  const dispositifId = dispositif?._id.toString();
  useEffect(() => {
    if (dispositif) updateNbViews(dispositif);
  }, [dispositifId]);
};

// The HTML rendered for a logged-in visitor embeds their user data.
export const setPublicCacheHeaders = (
  req: IncomingMessage & { cookies: Partial<Record<string, string>> },
  res: ServerResponse,
  dispositif: GetDispositifResponse,
) => {
  if (req.cookies.authorization || dispositif.status !== DispositifStatus.ACTIVE) return;
  res.setHeader("Cache-Control", CDN_CACHE_CONTROL);
  res.setHeader("Cache-Tag", getContentCacheTags(dispositif).join(","));
};
