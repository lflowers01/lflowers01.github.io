# Client Website Offer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `/websites.html` into the client page (offer, price, how it works, interest form) and email each inquiry to Lucas through a Vercel function and Resend.

**Architecture:** A new standard-library Python function `api/inquiry.py` validates the form JSON, rate-limits through the existing Upstash Redis, and posts one email to Resend's HTTP API. The static page gains the form and a small `assets/inquiry.js` that submits it and falls back to a pre-filled `mailto:` link on any failure. The homepage "Need a website?" block shrinks to one line.

**Tech Stack:** Python 3 standard library (`http.server`, `urllib`, `json`, `hmac`), Vercel Python runtime, Resend HTTP API, Upstash Redis REST, plain HTML/CSS/JS, `unittest` and Playwright tests.

**Spec:** `docs/superpowers/specs/2026-11-30-client-websites-design.md`

## Global Constraints

- No new dependencies (Python or JS). `requirements.txt` stays as is.
- Sender: `Website inquiry <inquiries@send.lucasflowers.net>`; recipient `lucas@lucasflowers.net`; `reply_to` = the client's email; subject `Website inquiry: <name>`.
- Environment variable `RESEND_API_KEY`; Redis variables are the same ones `api/visits.py` reads.
- Body cap 16 KB (16384 bytes); each field cap 2,000 characters.
- Rate limits: 5 inquiries per visitor per hour; 50 site-wide per day.
- Spam trap field name `website`; when non-empty, respond 200 and send nothing.
- Never log or echo client details (keep `log_message` silenced, as `api/visits.py` does).
- Price copy: "Most sites cost $400 to $750, depending on content and complexity."
- No price or sales copy on the homepage hero or About page. No corny copy.
- Labels and small text at 11px minimum (existing site rule).

## Review Focus

- Resend is down or the key is missing: the visitor sees the failure message with a working pre-filled `mailto:` link, never a silent success.
- A name or field containing a newline or `\r`: the email subject stays one line (newlines stripped from the subject).
- An email address with spaces around it or uppercase: trimmed before validation; anything without one `@` and a dot after it is rejected with 400.
- Double-click on submit: the button is disabled while sending, so only one request goes out.
- Running locally (`scripts/serve.py` has no `/api/inquiry`): the 404 takes the fallback path, so local testing still shows the mailto link.

---

### Task 1: Inquiry function

**Files:**
- Create: `api/inquiry.py`
- Test: `tests/test_vercel_inquiry.py`

**Interfaces:**
- Produces: `POST /api/inquiry` accepting `application/json` with keys `name, email, organization, existing_site, pages, writing, photos, finish_date, maintenance, notes, website`. Responses: `200 {"ok": true}`, `400 {"error": "<message>"}`, `403`, `429`, `502 {"error": "Could not send"}`.
- Produces (module-level, for tests): `clean(data: dict) -> dict` (raises `ValueError` with a message on bad input), `email_payload(fields: dict) -> dict`, `send_email(payload: dict) -> None`, `redis_command(command: list)`, `handler`.
- Allowed radio values: `writing` ∈ {"I'll write it", "I'd like help", "Not sure"}; `photos` ∈ {"I have photos", "I'll need stock photos", "Some of each"}; `maintenance` ∈ {"Teach me to edit it myself", "I'd like you to maintain it", "Not sure"}.

- [ ] **Step 1: Write the failing tests** (same `server()` context-manager pattern as `tests/test_vercel_counter.py`, pointed at `api.inquiry.handler`)

```python
VALID = {'name': 'Ada', 'email': ' Ada@Example.com ', 'writing': "I'd like help",
         'photos': 'I have photos', 'maintenance': 'Not sure', 'website': ''}

def test_valid_inquiry_sends_one_email_with_reply_to():
    # patch api.inquiry.redis_command -> 1, api.inquiry.send_email; env RESEND_API_KEY, KV_REST_API_TOKEN
    # POST VALID with Origin https://lucasflowers.net -> 200 {"ok": true}
    payload = send.call_args.args[0]
    assert payload['to'] == ['lucas@lucasflowers.net']
    assert payload['reply_to'] == 'ada@example.com'
    assert payload['from'] == 'Website inquiry <inquiries@send.lucasflowers.net>'
    assert payload['subject'] == 'Website inquiry: Ada'
    assert "I'd like help" in payload['text']

def test_spam_trap_returns_ok_without_sending():      # website='x' -> 200, send_email not called
def test_missing_required_or_bad_choice_is_400():     # no email; email 'nope'; writing='Maybe' -> 400 each, send not called
def test_long_field_and_large_body_rejected():        # notes 'x'*2001 -> 400; body > 16384 bytes -> 400
def test_foreign_origin_is_403():                     # Origin https://evil.example -> 403, nothing called
def test_rate_limited_is_429():                       # redis_command -> -1 -> 429, send not called
def test_send_failure_is_502():                       # send_email raises OSError -> 502 {"error": "Could not send"}
def test_subject_has_no_line_breaks():                # name 'Ada\r\nBcc: x' -> subject contains no '\n' or '\r'
def test_redis_and_resend_secrets_never_in_response():# response bodies above never contain the env values
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `python -m unittest tests.test_vercel_inquiry -v`
Expected: FAIL / ERROR, `No module named 'api.inquiry'`

- [ ] **Step 3: Implement `api/inquiry.py`**

Copy `redis_command` from `api/visits.py` (each Vercel function is bundled on its own; mark the copy `# ponytail: duplicated from visits.py so each function deploys alone; share a module if a third function needs it`). Origin check identical to `visits.py`. Rate limit: one `EVAL` Lua script that INCRs `lf:{inquiry}:client:<hour bucket>:<hmac digest of address>` (EXPIRE 3600) and `lf:{inquiry}:day:<day bucket>` (EXPIRE 86400) and returns -1 when the client count would exceed 5 or the day count 50. `send_email` POSTs JSON to `https://api.resend.com/emails` with `Authorization: Bearer <RESEND_API_KEY>`, timeout 8 s, and raises on non-2xx. `email_payload` writes a plain-text body with one `Label: value` line per field (empty fields shown as "-"). Order in `do_POST`: origin, length/content-type, JSON parse, `clean`, spam trap, rate limit, send.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `python -m unittest tests.test_vercel_inquiry -v`
Expected: all PASS. Then `python -m unittest discover -s tests -p "test_*.py"`: OK.

- [ ] **Step 5: Commit**

```bash
git add api/inquiry.py tests/test_vercel_inquiry.py
git commit -m "Add website inquiry function that emails through Resend"
```

### Task 2: Client page and form

**Files:**
- Modify: `templates/websites.html` (hero copy, How it works, form)
- Create: `assets/inquiry.js`
- Modify: `scripts/build.py` (load `inquiry.js` on `websites.html` only, next to the existing `home-study-objects.js` replace)
- Modify: `assets/home-study.css` (append form and steps styles)
- Modify: `templates/home.html` (shrink `#contact` block)
- Test: `tests/test_site.py`, `tests/site_browser.py`

**Interfaces:**
- Consumes: `POST /api/inquiry` from Task 1 (field names and radio values exactly as listed there).
- Produces: form `#start` (`<form id="inquiry-form">`) with inputs named as Task 1's keys; status element `#inquiry-status` (`role="status"`).

- [ ] **Step 1: Write the failing build test** in `tests/test_site.py`

```python
def test_websites_page_is_the_client_page(self):
    html = (OUT / 'websites.html').read_text(encoding='utf-8')
    self.assertIn('Fast, flexible, professional.', html)
    self.assertIn('Most sites cost $400 to $750, depending on content and complexity.', html)
    self.assertIn('href="#start"', html)
    for name in ('name', 'email', 'organization', 'existing_site', 'pages', 'writing',
                 'photos', 'finish_date', 'maintenance', 'notes', 'website'):
        self.assertIn(f'name="{name}"', html)
    self.assertIn('/assets/inquiry.js', html)
    home = (OUT / 'index.html').read_text(encoding='utf-8')
    self.assertNotIn('$400', home)
    self.assertIn('href="/websites.html#start"', home)
```

(Use whatever build-output fixture the existing tests in that file use; `OUT` stands for it.)

- [ ] **Step 2: Run it to verify it fails**

Run: `python -m unittest tests.test_site -v`
Expected: FAIL on `Fast, flexible, professional.`

- [ ] **Step 3: Update `templates/websites.html`**

Hero: `<h1>` "Web building<br>services"; `<p class="study-intro">` "Fast, flexible, professional. Websites for teams, school programs, clubs and small businesses."; a second paragraph with the exact price sentence; button "Start a project" → `#start`. Keep the canvas as is. After the site rows: `<section class="web-steps" aria-labelledby="steps-title">` with `<h2 id="steps-title">How it works</h2>` and an `<ol>` of five steps (form; 30-minute video call; a scope of work we both sign; drafts with your feedback; launch with training or maintenance) plus one `<p>`: "I take on new projects during school breaks. Help writing your content costs extra." Replace the old `.site-contact` with `<section id="start" class="web-start">`: heading "Start a project", the form wrapped so it only shows when JS runs (`<form id="inquiry-form" hidden>` unhidden by the script), radios as `<fieldset>`s with `<legend>`, the spam trap in a visually hidden wrapper with `tabindex="-1" autocomplete="off"` and `aria-hidden="true"`, and a `<noscript>` paragraph linking `mailto:lucas@lucasflowers.net?subject=Website%20help`.

- [ ] **Step 4: Implement `assets/inquiry.js`**

On load: unhide the form. On submit: `preventDefault`, disable the submit button, `fetch('/api/inquiry', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(Object.fromEntries(new FormData(form)))})`. On `ok`: hide the form, status text "Thanks, I'll reply within a few days." On any non-ok or network error: re-enable the button and set the status to "That didn't send. Email me instead:" followed by an `<a>` whose `href` is `mailto:lucas@lucasflowers.net?subject=Website%20inquiry&body=` + `encodeURIComponent` of `Label: value` lines (spam trap excluded). Build the link with DOM methods, not `innerHTML`.

- [ ] **Step 5: Style and homepage**

Append to `assets/home-study.css`, scoped under `[data-home-study] .websites-page`: steps list and form in the existing type (Verdana 13px body, Departure for labels at 11px min), inputs with `var(--line)` borders and `var(--accent)` focus outline, two-column field grid above 700px, one column below. In `templates/home.html` replace the `#contact` block's paragraph and button with one paragraph: "I also build websites for clients." plus a text link "See how it works" → `/websites.html#start`.

- [ ] **Step 6: Browser check** in `tests/site_browser.py` (after the existing `/websites.html` visit)

```python
await page.route('**/api/inquiry', lambda r: r.fulfill(status=503, json={'error': 'x'}))
# fill name/email, pick one radio in each fieldset, submit
# assert '#inquiry-status' contains "That didn't send" and its link href starts with 'mailto:lucas@lucasflowers.net'
await page.route('**/api/inquiry', lambda r: r.fulfill(json={'ok': True}))
# reload, fill, submit; assert status contains "Thanks, I'll reply"
```

- [ ] **Step 7: Verify**

Run: `python scripts/build.py`, then `python -m unittest discover -s tests -p "test_*.py"` (OK), then with `python scripts/serve.py --port 49280` running: `python tests/site_browser.py` reaches past the new assertions, plus screenshots of `/websites.html` at 1440, 768 and 390 px with no horizontal scroll.

- [ ] **Step 8: Commit**

```bash
git add templates/websites.html templates/home.html assets/inquiry.js assets/home-study.css scripts/build.py tests/test_site.py tests/site_browser.py
git commit -m "Make the Websites page the client page with an interest form"
```

### Task 3: Setup notes for Lucas

**Files:**
- Modify: `README.md` (add a "Website inquiries" section)

- [ ] **Step 1: Write the section**: create a Resend account; add domain `send.lucasflowers.net` in Resend and copy its DNS records into Cloudflare (leave the root MX and Email Routing alone); set `RESEND_API_KEY` in Vercel (Production); redeploy; send one test inquiry from the live page and check it arrives with the right reply-to. Note that locally the form always shows the email fallback because `scripts/serve.py` has no `/api/inquiry`.

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "Document Resend setup for website inquiries"
```
