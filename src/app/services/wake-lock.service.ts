import { Injectable } from '@angular/core';

/** Keeps the screen of the device on. Works only over HTTPS. */
@Injectable({
  providedIn: 'root',
})
export class WakeLockService {
  readonly isSupported = 'wakeLock' in navigator;
  private _isWanted = false;
  private _lock: WakeLockSentinel | null = null;

  constructor() {
    // The browser ends it whenever the tab is hidden
    document.addEventListener('visibilitychange', () => this._update());
  }

  set(isWanted: boolean) {
    this._isWanted = isWanted;
    this._update();
  }

  private async _update() {
    if (!this.isSupported) return;
    if (!this._isWanted) {
      this._lock?.release();
      this._lock = null;
      return;
    }
    if (document.visibilityState !== 'visible') return;
    if (this._lock && !this._lock.released) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      // Another one came first, or it is not wanted any more
      if (!this._isWanted || (this._lock && !this._lock.released))
        lock.release();
      else this._lock = lock;
    } catch {
      // Refused, for example because the battery is low
    }
  }
}
