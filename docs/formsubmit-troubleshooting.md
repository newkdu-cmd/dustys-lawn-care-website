# FormSubmit delivery troubleshooting

The quote form posts directly from the browser to FormSubmit. The website has no mail server and cannot confirm that FormSubmit generated or delivered a notification email.

## Confirmed website configuration

- Endpoint: `https://formsubmit.co/dustin@dustyslawncare.ca`
- Method: `POST`
- Success redirect: `https://www.dustyslawncare.ca/thanks.html`
- Explicit source URL: `https://www.dustyslawncare.ca/#quote`
- Every customer field has a `name` attribute.
- The honeypot is empty and visually hidden.
- reCAPTCHA is not disabled.
- Site JavaScript does not intercept, replace or send the form.

Automated checks for this contract run with `npm test`.

## Activation requirement

FormSubmit requires the recipient to activate the form by clicking the activation link it emails after an initial submission. According to FormSubmit, submissions made before activation are retained for up to 30 days and released after confirmation.

Activation is external account state and cannot be verified from this static repository. A FormSubmit success screen confirms request acceptance by its web endpoint, not notification delivery.

## Authorized end-to-end procedure

1. Submit a uniquely identified test from the live form, using a subject/detail marker and a real reply address.
2. If FormSubmit sends an activation message, open it in the business mailbox and confirm the live form.
3. Submit a second uniquely identified live test after activation.
4. Confirm the second notification reaches `dustin@dustyslawncare.ca` and compare its timestamp with Exchange Message Trace.
5. If no activation or notification appears in Message Trace, contact FormSubmit support with the live form URL, recipient domain, UTC test timestamp and diagnostic form version. Do not send mailbox credentials.

Do not treat the website confirmation page, an HTTP success response or local validation as proof of email delivery.
