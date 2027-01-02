import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { FavoriteType } from 'src/app/types/favorite.type';
import { MangaType } from 'src/app/types/manga.type';
import { FavoriteHttpService } from '../http/favorite-http.service';
import { AuthService } from './auth.service';

/** The manga that the user saved for themselves. */
@Injectable({
  providedIn: 'root',
})
export class FavoriteService {
  /** Latest first. Null without a user, and until they are loaded. */
  favorites$ = new BehaviorSubject<FavoriteType[] | null>(null);
  /** Whether there is nothing to show because the request failed. */
  hasFailed$ = new BehaviorSubject<boolean>(false);

  private _userId?: number;
  /** Answers to requests from before the last change are ignored. */
  private _lastChange = 0;

  constructor(private _http: FavoriteHttpService, auth: AuthService) {
    auth.currentUser$.subscribe((user) => {
      // It also changes with the avatar, for example
      if (user?.id === this._userId) return;
      this._userId = user?.id;
      this._lastChange++;
      this.favorites$.next(null);
      this.hasFailed$.next(false);
      this.load();
    });
  }

  /** The list is kept between pages, so the chapter counts in it get old. */
  load() {
    if (this._userId === undefined) return;
    const change = ++this._lastChange;
    this.hasFailed$.next(false);
    this._http.getList().subscribe((res) => {
      if (change !== this._lastChange) return;
      if (res?.status !== 'success') {
        // An older list is better than none
        this.hasFailed$.next(this.favorites$.value === null);
        return;
      }
      this.favorites$.next(
        (res.data as FavoriteType[]).map(({ manga, addedDate }) => ({
          manga: {
            ...manga,
            addedDate: new Date(manga.addedDate),
            lastUpdateDate: new Date(manga.lastUpdateDate),
          },
          addedDate: new Date(addedDate),
        }))
      );
    });
  }

  isFavorite(mangaId: number): boolean {
    return !!this.favorites$.value?.some(({ manga }) => manga.id === mangaId);
  }

  /** Shown at once, and taken back when it fails. Emits whether it worked. */
  async setFavorite(manga: MangaType, isFavorite: boolean): Promise<boolean> {
    const userId = this._userId;
    if (userId === undefined) return false;
    const previous = this.favorites$.value?.find(
      (el) => el.manga.id === manga.id
    );
    this._lastChange++;
    this._replace(
      manga.id!,
      isFavorite ? previous ?? { manga, addedDate: new Date() } : undefined
    );

    const res = await firstValueFrom(
      this._http.setFavorite(manga.id!, isFavorite)
    );
    const isSaved = res?.status === 'success';
    if (this._userId !== userId) return isSaved;
    if (!isSaved) this._replace(manga.id!, previous);
    // Also replaces an answer that was ignored because of this change
    this.load();
    return isSaved;
  }

  /** Without an entry, the manga is only removed. */
  private _replace(mangaId: number, entry?: FavoriteType) {
    const list = this.favorites$.value;
    // Not loaded yet, so the list would look complete with only this one
    if (!list) return;
    const others = list.filter(({ manga }) => manga.id !== mangaId);
    this.favorites$.next(
      (entry ? [entry, ...others] : others).sort(
        (a, b) => b.addedDate.getTime() - a.addedDate.getTime()
      )
    );
  }
}
