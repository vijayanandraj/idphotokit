# Lessons learnt

What went wrong, or nearly did, and the rule we follow now. Add to it when something surprises us.

## Photo rules

### 1. Don't edit a photo because you can (December 2026)

The tool replaced the background on every photo by default. It was the headline feature. Then we read the rules: every official source we found refuses edited photos, and several name the background specifically. For the US Diversity Visa, a manipulated photo [may make the person ineligible](https://www.federalregister.gov/documents/2024/10/01/2024-22482/diversity-visa-instructions-for-dv-2026).

**Now:** passports, visas, residence permits, ID cards and driving licences keep their original background, and the final check measures it. Replacing it is the user's choice, with a warning. It stays automatic only for things like standard sizes and student cards. See `keepsBackground` in `src/utils/presets.ts`.

### 2. Read the authority's own page

Photo-tool websites copy each other, mistakes included. Ours had:

- **US passport:** a 240 KB limit, which is the visa's. Online renewal takes 54 KB to 10 MB.
- **France:** a white background, which is [forbidden there](https://www.service-public.fr/particuliers/vosdroits/F10619).
- **US head size:** one figure, where the rule is a range.
- **No official source at all** for the US passport, US visa and DV Lottery, some of the most searched documents.

**Now:** a figure or a rule goes into the spec sheet with the official page it came from, after someone has opened that page. A search result's summary is a lead, not a source.

### 3. The size can be right and the photo still useless

Canada, France and Germany don't accept a passport photo you take yourself, however good it is. The UK's online service does, but asks people not to crop it first, which is what our tool is for.

**Now:** the `warning` column says so at the top of the page and in the tool. On those pages the useful thing to offer is checking a studio's photo.

### What we have read

| Document | Edited photos | Home-made photos | Read |
|---|---|---|---|
| US DV Lottery | Refused; may make you ineligible | Allowed | Official page |
| US passport | Refused | Allowed | Official page and the DS-11 form (19 December); online renewal from search excerpts only |
| US visa | Refused | Not checked | Search excerpts only |
| UK passport | Refused | Allowed, but **uncropped** for online applications | Official page |
| India passport | Refused | Not mentioned | Consulate guidelines |
| Canada passport | Refused | **Refused**, printed or digital | Official page |
| Canada visa | Refused | Not mentioned | Official PDF |
| Australia passport | Refused; names the background | Not mentioned | Official PDF |
| Australia citizenship | Refused; names the background | Not mentioned | Official page |
| New Zealand passport | Refused | Allowed | Official page |
| New Zealand visa, NZeTA | Refused | Not mentioned | Official page |
| Schengen visa | Refused | Not mentioned | One Spanish embassy |
| France passport, ID card | Not checked | **Refused**: approved photographer or booth | Official page |
| Germany passport, ID card | Refused | **Refused** when applying in Germany | Official page |

All read on 17 December 2026 unless a row says otherwise.

### Still to check

- The US visa page and the US online passport renewal page. travel.state.gov blocks automated reading, so a person needs to open them. The application forms on eforms.state.gov can be read, and repeat most of the passport rules.
- The US eye-line band (1⅛ to 1⅜ inches). Neither the passport photo page nor the forms give one.
- Whether France's ban on white backgrounds covers visas, driving licences and the Carte Vitale. Ours still say white.
- Germany's residence permit, which may follow the passport rule.
- US Green Card, work permit and other USCIS forms.
- Indian visa, OCI and PAN cards, and all other countries. They keep the original background by default until someone has read their rules.

## Search

### 4. Don't publish a thousand similar pages on a new domain

We launched with 965 near-identical document pages and no links from other sites. Google showed them 100–190 times a day for two weeks, then almost never from 26 October 2026, with no penalty notice. It had indexed student cards and a German bus pass, but not the India, Germany or France passports. We can't prove the cause. The likeliest is that Google stopped trusting the site.

**Now:** only documents people really search for are offered to Google (the `in_search` column). Add to it slowly, and only pages that say something useful.

### 5. Indexed is not ranked

After trimming, 15 of the 16 pages we asked for were on Google within two days. Impressions were still zero. Watch impressions in Search Console, not the indexed count.

### 6. Unknown addresses must return a 404

The host served the homepage, with a success code, for any address. To Google, every typo and scanner probe was another copy of the homepage. `dist/404.html` fixes that.

### 7. Most "visitors" are bots

Cloudflare's headline figure showed thousands of visitors a week. Web Analytics with bots excluded showed about 115 visits, and many of those looked automated. Use that one, and "It worked for me" as the honest signal.

## Promises to users

### 8. Test what the site claims

Three privacy claims had stopped being true as the site grew:

- "No tracking", after analytics were added.
- "There's no backend", after the feedback form was added.
- "Works offline once the page has loaded", when the models download later, with the first photo.

**Now:** when a change adds a request, a script or server code, search the site and README for the claims it affects, and test them with the network off.

### 9. Read a site's rules before planning to post there

AlternativeTo declines passport photo makers by name. Hacker News doesn't allow generated or AI-edited posts. Both were in the rules, and we found out late.

## How we work

- **Say what was checked and what wasn't.** The "Checked against the official sources" line on a page appears only when someone has read them.
- **Test with something that has a face.** A simple drawn face on a canvas is enough for the models to find. It showed that framing and tilt are right, and it caught a plain wall being called "uneven". Earlier tests used a picture with no face and missed all of that. Real selfies still need a person to try.
- **After deploying, check the live pages.** A cached copy can look like a failed deploy, so check twice.
