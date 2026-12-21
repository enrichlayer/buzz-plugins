# Public web preview recovery

The Verticalint Worker returns a small Open Graph page to Buzz's public page reader. It accepts
`GET /v2/<hostname>/<path>?<query>` for HTTPS pages. Older clients can still use the v1 product endpoint.
The Worker returns only escaped title and optional image metadata. Buzz fetches the image directly.

The plugin and Worker use the same URL checks in `unfurl/src/public-page.ts`. The Worker validates up to
four redirects individually, sends no caller credentials or cookies, and requests only public destinations.
Keep [strictly public fetch](https://developers.cloudflare.com/workers/configuration/compatibility-flags/#global-fetch-strictly-public)
enabled. Cloudflare enforces private IP restrictions on the deployed edge. Do not expose a local development
server to other callers. The service has no private network bindings.

The endpoint is public. It limits requests to 30 per minute per client IP per location. Worker observability
is off, responses specify no-store, and URL fragments are omitted. Paths and query strings can contain
sensitive data even after filtering. Never log them. Pages requiring authentication, JavaScript or a human
challenge can still produce no result.

## Deployment

Confirm the Verticalint account with `cf --verticalint accounts get` and check that Wrangler
has Workers write access to the account in wrangler.toml. Run `npm test -- helpers/product-preview unfurl`
at the repository root. From this folder run `npx wrangler@4.103.0 deploy`. Redeploy for shared URL rule changes too.
Check a non-product page, a product page and rejection of an invalid host. Deploy before releasing the plugin.
