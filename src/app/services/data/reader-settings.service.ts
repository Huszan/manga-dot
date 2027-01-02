import { Injectable } from '@angular/core';
import {
  BACKGROUNDS,
  DIRECTIONS,
  MangaReaderSettings,
  MIN_BRIGHTNESS,
  PAGE_FITS,
  PAGE_GAPS,
  READING_MODES,
  ReaderSettings,
  ScreenSettings,
  STRIP_WIDTH,
} from 'src/app/types/reader-settings.type';
import { StoreItem, StoreService } from '../store.service';

interface SavedSettings extends Partial<ReaderSettings> {
  /** Settings of single manga, by id. They come before the others. */
  byManga?: { [mangaId: number]: Partial<MangaReaderSettings> };
}

const OLD_WIDTHS: { [name: string]: number } = {
  narrow: 640,
  medium: 1000,
  wide: STRIP_WIDTH.max,
};

/** Reads what the first version of the reader settings saved. */
const convertOld = <T extends Partial<ReaderSettings>>(
  saved: T & { width?: string; isDark?: boolean }
): T => {
  const { width, isDark, ...settings } = saved;
  if (width) settings.stripWidth ??= OLD_WIDTHS[width];
  if (isDark) settings.background ??= 'dark';
  return settings as T;
};

const pick = <T>(values: readonly T[], value: unknown, fallback: T): T =>
  values.includes(value as T) ? (value as T) : fallback;

const limit = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

/** Settings of the reader, which are saved only on this device. */
@Injectable({
  providedIn: 'root',
})
export class ReaderSettingsService {
  constructor(private _store: StoreService) {}

  get(mangaId: number): ReaderSettings {
    const saved = this._read();
    return {
      ...this._toMangaSettings({ ...saved, ...saved.byManga?.[mangaId] }),
      ...this._toScreenSettings(saved),
    };
  }

  /** Whether this manga has its own settings. */
  hasOwn(mangaId: number): boolean {
    return !!this._read().byManga?.[mangaId];
  }

  /** Saves them for this manga only, when it has its own. */
  save(mangaId: number, settings: ReaderSettings) {
    const { byManga, ...saved } = this._read();
    if (byManga?.[mangaId]) {
      byManga[mangaId] = this._toMangaSettings(settings);
      this._write({ ...saved, ...this._toScreenSettings(settings), byManga });
    } else this._write({ ...settings, byManga });
  }

  setOwn(mangaId: number, hasOwn: boolean) {
    const saved = this._read();
    const byManga = { ...saved.byManga };
    if (hasOwn) byManga[mangaId] = this._toMangaSettings(saved);
    else delete byManga[mangaId];
    this._write({ ...saved, byManga });
  }

  private _toMangaSettings(
    saved: Partial<MangaReaderSettings>
  ): MangaReaderSettings {
    return {
      mode: pick(READING_MODES, saved.mode, 'auto'),
      direction: pick(DIRECTIONS, saved.direction, 'rtl'),
      fit: pick(PAGE_FITS, saved.fit, 'height'),
      stripWidth: limit(
        saved.stripWidth,
        STRIP_WIDTH.min,
        STRIP_WIDTH.max,
        1000
      ),
      gap: pick(PAGE_GAPS, saved.gap, 'none'),
      isFirstAlone: saved.isFirstAlone !== false,
    };
  }

  private _toScreenSettings(saved: Partial<ScreenSettings>): ScreenSettings {
    return {
      background: pick(BACKGROUNDS, saved.background, 'white'),
      brightness: limit(saved.brightness, MIN_BRIGHTNESS, 100, 100),
      warmth: limit(saved.warmth, 0, 100, 0),
      isKeptAwake: saved.isKeptAwake === true,
    };
  }

  private _read(): SavedSettings {
    try {
      const saved = this._store.getItem(StoreItem.READER_SETTINGS);
      const { byManga, ...settings } = JSON.parse(saved ?? '{}') ?? {};
      Object.keys(byManga ?? {}).forEach(
        (id) => (byManga[id] = convertOld(byManga[id]))
      );
      return { ...convertOld(settings), byManga };
    } catch {
      return {};
    }
  }

  private _write(saved: SavedSettings) {
    this._store.setItem(StoreItem.READER_SETTINGS, JSON.stringify(saved));
  }
}
