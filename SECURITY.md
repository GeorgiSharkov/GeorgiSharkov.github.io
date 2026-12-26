# Security

Report a suspected vulnerability privately to gnssngmail@gmail.com. Include the affected page, reproducible steps and expected impact. Do not post credentials or personal information in public issues. See the [disclosure policy](https://georgisharkov.github.io/security.html).

## Publication controls

The scheduled collectors have read access. Only separate publisher jobs can write, after validating a bounded, fixed set of JSON snapshots. Invalid primary snapshots stop publication; stale regional data raises a warning rather than blocking KEV. Daily monitoring also checks the published pages, feed age and security.txt renewal window. Renew the contact file before expiry.

Keep the browser policy ahead of scripts in new pages. Inline style attributes support existing charts and layouts, not script execution. Publisher images are restricted to the news page and the FIRST API to Threat Pulse. Do not put confidential alert data into URLs.

## Review: 22 November 2026

This is a static GitHub Pages site with plain JavaScript and Python standard-library feed updaters. The PHP, cloud and incident case-study articles are educational content; there is no PHP runtime or live ATCOR backend hosted here.

The review found and addressed unsafe HTML interpolation in Threat Pulse feed cards and vendor filters; unsafe advisory attribute handling; a public preview owner-mode bypass; and overly broad, unbounded feed fetches. Public feed strings are escaped and external URLs validated. Download destinations and redirects are restricted, size-limited and checked for public DNS addresses. Workflows use pinned action commits, timeouts and non-persisted checkout credentials. Regression tests cover malicious inputs and download boundaries. Dependabot proposes GitHub Actions updates; it does not merge them automatically.

## Update: 19 December 2026

Every page sets no-referrer and a meta Content Security Policy restricting scripts, base URLs, object embeds and form destinations. Scripts are limited to this origin and the Google tag loader path. The hunting page remains same-origin only for scripts. Inline scripts, inline handlers and eval are not allowed.

The local banner replaces Secure Privacy, which returned "Domain not found". Analytics loads only after opt-in. Cookie settings lets visitors withdraw consent. Choices stay in browser storage until changed or cleared, not in a vendor dashboard. Without storage, the choice applies only to the current page.

## Limits

- The ATCOR example's three-output limit is browser-side convenience, not authentication or an enforceable per-person quota. Public links and browser storage grant no owner privileges. Unlimited local development previews are available only on loopback hosts. A real owner account or reliable usage quota requires a server-side authentication/rate-limiting service.
- GitHub Pages controls HTTP response headers. The early script hides and disables framed documents, but sandboxed frames can block JavaScript. Enforcing frame-ancestors 'none' requires a response header from a configurable host or proxy, not a meta policy.
- Trusted third-party scripts and publisher images remain external dependencies. Publisher content is not executed as site HTML.
- This was a source review, targeted local regression testing and non-disruptive live verification, not a guarantee against every vulnerability or a penetration test of GitHub's infrastructure.
- Repository administrators should retain HTTPS enforcement, secret scanning and push protection, review Dependabot updates, and secure their GitHub accounts with strong MFA. Required pull-request protection was not enabled because the scheduled feed publishers currently write to main.
