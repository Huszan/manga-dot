import { Injectable } from '@angular/core';
import { MangaHttpService } from '../http/manga-http.service';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { MangaType } from '../../types/manga.type';
import { ChapterType } from 'src/app/types/chapter.type';
import { PageType } from 'src/app/types/page.type';
import { ServerResponse } from 'src/app/types/server-response.type';

@Injectable({
  providedIn: 'root',
})
export class MangaService {
  selectedManga$ = new BehaviorSubject<MangaType | null>(null);
  /** Why the last request made here failed, as a message for users. */
  loadError$ = new BehaviorSubject<string | null>(null);

  private _lastRequestId = 0;

  constructor(private mangaHttp: MangaHttpService) {}

  // Emit whether the data was loaded. If not, loadError$ says why.
  async requestManga(mangaId: number): Promise<boolean> {
    const requestId = ++this._lastRequestId;
    this.loadError$.next(null);
    this.selectedManga$.next(null);

    const res = await firstValueFrom(this.mangaHttp.getManga(mangaId));
    // Another manga was opened in the meantime
    if (requestId !== this._lastRequestId) return false;
    if (!res?.data?.manga) return this._fail(res, 'Manga not found');

    this.selectedManga$.next(res.data.manga as MangaType);
    return true;
  }

  async requestChapters(mangaId: number): Promise<boolean> {
    this.loadError$.next(null);
    if (
      this.selectedManga$.value?.id !== mangaId &&
      !(await this.requestManga(mangaId))
    )
      return false;

    const manga = this.selectedManga$.value!;
    if (manga.chapters) return true;

    const res = await firstValueFrom(this.mangaHttp.getMangaChapters(mangaId));
    if (this.selectedManga$.value?.id !== mangaId) return false;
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

  async requestPages(mangaId: number, chapterI: number): Promise<boolean> {
    if (!(await this.requestChapters(mangaId))) return false;

    const manga = this.selectedManga$.value!;
    const chapter = manga.chapters![chapterI];
    if (chapter?.id === undefined) return this._fail(null, 'Chapter not found');

    const res = await firstValueFrom(
      this.mangaHttp.getMangaPages(mangaId, chapter.id)
    );
    if (this.selectedManga$.value?.id !== mangaId) return false;
    if (!res?.data?.pages) return this._fail(res, 'Chapter not found');

    chapter.pages = res.data.pages as PageType[];
    this.selectedManga$.next(this.selectedManga$.value);
    return true;
  }

  private _fail(res: ServerResponse | null, notFoundMessage: string): false {
    // Without a server message, a request that did not succeed failed on the way
    const isMissing = res === null || res?.status === 'success';
    this.loadError$.next(
      isMissing
        ? notFoundMessage
        : res?.message || 'Something went wrong. Try again later.'
    );
    return false;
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
