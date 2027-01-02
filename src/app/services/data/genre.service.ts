import { Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { MangaType } from 'src/app/types/manga.type';
import { RepositoryFindOptions } from 'src/app/types/repository-find-options.type';
import { MangaHttpService } from '../http/manga-http.service';

/** The genres with a tile. White text has to be readable on the colours. */
export const GENRES: { name: string; color: string }[] = [
  { name: 'Action', color: '#cf2a1e' },
  { name: 'Fantasy', color: '#6d3fd1' },
  { name: 'Comedy', color: '#b25600' },
  { name: 'Horror', color: '#332a3d' },
  { name: 'Sports', color: '#0c60d2' },
  { name: 'Romance', color: '#cf1f6a' },
  { name: 'Mystery', color: '#34429f' },
  { name: 'Supernatural', color: '#08776a' },
];

export interface GenreCovers {
  [genre: string]: MangaType | undefined;
}

@Injectable({
  providedIn: 'root',
})
export class GenreService {
  constructor(private _mangaHttpService: MangaHttpService) {}

  /** A different popular manga for each genre, where there is one. */
  getCovers(): Observable<GenreCovers> {
    return this._getPopular({ take: 24 }).pipe(
      switchMap((popular) => {
        const covers: GenreCovers = {};
        this._pickCovers(covers, () => popular);
        const missing = GENRES.filter(({ name }) => !covers[name]);
        if (!missing.length) return of(covers);
        return forkJoin(
          missing.map(({ name }) =>
            this._getPopular({
              take: 10,
              where: [
                { element: 'manga.tags', value: name, specialType: 'tag' },
              ],
            })
          )
        ).pipe(
          map((lists) => {
            this._pickCovers(
              covers,
              (genre) => lists[missing.findIndex(({ name }) => name === genre)]
            );
            return covers;
          })
        );
      })
    );
  }

  private _pickCovers(
    covers: GenreCovers,
    getList: (genre: string) => MangaType[]
  ) {
    for (const { name } of GENRES) {
      if (covers[name]) continue;
      const used = Object.values(covers).map((manga) => manga?.id);
      covers[name] = getList(name).find(
        (manga) =>
          // The covers are not blurred
          !manga.isMature &&
          manga.tags.includes(name) &&
          !used.includes(manga.id)
      );
    }
  }

  private _getPopular(options: RepositoryFindOptions) {
    return this._mangaHttpService
      .getManga(undefined, {
        ...options,
        order: { element: 'manga.view_count', sort: 'DESC' },
      })
      .pipe(map((res): MangaType[] => res?.data?.list ?? []));
  }
}
