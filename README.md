# Decline Legal Site

Static legal pages for Decline by Meroviq.

Public domain:
https://renelo.meroviq.com

Primary URLs:
- Terms of Service: https://renelo.meroviq.com/terms
- Privacy Policy: https://renelo.meroviq.com/privacy
- Open Source Licenses: https://renelo.meroviq.com/licenses

Current Terms version: 1.1, effective upon publication of this version.
Previous Terms remain available at `/terms/{language}/v1.0/`.

Current privacy document version: 1.0
Privacy effective date: October 8, 2026

The site is deployed from `public/` through GitHub Pages.


## App-language links

The app selects destinations from its current resource locale, independently of
system/browser language. The sixteen supported Legal languages are
`en`, `ko`, `es`, `fr`, `pt-BR`, `id`, `de`, `ja`, `hi`, `bn`, `mr`, `te`, `ta`, `tr`, `vi`, `ms`. Browser and Android locales such as `tr-TR`,
`vi-VN` and `ms-MY` use the `tr`, `vi` and `ms` document paths, respectively.

- Terms: `/terms/{language}/v1.1/`
- Privacy: `/privacy/{language}/v1.0/`
- Licenses: `/licenses/#<language>`; English uses `/licenses/` (page top).

Existing `/terms`, `/privacy`, `/licenses` URLs remain
compatible; generic Terms/Privacy visitors retain browser-language routing and
manual language links. Unsupported app languages fall back to English.

## Local regression checks

Run `node tests/legal.cjs` with Playwright available on the Node module path and
Chromium installed. `CHROME_EXECUTABLE` can select an existing browser;
`LEGAL_QA_DIR` optionally writes screenshots and JSON evidence to an external
development output directory. The script serves only local `public/` on a random
loopback port by default. Set `LEGAL_BASE_URL=https://renelo.meroviq.com`
to check the deployed pages, including HTTP link resolution. The script does not deploy.

Checks cover generic URL compatibility, manual no-JavaScript language links,
narrow and large-text layouts for all languages, explicit app-language
URLs against English, Hindi, French, Turkish, Vietnamese and Malay browser
locales, and all local link and fragment targets. Browser routing/layout checks do not replace native legal review.
