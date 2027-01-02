export const READING_MODES = ['auto', 'strip', 'single', 'double'] as const;
export const DIRECTIONS = ['rtl', 'ltr'] as const;
export const PAGE_FITS = ['height', 'width', 'original'] as const;
export const PAGE_GAPS = ['none', 'small', 'large'] as const;
/** `site` is white or dark, like the theme of the site. */
export const BACKGROUNDS = ['site', 'white', 'grey', 'dark', 'black'] as const;

/** In pixels. */
export const STRIP_WIDTH = { min: 400, max: 1300 };
/** In percent. Less could not be seen, also not the settings. */
export const MIN_BRIGHTNESS = 30;

/** How the pages are shown, once an automatic mode is decided. */
export type ReaderLayout = 'strip' | 'single' | 'double';

/** What can be different for each manga. */
export interface MangaReaderSettings {
  mode: (typeof READING_MODES)[number];
  /** Of the pages, when they are not in a strip. */
  direction: (typeof DIRECTIONS)[number];
  fit: (typeof PAGE_FITS)[number];
  /** Of a strip, in pixels. */
  stripWidth: number;
  /** Between the pages of a strip. */
  gap: (typeof PAGE_GAPS)[number];
  /** Moves the pairs of two pages by one. */
  isFirstAlone: boolean;
}

/** What is the same for all manga. */
export interface ScreenSettings {
  background: (typeof BACKGROUNDS)[number];
  /** In percent, where 100 changes nothing. */
  brightness: number;
  /** In percent, where 0 changes nothing. */
  warmth: number;
  isKeptAwake: boolean;
}

export interface ReaderSettings extends MangaReaderSettings, ScreenSettings {}
