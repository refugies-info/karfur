import type { GetDispositifResponse } from "./modules/dispositif";

// No time-based expiry: entries live until purged by tag. max-age=0 makes browsers revalidate.
export const CDN_CACHE_CONTROL = "public, max-age=0, s-maxage=31536000";

export const cdnCacheTags = {
  content: (contentId: string) => `content-${contentId}`,
  structure: (structureId: string) => `structure-${structureId}`,
  contentLists: "content-lists",
  themesAndNeeds: "themes-needs",
};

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
