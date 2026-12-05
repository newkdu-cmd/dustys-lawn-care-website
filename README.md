# Dusty's Lawn Care & Services website

Lightweight, buildless static website for GitHub Pages. No npm install or paid backend is required.

## Local preview

From this directory, run:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Quote form

The form uses [FormSubmit](https://formsubmit.co/), a free static-site form-to-email service. On the first test submission after launch, FormSubmit sends an activation email to `dustin@dustyslawncare.ca`. Open that email and confirm the form once; subsequent submissions are delivered to the same address. Until activation, the visible phone and email links remain direct contact options.

See [FormSubmit troubleshooting](docs/formsubmit-troubleshooting.md) for activation, diagnostic and end-to-end verification steps.

## GitHub Pages deployment readiness

The website source is maintained in `newkdu-cmd/dustys-lawn-care-website` on the `main` branch. GitHub Pages and the custom domain must be enabled separately and only when deployment is authorized:

1. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`.
2. Set the custom domain to `www.dustyslawncare.ca`. The included `CNAME` file is prepared for branch-based publishing.
3. Configure DNS only after GitHub accepts the custom domain, then enable **Enforce HTTPS** once the certificate is ready.

GitHub Free supports Pages from public repositories. Private-repository Pages requires an eligible paid plan, and the published Pages site may still be public depending on the plan and configuration.

### Namecheap DNS plan

For `www.dustyslawncare.ca` as the canonical address:

- `CNAME` host `www` → `newkdu-cmd.github.io`
- Optional apex redirect support: four `A` records at host `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, and `185.199.111.153`
- Optional IPv6 support: the four official GitHub Pages `AAAA` records documented by GitHub

Do not add wildcard DNS records. Do not delete or modify any Microsoft 365 MX, SPF, DKIM, DMARC, autodiscover, verification or other email-related records. Review the existing Namecheap host records before adding anything and avoid duplicate/conflicting `@` or `www` website records.

Pushing this source does not itself enable GitHub Pages or change repository visibility or DNS records.
