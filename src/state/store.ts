import { create } from "zustand";
import type { Adjustments, BackgroundSpec, CropState, PhotoSpec, SheetSpec, WizardStep } from "../types";
import { decodeStateFromUrl, encodeStateToUrl } from "../utils/share";
import { defaultBackgroundColor, defaultPresetId, findPreset, keepsBackground, type Preset } from "../utils/presets";
import { pathForPreset, presetFromPath } from "../utils/route";
import { prefetchModnet } from "../utils/modnet";
import { clearMatteCache } from "../utils/personMatte";
import { analysePose } from "../utils/pose";
import { straighten, STRAIGHTEN_MAX_DEG, STRAIGHTEN_MIN_DEG, TILT_OK_DEG, type Straightened } from "../utils/straighten";

export type AppMode = "make" | "check";

/**
 * Head tilt measured on the original photo, in degrees; null when no face was found.
 * `straight` is the levelled copy, when the tilt was worth fixing.
 */
export type Tilt = { roll: number | null; straight?: Straightened };

type AppState = {
  step: WizardStep;

  /** Making a photo (the wizard), or checking one that is already finished. */
  mode: AppMode;

  /** Save downloads under the chosen photo's own name: IMG_2041.jpg in, IMG_2041.jpg out. */
  keepFileName: boolean;

  // source — the image every step works from: the photo as chosen, or its straightened copy
  imageFile?: File;
  imageUrl?: string; // Object URL
  imageBitmap?: ImageBitmap;

  /** The photo as chosen, before any straightening. */
  original?: { url: string; bitmap: ImageBitmap };
  /** Undefined while the tilt is still being measured. */
  tilt?: Tilt;
  /** Whether the levelled copy is the one in use. */
  straightened: boolean;

  // spec
  photo: PhotoSpec;

  // crop + adjustments
  crop: CropState;
  croppedAreaPixels?: { x: number; y: number; width: number; height: number };

  adj: Adjustments;

  // background
  bg: BackgroundSpec;

  // sheet
  sheet: SheetSpec;

  // cached render
  lastRenderUrl?: string;

  /** imageUrl that has already been auto-framed, so we only do it once per photo. */
  autoFramedFor?: string;

  setMode: (m: AppMode) => void;
  setKeepFileName: (on: boolean) => void;
  setStep: (s: WizardStep) => void;
  setAutoFramedFor: (url?: string) => void;

  /**
   * `levelTilt`: switch to the levelled copy straight away when the tilt fails the check —
   * for "Fix this photo", where the user has already asked for the faults to be fixed.
   */
  setImageFile: (file?: File, opts?: { levelTilt?: boolean }) => Promise<void>;
  setStraightened: (on: boolean) => void;
  setPhoto: (p: Partial<PhotoSpec>) => void;
  setCrop: (c: Partial<CropState>) => void;
  setCroppedAreaPixels: (r: { x: number; y: number; width: number; height: number }) => void;
  setAdj: (a: Partial<Adjustments>) => void;
  setBg: (b: Partial<BackgroundSpec>) => void;
  setSheet: (s: Partial<SheetSpec>) => void;

  syncToUrl: () => void;
  hydrateFromUrl: () => void;
};

// Start on the visitor's own country where the browser says what it is ("en-IN" → India's
// passport). Anyone else can switch in one click; the guess just saves most people that click.
const startPreset = findPreset(
  defaultPresetId(typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language])
)!;

const defaultPhoto: PhotoSpec = {
  presetId: startPreset.id,
  width: startPreset.width,
  height: startPreset.height,
  unit: startPreset.unit,
  dpi: 300
};

const defaultCrop: CropState = { cropX: 0, cropY: 0, zoom: 1, rotation: 0 };

const defaultAdj: Adjustments = { brightness: 0, contrast: 0, saturation: 0, autoEnhanced: false };

/**
 * The background a document starts with: the original for official documents, whose
 * authorities refuse edited photos, and the accepted colour put in automatically for the rest.
 */
const startingBg = (preset?: Preset): Pick<BackgroundSpec, "mode" | "color"> => ({
  mode: keepsBackground(preset) ? "ORIGINAL" : "REMOVED",
  color: defaultBackgroundColor(preset)
});

const defaultBg: BackgroundSpec = {
  // Follows the starting country rather than being hard-coded, so the two never disagree.
  ...startingBg(startPreset),
  // Matting already produces a properly soft edge; extra blur only smears hair detail.
  featherPx: 0,
  // Deliberately low: higher values trade hair detail for a cleaner fringe.
  edgeTighten: 0.15
};

const defaultSheet: SheetSpec = {
  // 4x6 is what photo counters and home printers actually load, and it takes six
  // 35x45mm photos — enough for a passport application with spares. A4 is a document
  // size: printing photos on it wastes most of the page.
  paper: "P4x6"
};

export const useAppStore = create<AppState>((set, get) => {
  /** Revoke every object URL held for the current photo. */
  const releaseImages = () => {
    const { imageUrl, original, tilt } = get();
    const urls = new Set([imageUrl, original?.url, tilt?.straight?.url]);
    for (const url of urls) if (url) URL.revokeObjectURL(url);
  };

  /**
   * Measure the head's tilt and, where it could be fixed, prepare a levelled copy.
   *
   * The copy is offered, not used: "Straighten head" on the crop step switches to it. Doing it
   * unasked turned photos the tilt check already passes, on a degree or two that is as often
   * landmark jitter or uneven eyes as a leaning head — and rotating the whole photo tilts the
   * shoulders when only the head leaned.
   *
   * Runs after the photo is already on screen, so the crop step never waits on the face model.
   */
  const levelHead = async (url: string, bitmap: ImageBitmap, levelTilt: boolean) => {
    let roll: number | null = null;
    let straight: Straightened | undefined;
    try {
      const pose = await analysePose(bitmap);
      roll = pose ? pose.roll : null;
      if (pose && Math.abs(pose.roll) >= STRAIGHTEN_MIN_DEG && Math.abs(pose.roll) <= STRAIGHTEN_MAX_DEG) {
        straight = await straighten(bitmap, pose.roll, pose.eyeMid);
      }
    } catch (err) {
      console.warn("Head tilt could not be measured:", err);
    }

    // A different photo was chosen while this one was being measured.
    if (get().original?.url !== url) {
      if (straight) URL.revokeObjectURL(straight.url);
      return;
    }
    set({ tilt: { roll, straight } });
    if (straight && levelTilt && roll !== null && Math.abs(roll) > TILT_OK_DEG) get().setStraightened(true);
  };

  return {
    mode: "make",
    step: 1,
    straightened: false,
    keepFileName: false,

    photo: { ...defaultPhoto },
    crop: { ...defaultCrop },
    adj: { ...defaultAdj },
    bg: { ...defaultBg },
    sheet: { ...defaultSheet },

    setMode: (m) => set({ mode: m }),
    setKeepFileName: (on) => set({ keepFileName: on }),
    setStep: (s) => set({ step: s }),
    setAutoFramedFor: (url) => set({ autoFramedFor: url }),

    setImageFile: async (file, opts) => {
      releaseImages();

      if (!file) {
        set({
          imageFile: undefined,
          imageUrl: undefined,
          imageBitmap: undefined,
          original: undefined,
          tilt: undefined,
          straightened: false
        });
        return;
      }

      // Start the ~13MB matting model downloading now, so it lands while the crop step is
      // being used rather than stalling the background step later.
      prefetchModnet();
      clearMatteCache();

      const url = URL.createObjectURL(file);
      const bitmap = await createImageBitmap(file);
      set({
        mode: "make",
        imageFile: file,
        imageUrl: url,
        imageBitmap: bitmap,
        original: { url, bitmap },
        tilt: undefined,
        straightened: false,
        // A new photo starts from a clean crop; the old one's framing means nothing here.
        crop: { ...defaultCrop },
        croppedAreaPixels: undefined,
        autoFramedFor: undefined,
        step: 2
      });
      void levelHead(url, bitmap, opts?.levelTilt ?? false);
    },

    setStraightened: (on) => {
      const { original, tilt } = get();
      if (!original) return;
      const use = on && tilt?.straight ? tilt.straight : original;
      // The matte belongs to the pixels it was cut from, and these are different pixels.
      clearMatteCache();
      // A new imageUrl re-runs auto-framing on the crop step, which is what's wanted: the head
      // moved when the photo turned.
      set({
        straightened: use !== original,
        imageUrl: use.url,
        imageBitmap: use.bitmap,
        croppedAreaPixels: undefined
      });
    },

    setPhoto: (p) => {
      const next = { ...get().photo, ...p };

      if (p.presetId) {
        const preset = findPreset(p.presetId);
        if (preset) {
          next.width = preset.width;
          next.height = preset.height;
          next.unit = preset.unit;

          // Choosing a country also applies the background it asks for. Most people never
          // touch the colour picker, so defaulting every country to white quietly produced
          // non-compliant photos for the ones that want grey or cream.
          set({ bg: { ...get().bg, ...startingBg(preset) } });
        }
      } else if ("presetId" in p) {
        // A custom size has no authority to refuse an edit.
        set({ bg: { ...get().bg, mode: "REMOVED" } });
      }

      set({ photo: next });
    },

    setCrop: (partial) =>
    set((st) => ({
      crop: { ...st.crop, ...partial }
    })),
    setCroppedAreaPixels: (r) => set({ croppedAreaPixels: r }),
    setAdj: (a) => set({ adj: { ...get().adj, ...a } }),
    setBg: (b) => set({ bg: { ...get().bg, ...b } }),
    setSheet: (s) => set({ sheet: { ...get().sheet, ...s } }),

    syncToUrl: () => {
      const st = get();
      // On a document's own page, choosing another document moves to that one's page, so the
      // address bar names what is actually being made. The homepage stays the homepage.
      const preset = findPreset(st.photo.presetId);
      const onDocPage = !!presetFromPath();
      encodeStateToUrl(
        {
          photo: st.photo,
          sheet: st.sheet
        },
        onDocPage && preset ? pathForPreset(preset) : undefined
      );
    },

    hydrateFromUrl: () => {
      // A document page (/photo/india/pan-card) states its document in the path. Query
      // parameters come from a shared link, so they win over the page's own default.
      const fromPath = presetFromPath();
      const decoded = decodeStateFromUrl();
      if (!fromPath && !decoded) return;

      const st = get();
      const photo = {
        ...st.photo,
        ...(fromPath
          ? {
              presetId: fromPath.id,
              width: fromPath.width,
              height: fromPath.height,
              unit: fromPath.unit
            }
          : {}),
        ...decoded?.photo
      };
      // An id from an old link that no longer names a document is dropped, not kept dangling.
      if (photo.presetId && !findPreset(photo.presetId)) photo.presetId = undefined;

      // A shared link carries a country, so it has to bring that country's background with it.
      // This path bypasses setPhoto, so the default has to be applied here too.
      const preset = findPreset(photo.presetId);

      set({
        photo,
        sheet: { ...st.sheet, ...decoded?.sheet },
        bg: preset ? { ...st.bg, ...startingBg(preset) } : st.bg
      });
    }
  };
});
