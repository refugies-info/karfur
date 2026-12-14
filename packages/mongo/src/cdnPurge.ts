import { cdnCacheTags } from "@refugies-info/api-types";

const METADATA_URL = "http://metadata.google.internal/computeMetadata/v1";

type InvalidationRule = { cacheTags: string[] } | { path: string };

const readMetadata = (path: string) =>
  fetch(`${METADATA_URL}/${path}`, { headers: { "Metadata-Flavor": "Google" } }).then(
    (response) => {
      if (!response.ok) throw new Error(`metadata ${path}: ${response.status}`);
      return response;
    },
  );

/**
 * Invalidates Cloud CDN entries on every URL map listed in CDN_URL_MAPS (comma separated).
 * No-op when the variable is unset (local, CI). Never throws: a failed purge must not fail the
 * write that triggered it, it only leaves a stale page until the next purge.
 */
export const purgeCdn = async (rule: InvalidationRule): Promise<void> => {
  const urlMaps = (process.env.CDN_URL_MAPS || "").split(",").filter(Boolean);
  if (urlMaps.length === 0) return;

  try {
    const [projectId, accessToken] = await Promise.all([
      readMetadata("project/project-id").then((response) => response.text()),
      readMetadata("instance/service-accounts/default/token")
        .then((response) => response.json())
        .then((token: { access_token: string }) => token.access_token),
    ]);

    await Promise.all(
      urlMaps.map(async (urlMap) => {
        const response = await fetch(
          `https://compute.googleapis.com/compute/v1/projects/${projectId}/global/urlMaps/${urlMap}/invalidateCache`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
            body: JSON.stringify(rule),
          },
        );
        if (!response.ok) throw new Error(`${urlMap}: ${response.status} ${await response.text()}`);
      }),
    );
  } catch (error) {
    console.error("[purgeCdn]", { rule, error: String(error) });
  }
};

/** A content page and the content lists (mobile app) it appears in. */
export const purgeContentFromCdn = (contentId: string) =>
  purgeCdn({ cacheTags: [cdnCacheTags.content(contentId), cdnCacheTags.contentLists] });
