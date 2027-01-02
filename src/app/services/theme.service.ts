import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { StoreItem, StoreService } from './store.service';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

/**
 * The theme of the site, which is saved only on this device. `index.html` sets
 * it first, so that the page is not light until the app has loaded.
 */
@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private _systemDark = matchMedia('(prefers-color-scheme: dark)');

  /** What the user chose. */
  theme$ = new BehaviorSubject<Theme>(this._read());
  /** What is shown, which depends on the device for `system`. */
  isDark$ = new BehaviorSubject<boolean>(this._isDark());

  constructor(private _store: StoreService) {}

  init() {
    this._apply();
    this._systemDark.addEventListener('change', () => this._apply());
    // Changed in another tab. Without a key, everything was removed.
    window.addEventListener('storage', ({ key }) => {
      if (key !== StoreItem.THEME && key !== null) return;
      this.theme$.next(this._read());
      this._apply();
    });
  }

  set(theme: Theme) {
    this._store.setItem(StoreItem.THEME, theme);
    this.theme$.next(theme);
    this._apply();
  }

  private _read(): Theme {
    const saved = this._store.getItem(StoreItem.THEME) as Theme;
    return THEMES.includes(saved) ? saved : 'system';
  }

  private _isDark(): boolean {
    const theme = this.theme$.value;
    return theme === 'system' ? this._systemDark.matches : theme === 'dark';
  }

  private _apply() {
    const isDark = this._isDark();
    document.documentElement.classList.toggle('theme-alternate', isDark);
    if (isDark !== this.isDark$.value) this.isDark$.next(isDark);
  }
}
