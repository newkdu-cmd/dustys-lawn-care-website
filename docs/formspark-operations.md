# Formspark operations and testing

The quote form posts directly from the browser to Formspark. The website has no mail server, so dashboard storage and notification delivery must be verified separately.

## Configuration

- Form: `Dusty's Lawn Care Quote Requests`
- Endpoint: `https://submit-form.com/Yz0gxHojj`
- Method: `POST`
- Success redirect: `https://www.dustyslawncare.ca/thanks.html`
- Redirect query-string appending: disabled with `_append=false`
- Notification recipient: `dustin@dustyslawncare.ca`
- Automatic spam filtering: enabled in Formspark
- Custom honeypot: `company_website`
- Allowed domains: `dustyslawncare.ca` (covers `www.dustyslawncare.ca`)

Every customer field has a `name` attribute. Site JavaScript does not intercept or replace the native form submission. Automated checks for this contract run with `npm test`.

For an authorized pre-deployment test, temporarily add `localhost` to the Formspark allowed-domain list, then remove it immediately after testing. The `dustyslawncare.ca` entry covers its subdomains, including `www`.

## End-to-end acceptance test

1. Temporarily add `localhost` under Formspark Allowed domains, serve the branch locally and open the form through `http://localhost`, not a `file://` URL.
2. Submit a uniquely identified test such as `QA-YYYYMMDD-HHMM` using a monitored reply address.
3. Confirm the browser reaches the approved branded thank-you page.
4. In Formspark, confirm the same marker appears under the form's Inbox with every customer field and the expected timestamp.
5. Confirm the notification carrying the same marker reaches `dustin@dustyslawncare.ca` and verify it in Exchange Message Trace.
6. Confirm replying to the notification addresses the submitter's test email.
7. After the acceptance test passes, remove `localhost` from Allowed domains and save the form settings.

Interpret the two delivery channels independently: a dashboard record without an email indicates a notification or Microsoft delivery issue; no dashboard record indicates an endpoint, origin, validation or spam-control issue.

Do not treat the thank-you page, an HTTP success response or local validation as proof of dashboard storage or email delivery.
