# Private previews

A separate Worker from public web recovery. Only the current viewer's OAuth grant can fetch a record.
The plugin sends a provider, kind and ID. The provider modules choose the URL and allowed operation.
No shared CRM API key or Intercom workspace token is accepted.

## Deployment

Use the Verticalint account confirmed by `cf --verticalint accounts get` and the Worker in wrangler.toml.
Test with `npm test -- helpers/private-preview unfurl` from the catalog root. Deploy from this folder with
`wrangler deploy`. Keep observability off. Never collect callback URLs, bearer headers or response bodies in logs.

- Twenty uses a public OAuth client registered on crm.verticalint.co. Set Worker secrets ACCESS_ID and
  ACCESS_SECRET from the dedicated Vault secret service/buzz-private-preview/cf-access following infrastructure
  approval. These headers are sent only to /oauth/token. Never substitute an engineer's PAT.
  The callback is https://buzz-private-preview.verticalint-cloudflare.workers.dev/callback/twenty.
- Intercom requires approval for https://buzz-private-preview.verticalint-cloudflare.workers.dev/callback/intercom.
  After approval, register at https://mcp.intercom.com/register with auth method none, authorization_code and
  refresh_token grants and response type code. Set INTERCOM_CLIENT_ID to the returned public ID.
- Use /available to check enabled providers. Confirm that a user with limited access sees only their permitted
  records before promoting. Check denied and revoked access and both original cards with the helper unavailable.

## Extending

Implement a fixed provider in providers.mjs, validate the typed record ID in valid(), and add the corresponding
route, settings label and URL matcher. Require user authorization, a fixed callback, no redirects, a single
record read, identity validation and an explicit summary field list. Exercise every denial path in tests.
Each browser sign-in uses state, a host-only cookie and PKCE. Pairing codes are single-use for three minutes.
Each connection has a separate Durable Object with an absolute 30-day expiry. The plugin stores a service-only
device grant in Buzz local storage scoped to the viewer. Disconnect deletes the server grant. There is no card
cache on the service and no shared customer card cache on the client.
