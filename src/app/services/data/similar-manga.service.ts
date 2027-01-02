import { Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { MangaType } from 'src/app/types/manga.type';
import { TagType } from 'src/app/types/tag.type';
import { MangaHttpService } from '../http/manga-http.service';

/** Groups of tags that say what a manga is about. */
const TAG_GROUPS = ['Genre', 'Theme'];
const SEARCHED_TAGS = 3;
const SEARCH_LENGTH = 24;
const LIST_LENGTH = 14;

@Injectable({
  providedIn: 'root',
})
export class SimilarMangaService {
  constructor(private _mangaHttpService: MangaHttpService) {}

  /** Manga that share the most tags with this one. Empty when it fails. */
  getSimilar(manga: MangaType): Observable<MangaType[]> {
    return this._mangaHttpService.getTags().pipe(
      switchMap((allTags) => {
        const tags = this._getTags(manga, allTags ?? []);
        if (!tags.length) return of([]);
        // Rare tags say more about a manga than common ones
        return forkJoin(
          tags
            .slice(0, SEARCHED_TAGS)
            .map(({ name }) => this._getPopular(name))
        ).pipe(
          map((lists) =>
            this._sort(
              lists.flat().filter((el) => el.id !== manga.id),
              tags.map(({ name }) => name)
            )
          )
        );
      })
    );
  }

  /** Those that other manga have too, the rarest first. */
  private _getTags(manga: MangaType, allTags: TagType[]): TagType[] {
    return allTags
      .filter(
        (tag) =>
          tag.count > 1 &&
          TAG_GROUPS.includes(tag.group) &&
          manga.tags.includes(tag.name)
      )
      .sort((a, b) => a.count - b.count);
  }

  private _sort(list: MangaType[], tags: string[]): MangaType[] {
    const countShared = (manga: MangaType) =>
      manga.tags.filter((tag) => tags.includes(tag)).length;
    const unique = new Map(list.map((manga) => [manga.id, manga]));
    return [...unique.values()]
      .sort(
        (a, b) =>
          countShared(b) - countShared(a) || b.viewCount - a.viewCount
      )
      .slice(0, LIST_LENGTH);
  }

  private _getPopular(tag: string): Observable<MangaType[]> {
    return this._mangaHttpService
      .getManga(undefined, {
        take: SEARCH_LENGTH,
        where: [{ element: 'manga.tags', value: tag, specialType: 'tag' }],
        order: { element: 'manga.view_count', sort: 'DESC' },
      })
      .pipe(map((res): MangaType[] => res?.data?.list ?? []));
  }
}
