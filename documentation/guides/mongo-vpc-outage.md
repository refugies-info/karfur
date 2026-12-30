# Mongo / VPC connector outage procedure

What to do when MongoDB Atlas or the VPC connector `ri-mongo-connector` stops answering, so that Cloud CDN keeps serving the site.

## How the site behaves during an outage

| Page | Behaviour |
| --- | --- |
| Content pages (`/<locale>/demarche/<id>`, `/<locale>/dispositif/<id>`) and their `/_next/data/<build>/<locale>/…json` | Cached by the CDN with `s-maxage=1y` and purged by `Cache-Tag` only. A cached page stays served. An uncached page answers **503** (`no-store`), never 404: a 503 is not cached, so the page recovers by itself. |
| Home (`/` and every `/<locale>`) | ISR. When the API fails, `getStaticProps` throws and Next keeps serving the last good page. The CDN refetches it every 10 minutes and gets the same good page back. |
| Search (`/<locale>/recherche`) | Never cached. Answers **503** when Mongo fails or when `DEGRADED_MODE` is on. |
| API `GET /langues`, `/themes`, `/needs`, content lists | Cached by the CDN, purged by `Cache-Tag` on write. |

Cloud CDN does not reliably serve a stale copy when the origin answers 5xx, and does not serve stale copies of `s-maxage` responses at all (see the [Cloud CDN caching docs](https://cloud.google.com/cdn/docs/caching)). So the cache only protects what is **already cached and not purged**: avoid every purge during an outage.

## Do not

- **Do not deploy** the frontend or the backend: every Cloud Build deploy purges `/*` from the CDN. The `_next/static` chunks are served by the frontend container, not by a bucket, so the purge cannot be narrowed.
- Do not purge `/*` by hand.

## Degraded mode

`DEGRADED_MODE=true` is read at request time on both services. Changing it creates a new Cloud Run revision from the same image, without Cloud Build, so **without any CDN purge**.

- Frontend: the home is no longer regenerated, search answers 503 without querying Mongo.
- Backend: `POST /dispositifs/:id/views` answers 204 without writing, `POST /tts` answers 503, and every `/user/*` route (sign-up, login, account management) answers 503 with the code `SERVICE_OVERLOADED`, which the login and sign-up screens show as "Le site est en surcharge, revenez plus tard."

```bash
# On
gcloud run services update frontend-prod --region europe-west1 --project refugies-info --update-env-vars DEGRADED_MODE=true
gcloud run services update backend-prod --region europe-west1 --project refugies-info --update-env-vars DEGRADED_MODE=true

# Off
gcloud run services update frontend-prod --region europe-west1 --project refugies-info --remove-env-vars DEGRADED_MODE
gcloud run services update backend-prod --region europe-west1 --project refugies-info --remove-env-vars DEGRADED_MODE
```

Use `frontend-stag` / `backend-stag` to test on staging.

## Restart the frontend without purging

A new revision starts fresh instances from the same build, so the cached HTML still matches the chunks. They serve the home generated at build time, then regenerate it.

```bash
gcloud run services update frontend-prod --region europe-west1 --project refugies-info --update-labels restarted-at=$(date +%s)
```

## Purge only the home

Only needed if a wrong home got cached (for example one rendered with empty statistics). Do it once the API answers again, otherwise the CDN fetches the home from the origin while it is still down.

```bash
for path in / /fr /en /ps /fa /ti /ru /ar /uk "/_next/data/*"; do
  gcloud compute url-maps invalidate-cdn-cache url-map-prod-https --path "$path" --async --project refugies-info
done
```

`/_next/data/*` covers the home data of every locale, along with the content pages' data, which is refetched on the next client navigation.

The cache key does not depend on cookies other than `authorization` nor on `Accept-Language` (`localeDetection` is off), so `/` and each `/<locale>` are distinct cache entries, all purged above.

## Purge one content page in every locale

Content pages carry the same `Cache-Tag` in every locale, so one purge covers all of them:

```bash
gcloud compute url-maps invalidate-cdn-cache url-map-prod-https --tags content-<id> --async --project refugies-info
```
