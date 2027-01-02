import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { AuthService } from './auth.service';
import { ReadProgressHttpService } from '../http/read-progress-http.service';

const SAVE_DELAY = 3000;

@Injectable({
  providedIn: 'root',
})
export class ReadProgressService {
  readProgressList$ = new BehaviorSubject<ReadProgressType[] | null>(null);
  /** The furthest position that still has to be sent. */
  private _pending: ReadProgressType | null = null;
  /** Sent, but perhaps not in the list yet. */
  private _sent: ReadProgressType | null = null;
  private _saveTimeout?: ReturnType<typeof setTimeout>;
  userId: number | undefined;

  constructor(
    private _http: ReadProgressHttpService,
    private _authService: AuthService
  ) {
    document.addEventListener('visibilitychange', () => {
      // Also happens when the tab is closed
      if (document.visibilityState === 'hidden') this.saveNow(true);
    });

    _authService.currentUser$.subscribe((user) => {
      if (user?.id !== this.userId) this._forgetUpdates();
      if (user === null || !user.id) {
        this.userId = undefined;
        this.readProgressList$.next(null);
      } else {
        this.userId = user.id;
        this.getProgress();
      }
    });
  }

  getProgress() {
    if (this.userId === undefined) return;
    this._http.get(this.userId).subscribe((res) => {
      if (!res.data) {
        this.readProgressList$.next([]);
        return;
      }
      const progress = res.data as ReadProgressType[];
      progress.forEach((el) => {
        if (el.manga) {
          el.manga.addedDate = new Date(el.manga.addedDate);
          el.manga.lastUpdateDate = new Date(el.manga.lastUpdateDate);
        }
      });
      this.readProgressList$.next(progress);
    });
  }

  /** Emits whether it worked. */
  async removeProgress(progressId: number): Promise<boolean> {
    if (this.userId === undefined) return false;
    const removed = this.readProgressList$.value?.find(
      (el) => el.id === progressId
    );
    // An update that still waits would bring the progress back
    if (removed && this._pending?.mangaId === removed.mangaId)
      this._pending = null;
    if (removed && this._sent?.mangaId === removed.mangaId) this._sent = null;

    const res = await firstValueFrom(this._http.del(this.userId, progressId));
    if (res?.status !== 'success') return false;
    this.getProgress();
    return true;
  }

  /** Saves the position soon, if it is further than what was read before. */
  updateProgress(progress: ReadProgressType) {
    if (this._pending && this._pending.mangaId !== progress.mangaId)
      this.saveNow();
    if (this._pending && this._isFurther(this._pending, progress)) return;
    this._pending = progress;
    // Not started again by later updates, which would delay it while scrolling
    this._saveTimeout ??= setTimeout(() => this.saveNow(), SAVE_DELAY);
  }

  /** Sends the position that waits, for example when the reader is left. */
  saveNow(isLeaving = false) {
    clearTimeout(this._saveTimeout);
    this._saveTimeout = undefined;
    const progress = this._pending;
    if (!progress) return;
    if (!this.readProgressList$.value) {
      // It is not known yet whether this is further
      this._saveTimeout = setTimeout(() => this.saveNow(), SAVE_DELAY);
      return;
    }

    this._pending = null;
    if (this.isLastProgressGreater(progress)) return;
    this._sent = progress;
    if (isLeaving) {
      this._http.setOnLeave(progress);
      return;
    }
    this._http.set(progress).subscribe((res) => {
      if (res?.status === 'success') this.getProgress();
      else if (this._sent === progress) this._sent = null;
    });
  }

  private _forgetUpdates() {
    clearTimeout(this._saveTimeout);
    this._saveTimeout = undefined;
    this._pending = null;
    this._sent = null;
  }

  /** Whether the first one is at least as far as the second. */
  private _isFurther(a: ReadProgressType, b: ReadProgressType): boolean {
    if (a.lastReadChapter !== b.lastReadChapter)
      return a.lastReadChapter > b.lastReadChapter;
    return a.lastReadPage >= b.lastReadPage;
  }

  /** Reading an earlier chapter again does not move the progress back. */
  isLastProgressGreater(progress: ReadProgressType) {
    const last = this.readProgressList$.value?.find(
      (el) => el.mangaId === progress.mangaId
    );
    if (last && this._isFurther(last, progress)) return true;
    return (
      this._sent?.mangaId === progress.mangaId &&
      this._isFurther(this._sent, progress)
    );
  }

  isMangaInReadProgress(mangaId: number) {
    const progressList = this.readProgressList$.value;
    if (!progressList) return;
    return (
      progressList.filter((progress) => progress.mangaId === mangaId).length > 0
    );
  }
}
