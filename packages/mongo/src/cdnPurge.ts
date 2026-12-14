import { cdnCacheTags } from "@refugies-info/api-types";

const METADATA_URL = "http://metadata.google.internal/computeMetadata/v1";
const PURGE_TIMEOUT_MS = 5000;

type InvalidationRule = { cacheTags: string[] } | { path: string };

const readMetadata = (path: string) =>
  fetch(`${METADATA_URL}/${path}`, {
    headers: { "Metadata-Flavor": "Google" },
    signal: AbortSignal.timeout(PURGE_TIMEOUT_MS),
  }).then((response) => {
    if (!response.ok) throw new Error(`metadata ${path}: ${response.status}`);
    return response;
  });

// Never throws: a failed purge must not fail the write, it only leaves a stale page.
export const purgeCdn = async (rule: InvalidationRule): Promise<void> => {
  const loadBalancers = (process.env.CDN_LOAD_BALANCER_NAMES || "").split(",").filter(Boolean);
  if (loadBalancers.length === 0) return;

  try {
    const [projectId, accessToken] = await Promise.all([
      readMetadata("project/project-id").then((response) => response.text()),
      readMetadata("instance/service-accounts/default/token")
        .then((response) => response.json())
        .then((token: { access_token: string }) => token.access_token),
    ]);

    await Promise.all(
      loadBalancers.map(async (loadBalancer) => {
        const response = await fetch(
          `https://compute.googleapis.com/compute/v1/projects/${projectId}/global/urlMaps/${loadBalancer}/invalidateCache`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
            body: JSON.stringify(rule),
            signal: AbortSignal.timeout(PURGE_TIMEOUT_MS),
          },
        );
        if (!response.ok)
          throw new Error(`${loadBalancer}: ${response.status} ${await response.text()}`);
      }),
    );
  } catch (error) {
    console.error("[purgeCdn]", { rule, error: String(error) });
  }
};

export const purgeContentFromCdn = (contentId: string) =>
  purgeCdn({ cacheTags: [cdnCacheTags.content(contentId), cdnCacheTags.contentLists] });
