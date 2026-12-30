import type { GetDispositifResponse } from "./modules/dispositif";

export const CDN_CACHE_CONTROL = "public, max-age=0, s-maxage=31536000";

export const cdnCacheTags = {
  content: (contentId: string) => `content-${contentId}`,
  structure: (structureId: string) => `structure-${structureId}`,
  contentLists: "content-lists",
  themesAndNeeds: "themes-needs",
  languages: "languages",
};

export const getContentCacheTags = (dispositif: GetDispositifResponse): string[] => {
  // Sponsors that are not populated come back as a bare structure id.
  const sponsors: unknown[] = [dispositif.mainSponsor, ...(dispositif.sponsors || [])];
  const structureIds = sponsors
    .map((sponsor) =>
      typeof sponsor === "string"
        ? sponsor
        : (sponsor as { _id?: unknown } | null)?._id?.toString(),
    )
    .filter((id): id is string => !!id);
  return [
    cdnCacheTags.content(dispositif._id.toString()),
    cdnCacheTags.themesAndNeeds,
    ...[...new Set(structureIds)].map(cdnCacheTags.structure),
  ];
};
