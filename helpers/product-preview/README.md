# Public product previews

The Verticalint Worker serves a small Open Graph page that Buzz's public page reader can read
when the storefront answers 429. The public endpoint accepts only GET requests for
`/v1/kodak/<product-handle>/<numeric-variant>`. The only upstream is www.kodak.retopro.co.
The Worker fetches the public page without forwarding cookies, request headers or redirects.
It returns a title and a same-store image URL under `/cdn/shop/`. Buzz fetches the image directly.

The Worker caches successful responses at the edge for one hour and failures for one minute.
It limits cache misses to 30 per minute per client IP at each location. Worker observability is off.
Avoid logging links, adding arbitrary URL parameters or forwarding caller credentials.
Adding another store requires an explicit host and image policy in the Worker and plugin.

## Deployment

Confirm the Verticalint account with `cf --verticalint accounts get` and check that Wrangler
has Workers write access to the account in wrangler.toml. Run `npm test -- helpers/product-preview unfurl`
at the repository root. From this folder run `npx wrangler@4.103.0 deploy`.
Verify a public variant returns only the two Open Graph tags and unknown stores return 404.
Deploy the service before releasing the plugin. A service failure leaves the product link usable.
