import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of, tap } from 'rxjs';
import { LikeType } from '../../types/like.type';
import { ServerResponse } from 'src/app/types/server-response.type';
import { AuthService } from '../data/auth.service';
import {
  generateGenericHeaders,
  generateOptionalHeaders,
} from 'src/app/utils/route.utils';
import {
  RepositoryFindOptions,
  RepositoryWhere,
} from 'src/app/types/repository-find-options.type';
import { ReadProgressService } from '../data/read-progress.service';
import { MangaType } from 'src/app/types/manga.type';
import { TagType } from 'src/app/types/tag.type';

enum MANGA_ROUTE {
  POST = 'manga',
  PUT = 'manga/:mangaId',
  PUT_VISIBILITY = 'manga/:mangaId/visibility',
  PUT_MATURITY = 'manga/:mangaId/maturity',
  GET_MANGAS = 'manga/:mangaId',
  GET_TAGS = 'manga/tags',
  COVERS = 'manga/:mangaId/covers',
  PUT_COVER = 'manga/:mangaId/cover',
  GET_COVER_SUGGESTIONS = 'manga/:mangaId/cover-suggestions',
  GET_CHAPTERS = 'manga/:mangaId/chapters',
  PUT_CHAPTER_ORDER = 'manga/:mangaId/chapters/order',
  GET_PAGES = 'manga/:mangaId/chapters/:chapterId/pages',
  REMOVE = 'manga/:mangaId',
  LIKE = 'manga/like',
}

@Injectable({
  providedIn: 'root',
})
export class MangaHttpService {
  private readonly _domain;

  constructor(
    private http: HttpClient,
    private _authService: AuthService,
    private _readProgressService: ReadProgressService
  ) {
    this._domain = environment.apiUrl;
  }

  private _routeUrl(route: MANGA_ROUTE | string): URL {
    return new URL(this._domain + route);
  }

  getManga(
    id?: number,
    options?: RepositoryFindOptions,
    bigSearch?: string
  ): Observable<ServerResponse> {
    let route = this._routeUrl(
      `${MANGA_ROUTE.GET_MANGAS.replace('/:mangaId', id ? `/${id}` : '')}`
    );
    options = {
      ...options,
      relations: {
        ...options?.relations,
        likes: true,
      },
    };

    const addDate = (res: ServerResponse) => {
      if (res.data && res.data.manga) {
        res.data.manga.addedDate = new Date(res.data.manga.addedDate);
        res.data.manga.lastUpdateDate = new Date(res.data.manga.lastUpdateDate);
      }
      if (!res.data || !res.data.list) return res;
      for (let manga of res.data.list) {
        manga.addedDate = new Date(manga.addedDate);
        manga.lastUpdateDate = new Date(manga.lastUpdateDate);
      }
      return res;
    };

    if (options) route.searchParams.append('options', JSON.stringify(options));
    if (bigSearch) route.searchParams.append('search', bigSearch);

    return this._get(route).pipe(map((res) => addDate(res))) as Observable<ServerResponse>;
  }

  private _get(route: URL): Observable<ServerResponse> {
    return this.http
      .get<ServerResponse>(route.toString(), {
        headers: generateOptionalHeaders(this._authService),
      })
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        })
      );
  }

  /**
   * All tags, with the number of manga that have them and match `where`.
   * Undefined when they could not be loaded.
   */
  getTags(where: RepositoryWhere[] = []): Observable<TagType[] | undefined> {
    const route = this._routeUrl(MANGA_ROUTE.GET_TAGS);
    route.searchParams.append('options', JSON.stringify({ where }));
    return this._get(route).pipe(
      map((res) => (res?.status === 'success' ? res.data.tags : undefined))
    );
  }

  /** All covers that are saved for the manga, for admins. */
  getCovers(mangaId: number): Observable<ServerResponse> {
    return this._get(this._coversUrl(mangaId));
  }

  /** Shows another saved cover. Answers with the new list. */
  useCover(mangaId: number, key: string): Observable<ServerResponse> {
    const path = MANGA_ROUTE.PUT_COVER.replace('/:mangaId', `/${mangaId}`);
    return this.http
      .put<ServerResponse>(
        this._routeUrl(path).toString(),
        { key },
        { headers: generateGenericHeaders(this._authService) }
      )
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }

  /** Deletes a saved cover that is not in use. Answers with the new list. */
  removeCover(mangaId: number, key: string): Observable<ServerResponse> {
    const route = this._coversUrl(mangaId);
    route.searchParams.append('key', key);
    return this.http
      .delete<ServerResponse>(route.toString(), {
        headers: generateGenericHeaders(this._authService),
      })
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }

  private _coversUrl(mangaId: number): URL {
    return this._routeUrl(
      MANGA_ROUTE.COVERS.replace('/:mangaId', `/${mangaId}`)
    );
  }

  /** Larger covers from other sites, for admins. Takes a few seconds. */
  getCoverSuggestions(mangaId: number): Observable<ServerResponse> {
    const path = MANGA_ROUTE.GET_COVER_SUGGESTIONS.replace(
      '/:mangaId',
      `/${mangaId}`
    );
    return this._get(this._routeUrl(path));
  }

  getMangaChapters(mangaId: number): Observable<ServerResponse> {
    const path = MANGA_ROUTE.GET_CHAPTERS.replace('/:mangaId', `/${mangaId}`);
    return this._get(this._routeUrl(path));
  }

  getMangaPages(
    mangaId: number,
    chapterId: number
  ): Observable<ServerResponse> {
    const path = MANGA_ROUTE.GET_PAGES.replace(
      '/:mangaId',
      `/${mangaId}`
    ).replace('/:chapterId', `/${chapterId}`);
    return this._get(this._routeUrl(path));
  }

  postManga(manga: MangaType): Observable<ServerResponse> {
    return this.http
      .post<ServerResponse>(
        this._routeUrl(MANGA_ROUTE.POST).toString(),
        {
          manga,
        },
        {
          headers: generateGenericHeaders(this._authService),
        }
      )
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        })
      ) as Observable<ServerResponse>;
  }

  updateManga(manga: MangaType): Observable<ServerResponse> {
    const path = MANGA_ROUTE.PUT.replace('/:mangaId', `/${manga.id}`);
    let headers = generateGenericHeaders(this._authService);
    return this.http
      .put<ServerResponse>(
        this._routeUrl(path).toString(),
        { manga },
        { headers }
      )
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        })
      );
  }

  setVisibility(
    mangaId: number,
    isPrivate: boolean
  ): Observable<ServerResponse> {
    const path = MANGA_ROUTE.PUT_VISIBILITY.replace('/:mangaId', `/${mangaId}`);
    return this.http
      .put<ServerResponse>(
        this._routeUrl(path).toString(),
        { isPrivate },
        { headers: generateGenericHeaders(this._authService) }
      )
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }

  /** With null, the backend works out whether the manga is mature. */
  setMaturity(
    mangaId: number,
    isMatureOverride: boolean | null
  ): Observable<ServerResponse> {
    const path = MANGA_ROUTE.PUT_MATURITY.replace('/:mangaId', `/${mangaId}`);
    return this.http
      .put<ServerResponse>(
        this._routeUrl(path).toString(),
        { isMatureOverride },
        { headers: generateGenericHeaders(this._authService) }
      )
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }

  /** Saves the order of the chapters. Null goes back to that of the source. */
  setChapterOrder(
    mangaId: number,
    chapterIds: number[] | null
  ): Observable<ServerResponse> {
    const path = MANGA_ROUTE.PUT_CHAPTER_ORDER.replace(
      '/:mangaId',
      `/${mangaId}`
    );
    return this.http
      .put<ServerResponse>(
        this._routeUrl(path).toString(),
        { chapterIds },
        { headers: generateGenericHeaders(this._authService) }
      )
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }

  removeManga(manga: any): Observable<ServerResponse> {
    const path = MANGA_ROUTE.REMOVE.replace('/:mangaId', `/${manga.id}`);
    let headers = generateGenericHeaders(this._authService);

    return this.http
      .delete<ServerResponse>(this._routeUrl(path).toString(), {
        headers,
      })
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        }),
        tap(() => {
          if (this._readProgressService.isMangaInReadProgress(manga.id))
            this._readProgressService.getProgress();
        })
      ) as Observable<ServerResponse>;
  }

  likeManga(like: LikeType): Observable<ServerResponse> {
    return this.http
      .post<ServerResponse>(
        this._routeUrl(MANGA_ROUTE.LIKE).toString(),
        {
          like: like,
        },
        {
          headers: generateGenericHeaders(this._authService),
        }
      )
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        })
      ) as Observable<ServerResponse>;
  }
}
