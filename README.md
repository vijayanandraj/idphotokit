# Right ID Photo

ID photos, made to spec — for passports, visas, ID and residence cards, driving licences,
tax cards and the DV lottery. Free, private, and entirely in the browser.

If it's useful to you, a ⭐ on the repo helps other people find it.

What it does:
- Upload an image (no server upload)
- Pick the document from 966 across 166 countries plus standard sizes. Search by country,
  document or size ("schengen visa", "pan card", "3x4"). Each sets the size, the head
  height and, where published, the space above the head, the eye line and the upload
  file-size limit. Or enter a custom size + DPI.
- Check the result against that document's rule, with the measurements drawn on the preview
- Crop with manual controls + automatic head framing
- Optional Auto Enhance (brightness/contrast/saturation baseline)
- Keeps the original background for official documents and checks that it is plain and the
  right colour, because authorities refuse edited photos. Background replacement is there for
  everything else
- Download:
  - Single photo (PNG / JPEG)
  - Print sheet (A4 / A3 / 4x6 / Custom) with auto-pack + cut lines

**Try it: https://rightidphoto.com/**

Every document has its own page: a country's primary document at `/photo/<country>` and the
rest at `/photo/<country>/<document>`, e.g.
[/photo/india](https://rightidphoto.com/photo/india),
[/photo/india/pan-card-online](https://rightidphoto.com/photo/india/pan-card-online) or
[/photo/united-states/dv-lottery](https://rightidphoto.com/photo/united-states/dv-lottery).
Each opens the tool preset to that document and sets out its published requirements with a
diagram. The old `/passport-photo/<country>` paths redirect here.

---

## Tech Stack

- React + TypeScript
- Vite
- Zustand (state management)
- react-easy-crop (crop UI)
- MediaPipe Tasks Vision (face detection)
- MODNet portrait matting, run locally via ONNX Runtime Web (its weights are non-commercial — see [License](#license))
- Cloudflare Workers: static hosting, plus one small Worker for the feedback form and the "It worked for me" count

All photo processing is client-side; no request carries your photo. The matting model is
served from this site. MediaPipe's face models and runtime come from Google and jsDelivr.

The models are fetched when the first photo is chosen — the matting model and its runtime
are about 16MB — then cached by the browser. Once they have loaded, making a photo works with
the network off.


---

## Features

### Step 1: Upload + Size
- 966 documents across 166 countries, searchable by country, document or size, with each country's documents grouped by category (passport, visa, residence, ID card, licence…). They live in two spreadsheets, [`specs/countries.csv`](specs/countries.csv) and [`specs/documents.csv`](specs/documents.csv). Add or correct one without touching code; see [`specs/README.md`](specs/README.md)
- Each preset carries two things, not one:
  - the **print size** (35×45mm across most of the world, 2×2in in the US, 50×70mm in
    Canada, 33×48mm in China, 26×32mm in Spain)
  - the **head height** the authority asks for, as a fraction of the photo. This is the part
    most tools skip: Canada wants the face to fill under half the frame, Australia and Japan
    want about three quarters. Cropping every country to the same proportions gives you a
    photo that is the right size and still gets rejected.
- Where a country publishes no chin-to-crown figure, a neutral ICAO proportion is used and
  the UI says so rather than inventing a number
- Custom size: width / height, units (mm, cm, inch, px), DPI
- Size, preset and DPI live in the URL, so a setup can be bookmarked or shared

### Step 2: Crop
- Manual crop (pan/zoom/rotate)
- Auto-frame head — runs automatically when a photo is loaded:
  - the crown is measured from the segmentation mask (which includes hair), not guessed from
    the face box, so tall or voluminous hair isn't cropped off
  - the chin comes from the face detector, and the frame is laid out to passport proportions:
    head ≈ 62% of the photo height with ~10% clear above the crown
- Auto Enhance:
  - estimates good brightness/contrast/saturation defaults


### Step 3: Background
- Keep original vs background removed. Passports, visas, residence permits, ID cards and
  driving licences start on "keep original": see [docs/LESSONS.md](docs/LESSONS.md)
- Background color picker
- Soften edge (extra blur on the finished edge; usually not needed)
- Trim edge (pulls the cut-out edge in to kill a colour fringe; raising it thins fine hair)

The cut-out comes from **MODNet** (`utils/modnet.ts`), a portrait matting model that predicts
alpha directly. It runs locally through ONNX Runtime Web at 512px on the short edge.

This replaced a selfie-segmentation mask plus a lot of colour reasoning, which failed in two
opposite ways that no amount of tuning could fix, because colour alone cannot tell them
apart:

- a blue hair ribbon in front of a blue wall *is* the backdrop colour, so it was deleted
- a cluttered room has no single backdrop colour, so lumps of wall were kept

A model that understands people has no such trouble. `utils/matting.ts` is now only a
finishing pass over the predicted alpha — it resamples onto the output grid, sharpens the
edge along real image edges with a guided filter, and unmixes the old background colour out
of semi-transparent pixels so pale hair keeps no rim of the room it was shot in. None of
those steps can add or remove a region.

Notes:

- the **fp16** weights are used deliberately. MODNet does not survive uint8 quantisation —
  the 6.6MB build produces noise — and fp16 is indistinguishable from fp32 at half the size
- the matte is cached per crop, so changing the background colour or the edge sliders is
  instant rather than re-running inference
- the model download starts as soon as a photo is chosen, overlapping with the crop step
- if the runtime cannot load at all, the old selfie segmentation is used as a fallback and
  the UI says so

### Step 4: Download
- **Requirements check** — the finished photo is measured against the selected country and
  the result is shown before you print: head height in mm against the published range,
  space above the crown, horizontal centring, eye line, print size, background colour, and
  whether the crop is being upscaled. The app was already framing to each country's rule
  and never saying so, which left you to guess at the moment you were about to pay for
  prints. Geometry only — expression, glasses and lighting are judged by a person.
- Single image export (PNG/JPEG)
- Print sheet export (PNG/JPEG):
  - A4, A3, 4x6 inch, Custom
  - auto-pack with user-requested count
  - cut lines + outer crop marks


---

## Privacy

- Images never leave your device. All processing runs in the browser, and nothing is stored.
- The only server code ([`worker/index.ts`](worker/index.ts)) files the feedback form as a
  GitHub issue and keeps the "It worked for me" count. Neither takes a photo.
- The site counts visits with Cloudflare Web Analytics, which uses no cookies.
- The browser downloads fonts and the MediaPipe models from Google and jsDelivr.

If you want “offline / self-hosted models” later, see the notes in the “MediaPipe models” section below.


---

## Setup

### Prerequisites
- Node.js 18+ (recommended)
- npm (or pnpm/yarn)

### Install
```bash
npm install
npm run dev
```

### Build

```bash
npm run build
```

`build` runs `vite build` and then `scripts/prerender.mjs`, which writes one static page per
document under `dist/photo/` plus `dist/sitemap.xml`. Each page carries its
own title, description, canonical URL, JSON-LD and a visible requirements table, generated
from `specs/documents.csv` — a query parameter on a single client-rendered page cannot be
indexed as separate pages, and the per-document specs are the most searched-for thing
here. Set `SITE_URL` to override the absolute URLs:

```bash
SITE_URL=https://your-domain.example npm run build
```

### The link-preview image

`public/og.png` is the 1200×630 card that WhatsApp, Slack, Twitter, Reddit and iMessage show
when someone shares a link; without it a shared link renders as a bare grey URL. To
regenerate it, open `scripts/og-card.html` in a browser, press **Download og.png**, and move
the file to `public/og.png`. The card is drawn in canvas rather than kept as a binary, so it
can be re-cut when the wording changes.


---

## License

MIT — see [LICENSE](LICENSE). Use it, fork it, ship it, charge for it; just keep the
copyright notice.

That covers the code in this repository. The things it depends on carry their own terms,
and two are worth knowing about before you build a product on this:

- **MODNet** (`public/models/modnet.onnx`) — the matting network, by Zhanghan Ke et al.
  ([ZHKKKe/MODNet](https://github.com/ZHKKKe/MODNet)). The MODNet source is Apache-2.0,
  but the officially published pretrained weights are released under
  [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), which is
  **non-commercial**. The file here is those weights converted to fp16, so it carries the
  same licence, and the site credits it in its footer as the licence requires. Ads, paid
  prints or a paid tier would be commercial use: retrain or substitute the model first.
- **MediaPipe Tasks Vision** — Apache-2.0.
- **ONNX Runtime Web**, **React**, **Vite**, **Zustand**, **react-easy-crop** — MIT or
  Apache-2.0.

The name **Right ID Photo** and its logo are not covered by the MIT license. Forks are
welcome to use the code, under a name of their own.

The specifications in `specs/documents.csv` are transcriptions of published
government requirements. They are provided as a convenience and are not legal advice —
rules change, and the authority's own guidance is always the authority.
