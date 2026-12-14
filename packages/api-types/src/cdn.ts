import type { GetDispositifResponse } from "./modules/dispositif";

/**
 * Cloud CDN keeps public responses until they are purged by cache tag: there is no time-based
 * expiry. Browsers always revalidate (max-age=0) so a purge reaches visitors right away.
 */
export const CDN_CACHE_CONTROL = "public, max-age=0, s-maxage=31536000";

export const cdnCacheTags = {
  content: (contentId: string) => `content-${contentId}`,
  structure: (structureId: string) => `structure-${structureId}`,
  contentLists: "content-lists",
  themesAndNeeds: "themes-needs",
};

/** Everything a content response renders, so any of these writes purges it. */
export const getContentCacheTags = (dispositif: GetDispositifResponse): string[] => {
  const structureIds = [dispositif.mainSponsor, ...(dispositif.sponsors || [])]
    .map((sponsor) => (sponsor && "_id" in sponsor ? sponsor._id?.toString() : undefined))
    .filter((id): id is string => !!id);
  return [
    cdnCacheTags.content(dispositif._id.toString()),
    cdnCacheTags.themesAndNeeds,
    ...[...new Set(structureIds)].map(cdnCacheTags.structure),
  ];
};
