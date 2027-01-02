import { Injectable } from '@angular/core';
import {
  BehaviorSubject,
  debounceTime,
  firstValueFrom,
  of,
  switchMap,
} from 'rxjs';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { AuthService } from './auth.service';
import { ReadProgressHttpService } from '../http/read-progress-http.service';

@Injectable({
  providedIn: 'root',
})
export class ReadProgressService {
  readProgressList$ = new BehaviorSubject<ReadProgressType[] | null>(null);
  private _progressUpdate$ = new BehaviorSubject<ReadProgressType | null>(null);
  userId: number | undefined;

  constructor(
    private _http: ReadProgressHttpService,
    private _authService: AuthService
  ) {
    this.onSetProgress();

    _authService.currentUser$.subscribe((user) => {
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
    if (removed && this._progressUpdate$.value?.mangaId === removed.mangaId)
      this._progressUpdate$.next(null);

    const res = await firstValueFrom(this._http.del(this.userId, progressId));
    if (res?.status !== 'success') return false;
    this.getProgress();
    return true;
  }

  updateProgress(progress: ReadProgressType) {
    this._progressUpdate$.next(progress);
  }

  private onSetProgress() {
    this._progressUpdate$
      .pipe(
        debounceTime(3000),
        switchMap((debounceProgress) => {
          if (!debounceProgress) return of(null);
          if (this.isLastProgressGreater(debounceProgress)) return of(null);
          return this._http.set(debounceProgress);
        })
      )
      .subscribe((progress) => {
        if (!progress) return;
        this.getProgress();
      });
  }

  /** Reading an earlier chapter again does not move the progress back. */
  isLastProgressGreater(progress: ReadProgressType) {
    const last = this.readProgressList$.value?.find(
      (el) => el.mangaId === progress.mangaId
    );
    if (!last) return false;
    if (last.lastReadChapter !== progress.lastReadChapter)
      return last.lastReadChapter > progress.lastReadChapter;
    return last.lastReadPage >= progress.lastReadPage;
  }

  isMangaInReadProgress(mangaId: number) {
    const progressList = this.readProgressList$.value;
    if (!progressList) return;
    return (
      progressList.filter((progress) => progress.mangaId === mangaId).length > 0
    );
  }
}
