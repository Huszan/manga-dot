import { Injectable } from '@angular/core';
import { MangaHttpService } from '../http/manga-http.service';
import {
  BehaviorSubject,
  distinctUntilChanged,
  firstValueFrom,
  map,
  skip,
  Subject,
} from 'rxjs';
import { MangaType } from '../../types/manga.type';
import { ChapterType } from 'src/app/types/chapter.type';
import { PageType } from 'src/app/types/page.type';
import {
  AgeRestriction,
  ServerResponse,
} from 'src/app/types/server-response.type';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root',
})
export class MangaService {
  selectedManga$ = new BehaviorSubject<MangaType | null>(null);
  /** Why the last request made here failed, as a message for users. */
  loadError$ = new BehaviorSubject<string | null>(null);
  /** Why the user may not read the requested manga, when it is mature. */
  restriction$ = new BehaviorSubject<AgeRestriction | null>(null);
  /** The user changed, so an open manga has to be requested again. */
  accessChange$ = new Subject<void>();

  private _lastRequestId = 0;

  constructor(private mangaHttp: MangaHttpService, auth: AuthService) {
    auth.currentUser$
      .pipe(
        map((user) =>
          [user?.id, user?.accountType, user?.dateOfBirth].join('|')
        ),
        distinctUntilChanged(),
        skip(1)
      )
      .subscribe(() => this._onAccessChange());
  }

  // These emit whether the data was loaded. If not, restriction$ or loadError$
  // says why, unless another request was made in the meantime.
  requestManga(mangaId: number): Promise<boolean> {
    return this._loadManga(mangaId, this._startRequest());
  }

  requestChapters(mangaId: number): Promise<boolean> {
    return this._loadChapters(mangaId, this._startRequest());
  }

  requestPages(mangaId: number, chapterI: number): Promise<boolean> {
    return this._loadPages(mangaId, chapterI, this._startRequest());
  }

  private _startRequest(): number {
    this.loadError$.next(null);
    this.restriction$.next(null);
    return ++this._lastRequestId;
  }

  private _isCurrent(mangaId: number, requestId: number): boolean {
    return (
      requestId === this._lastRequestId &&
      this.selectedManga$.value?.id === mangaId
    );
  }

  private async _loadManga(
    mangaId: number,
    requestId: number
  ): Promise<boolean> {
    this.selectedManga$.next(null);

    const res = await firstValueFrom(this.mangaHttp.getManga(mangaId));
    if (requestId !== this._lastRequestId) return false;
    if (!res?.data?.manga) return this._fail(res, 'Manga not found');

    this.selectedManga$.next(res.data.manga as MangaType);
    return true;
  }

  private async _loadChapters(
    mangaId: number,
    requestId: number
  ): Promise<boolean> {
    if (
      this.selectedManga$.value?.id !== mangaId &&
      !(await this._loadManga(mangaId, requestId))
    )
      return false;

    const manga = this.selectedManga$.value!;
    if (manga.chapters) return true;

    const res = await firstValueFrom(this.mangaHttp.getMangaChapters(mangaId));
    if (!this._isCurrent(mangaId, requestId)) return false;
    if (!res?.data?.chapters) return this._fail(res, 'Chapters not found');

    manga.chapters = res.data.chapters as ChapterType[];
    manga.hasManualOrder = !!res.data.hasManualOrder;
    this.selectedManga$.next(manga);
    return true;
  }

  /** Loads the chapters again, after their order was changed. */
  async reloadChapters(mangaId: number): Promise<boolean> {
    const manga = this.selectedManga$.value;
    // Another manga was opened in the meantime
    if (manga?.id !== mangaId) return false;
    this.selectedManga$.next({ ...manga, chapters: undefined });
    return this.requestChapters(mangaId);
  }

  private async _loadPages(
    mangaId: number,
    chapterI: number,
    requestId: number
  ): Promise<boolean> {
    if (!(await this._loadChapters(mangaId, requestId))) return false;
    if (!this._isCurrent(mangaId, requestId)) return false;

    const manga = this.selectedManga$.value!;
    const chapter = manga.chapters![chapterI];
    if (chapter?.id === undefined) return this._fail(null, 'Chapter not found');

    const res = await firstValueFrom(
      this.mangaHttp.getMangaPages(mangaId, chapter.id)
    );
    if (!this._isCurrent(mangaId, requestId)) return false;
    if (!res?.data?.pages) return this._fail(res, 'Chapter not found');

    chapter.pages = res.data.pages as PageType[];
    this.selectedManga$.next(this.selectedManga$.value);
    return true;
  }

  private _fail(res: ServerResponse | null, notFoundMessage: string): false {
    if (res?.reason) {
      // What was loaded earlier, or came from a list, must not stay visible
      this.selectedManga$.next(null);
      this.restriction$.next(res.reason);
      return false;
    }
    // Without a server message, a request that did not succeed failed on the way
    const isMissing = res === null || res?.status === 'success';
    this.loadError$.next(
      isMissing
        ? notFoundMessage
        : res?.message || 'Something went wrong. Try again later.'
    );
    return false;
  }

  /** Forgets a mature manga, and answers that were meant for another user. */
  private _onAccessChange() {
    const manga = this.selectedManga$.value;
    if (manga && !manga.isMature) return;
    this._startRequest();
    this.selectedManga$.next(null);
    this.accessChange$.next();
  }

  updateLikes(): Promise<void> {
    const manga = this.selectedManga$.value;
    return new Promise((res, rej) => {
      this.mangaHttp.getManga(manga?.id).subscribe((serverRes) => {
        const nextManga = serverRes.data.manga as MangaType;
        if (serverRes.status === 'error' || !serverRes.data.manga) {
          this.selectedManga$.next(null);
          return rej();
        }

        this.selectedManga$.next({
          ...manga,
          likes: nextManga.likes,
        } as MangaType);
        return res();
      });
    });
  }
}
