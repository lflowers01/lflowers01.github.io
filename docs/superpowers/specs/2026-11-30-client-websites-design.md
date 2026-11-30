# Client website offer on lucasflowers.net: design

Date: 2026-11-30. Status: waiting for Lucas's approval.

## Intent

Lucas builds websites for clients during school breaks. Jessica Flowers (A Creative Leap, his first client) sent an 11-step process in her "Website building" email on 2026-11-30, and Lucas approved it: advertise a clear offer and price, screen with an interest form, hold a 30-minute call, sign a scope of work, collect assets in a shared Drive, build in three drafts, then hand off with maintenance or training.

This design covers the two parts of that process that live on the website:

1. where the client offer appears, given that the site's main audience is recruiters;
2. how the interest form sends its answers to Lucas.

The process itself (calls, contract, Drive, drafts, handoff) is in the client-process doc, not in code.

## Goals

- A prospective client can tell in one screen what Lucas offers, roughly what it costs, and how to start.
- The interest form asks Jessica's six questions and lands in Lucas's inbox with the client's address as reply-to.
- Recruiters still meet the student and engineer first; the sales copy stays on its own page.

## Non-goals

- Payments, invoicing, scheduling or e-signatures on the site. The call booking, scope of work and payment happen by email.
- A client dashboard or a stored database of inquiries. Email is the record.

## Anti-goals

- A price list or "hire me" copy on the homepage hero or the About page.
- An inquiry that silently disappears. If sending fails, the visitor is told and given the email address.
- Corny marketing language (Lucas's standing preference).

## Constraints

- Static site built by `scripts/build.py`, deployed by Vercel from branch `codex/webring-research`.
- Vercel already runs one Python function, `api/visits.py` (standard library only, Upstash Redis for rate limits). New server code follows the same pattern: no new dependencies.
- Mail for lucasflowers.net is on Cloudflare Email Routing (MX `route*.mx.cloudflare.net`, SPF includes Cloudflare and Google). Inquiries must not disturb that routing.
- Lucas works on client projects during school breaks, so the page sets that expectation.

## Approaches considered

### Where the offer lives

| Approach | Trade-off |
|---|---|
| **A. Websites page is the client page; homepage keeps a short portfolio teaser** (chosen) | Recruiters see "Websites I've built" as proof of skill. The price, process and form sit one click away for clients. One page to send clients to. |
| B. Separate `/hire` page, Websites page stays a plain portfolio | Cleanest split, but two pages with the same screenshots, and clients land on a page without the proof. |
| C. Offer and price on the homepage | Fastest for clients, but puts sales copy in front of recruiters. Ruled out by the anti-goals. |

### How the form sends

| Approach | Trade-off |
|---|---|
| **A. `api/inquiry.py` on Vercel, sends through Resend** (chosen) | The form looks like the rest of the site and stays on it. Matches the existing function's pattern and Jessica's guide. Resend's free plan covers about 3,000 emails a month with a 100-a-day cap ([Resend pricing](https://resend.com/docs/knowledge-base/what-is-resend-pricing)). Needs one API key and DNS records for a sending subdomain. |
| B. Google Form linked from the page | No code and answers land in a Sheet, but it leaves the site and looks unlike it. Kept as the fallback if Resend setup stalls. |
| C. Hosted form service (Web3Forms, Formspree) | No server code, but a third party holds client details, the free tiers are small (Web3Forms: about 250 a month, per [freetier.co](https://freetier.co/directory/products/web3forms)), and the key is public. |

## Decisions

### Page structure

- **Homepage "Websites I've built"** keeps the three screenshots. The "Need a website?" block becomes one line plus a link to `/websites.html#start`. No price on the homepage.
- **`/websites.html`**, top to bottom:
  1. Hero: "Web building services" heading, the line "Fast, flexible, professional.", one plain sentence on who it's for, the price ("Most sites cost $400 to $750, depending on content and complexity."), and a "Start a project" button linking to `#start`. The ASCII browser window stays.
  2. The five site rows, as now.
  3. "How it works": five numbered steps condensed from Jessica's process (form, 30-minute call, scope of work you both sign, drafts with your feedback, launch with training or maintenance). Includes the note "I take on new projects during school breaks." and "Help writing your content costs extra."
  4. The interest form (`id="start"`).
- The nav label stays "Websites".

### Interest form fields

| Field | Type | Required |
|---|---|---|
| Name | text | yes |
| Email | email | yes |
| Organization or business | text | no |
| Do you have an existing site? (link if so) | text | no |
| Do you have ideas about what pages you'd like? | textarea | no |
| Do you need help writing the content? | radio: I'll write it / I'd like help / Not sure | yes |
| Photos | radio: I have photos / I'll need stock photos / Some of each | yes |
| Ideal finish date | date | no |
| After launch | radio: Teach me to edit it myself / I'd like you to maintain it / Not sure | yes |
| Anything else | textarea | no |
| Hidden spam trap (`website`) | text, visually hidden, must be empty | — |

The questions are Jessica's six, worded for a client.

### Sending

- `POST /api/inquiry` with JSON. The function:
  - checks Origin the same way `api/visits.py` does;
  - caps the body at 16 KB and each field at 2,000 characters, and requires name, a valid email and the three radio answers;
  - returns 200 without sending when the spam trap is filled;
  - rate-limits with the existing Upstash Redis: 5 inquiries per visitor per hour, 50 site-wide per day;
  - sends one plain-text email through Resend's HTTP API with `urllib`, from `Website inquiry <inquiries@send.lucasflowers.net>` to `lucas@lucasflowers.net`, reply-to the client, subject `Website inquiry: <name>`;
  - never logs client details.
- Environment variable: `RESEND_API_KEY`, set in Vercel only.
- DNS: verify `send.lucasflowers.net` in Resend and add its records in Cloudflare. The root domain's MX and Email Routing stay untouched.
- Page script (`assets/inquiry.js`, loaded on `/websites.html` only): sends the form, disables the button while sending, shows "Thanks, I'll reply within a few days." on success, and on any failure shows the error with a `mailto:` link that pre-fills the answers. Without JavaScript the form isn't shown; a plain email link takes its place.

### Who does what

- **Builder:** page changes, `api/inquiry.py`, `assets/inquiry.js`, tests.
- **Lucas (one time):** create the Resend account, add the API key in Vercel, add the DNS records in Cloudflare, and send one test inquiry after deploy.

## Left to the builder

- Exact copy for the "How it works" steps, within the facts above.
- Form layout and styling, using the existing Websites-page styles and the 11px minimum for labels.
- Test shape: a unit test for the function's validation and spam trap, with the Resend call stubbed, plus a check in the site build tests that the form renders with all fields.

## Open

- Whether the price should read "$400 to $750" exactly. It comes from Jessica's email ("save $400-750", read as "say"). It sits at the low end of published freelancer ranges (entry-level $500 to $1,500 per [SleekSky on DEV](https://dev.to/sleeksky/how-much-should-a-small-business-website-cost-in-2026-ofn)), which fits a student starting out.
