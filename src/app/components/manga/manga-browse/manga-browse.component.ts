import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
} from '@angular/core';
import { ViewportScroller } from '@angular/common';
import {
  ActivatedRoute,
  ParamMap,
  Params,
  Router,
  Scroll,
} from '@angular/router';
import {
  distinctUntilChanged,
  filter,
  map,
  startWith,
  Subject,
  Subscription,
  switchMap,
  tap,
} from 'rxjs';
import {
  GenreCovers,
  GenreService,
  GENRES,
} from 'src/app/services/data/genre.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { TagType } from 'src/app/types/tag.type';
import {
  RepositoryOrder,
  RepositoryWhere,
} from 'src/app/types/repository-find-options.type';
import { fakeArray } from 'src/app/utils/base';
import { toTimeAgo } from 'src/app/utils/time';

/** Links refer to these by position, so add new ones at the end. */
export const SortOptions: {
  display: string;
  value: RepositoryOrder;
}[] = [
  {
    display: 'Most popular',
    value: { element: 'manga.view_count', sort: 'DESC' },
  },
  {
    display: 'Least popular',
    value: { element: 'manga.view_count', sort: 'ASC' },
  },
  {
    display: 'Newest',
    value: { element: 'manga.added_date', sort: 'DESC' },
  },
  {
    display: 'Oldest',
    value: { element: 'manga.added_date', sort: 'ASC' },
  },
  {
    display: 'Recently updated',
    value: { element: 'manga.last_update_date', sort: 'DESC' },
  },
  {
    display: 'Best rated',
    value: { element: 'manga.like_count', sort: 'DESC' },
  },
  {
    display: 'Worst rated',
    value: { element: 'manga.like_count', sort: 'ASC' },
  },
  {
    display: 'Most chapters',
    value: { element: 'manga.chapter_count', sort: 'DESC' },
  },
  {
    display: 'Title A to Z',
    value: { element: 'manga.name', sort: 'ASC' },
  },
];

/** Older links have positions in this list instead of names. */
const OLD_TAGS = [
  'Action',
  'Adventure',
  'Comedy',
  'Cooking',
  'Doujinshi',
  'Drama',
  'Erotica',
  'Fantasy',
  'Gender Bender',
  'Harem',
  'Historical',
  'Horror',
  'Isekai',
  'Josei',
  'Manhua',
  'Manhwa',
  'Martial Arts',
  'Mature',
  'Mecha',
  'Medical',
  'Mystery',
  'Oneshot',
  'Pornographic',
  'Psychological',
  'Romance',
  'School Life',
  'Sci-Fi',
  'Seinen',
  'Shoujo',
  "Girls' Love",
  'Shounen',
  "Boys' Love",
  'Slice of Life',
  'Smut',
  'Sports',
  'Supernatural',
  'Tragedy',
  'Webtoon',
  "Boys' Love",
  "Girls' Love",
];

// Positions in `SortOptions`. The others only work through older links.
const BEST_RATED = 5;
const RECENTLY_UPDATED = 4;
const SORT_TABS = [0, BEST_RATED, RECENTLY_UPDATED, 2, 7, 8];

const PAGE_LENGTH = 28;
// The address can ask for any number of pages
const MAX_PAGES = 20;

/** What the address asks for. */
interface BrowseQuery {
  search: string;
  tags: string[];
  /** A position in `SortOptions`. */
  sort: number;
  /** How many pages are shown below each other. */
  pages: number;
}

@Component({
  selector: 'app-manga-browse',
  standalone: false,
  templateUrl: './manga-browse.component.html',
  styleUrls: ['./manga-browse.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaBrowseComponent implements OnDestroy {
  readonly sortTabs = SORT_TABS.map((index) => ({
    index,
    name: SortOptions[index].display,
  }));
  readonly placeholders = fakeArray(14);

  query: BrowseQuery = { search: '', tags: [], sort: 0, pages: 1 };
  genres = GENRES;
  genreCovers: GenreCovers = {};
  /** Only tags that the titles shown have, or that are selected. */
  tagGroups: { name: string; tags: TagType[] }[] = [];
  tagCount = 0;
  /** Undefined until the first titles are loaded. */
  mangaList?: MangaType[];
  count = 0;
  isLoading = true;
  hasFailed = false;
  areTagsOpen = false;

  private _progressList: ReadProgressType[] = [];
  /** Where to scroll after going back, once the titles are there. */
  private _scrollPosition: [number, number] | null = null;
  private _retry$ = new Subject<void>();
  private _subscriptions: Subscription[] = [];

  constructor(
    private _mangaHttpService: MangaHttpService,
    private _route: ActivatedRoute,
    private _router: Router,
    private _viewportScroller: ViewportScroller,
    private _cdr: ChangeDetectorRef,
    readProgressService: ReadProgressService,
    genreService: GenreService
  ) {
    this._subscriptions.push(
      _router.events
        .pipe(filter((event) => event instanceof Scroll))
        .subscribe(({ position }) => {
          this._scrollPosition = this.isLoading ? position : null;
        }),
      genreService.getCovers().subscribe((covers) => {
        this.genreCovers = covers;
        _cdr.markForCheck();
      }),
      readProgressService.readProgressList$.subscribe((list) => {
        this._progressList = list ?? [];
        _cdr.markForCheck();
      }),
      _route.queryParamMap
        .pipe(
          map((params) => this._readQuery(params)),
          switchMap((query) =>
            this._retry$.pipe(
              startWith(undefined),
              switchMap(() => this._load(query))
            )
          )
        )
        .subscribe(),
      _route.queryParamMap
        .pipe(
          map((params) => this._readQuery(params)),
          distinctUntilChanged(
            (a, b) => a.search === b.search && a.tags.join() === b.tags.join()
          ),
          switchMap((query) =>
            this._retry$.pipe(
              startWith(undefined),
              switchMap(() => _mangaHttpService.getTags(this._getWhere(query))),
              tap((tags) => tags && this._showTags(tags, query.tags))
            )
          )
        )
        .subscribe()
    );
  }

  get hasFilters(): boolean {
    return this.query.tags.length > 0 || this.query.search !== '';
  }

  get countLabel(): string {
    const label = this.count === 1 ? '1 title' : `${this.count} titles`;
    return this.query.search ? `${label} for “${this.query.search}”` : label;
  }

  get remaining(): number {
    if (this.query.pages >= MAX_PAGES) return 0;
    return Math.max(0, this.count - this.query.pages * PAGE_LENGTH);
  }

  isSelected(tag: string): boolean {
    return this.query.tags.includes(tag);
  }

  toggleTag(tag: string) {
    const tags = this.isSelected(tag)
      ? this.query.tags.filter((el) => el !== tag)
      : [...this.query.tags, tag];
    this._navigate({ tags: tags.join(',') || null });
  }

  setSort(index: number) {
    this._navigate({ sort: index || null });
  }

  clearFilters() {
    this._navigate({ tags: null, search: null });
  }

  showMore() {
    // Replaced, so that going back leaves the page instead of hiding titles
    this._navigate({ page: this.query.pages }, true);
  }

  retry() {
    this._retry$.next();
  }

  getProgress(manga: MangaType): ReadProgressType | undefined {
    return this._progressList.find((el) => el.mangaId === manga.id);
  }

  /** What the titles are sorted by, unless the tile already shows it. */
  getInfo(manga: MangaType): string | undefined {
    if (this.query.sort === BEST_RATED) {
      const likes = manga.likes.length;
      return likes === 1 ? '1 like' : `${likes} likes`;
    }
    if (this.query.sort === RECENTLY_UPDATED)
      return `Updated ${toTimeAgo(manga.lastUpdateDate)}`;
    return undefined;
  }

  trackByManga(_: number, manga: MangaType) {
    return manga.id;
  }

  ngOnDestroy() {
    this._subscriptions.forEach((el) => el.unsubscribe());
  }

  private _navigate(queryParams: Params, isReplaced = false) {
    this._router.navigate([], {
      relativeTo: this._route,
      // Anything but another page starts again from the first
      queryParams: { page: null, ...queryParams, perPage: null },
      queryParamsHandling: 'merge',
      replaceUrl: isReplaced,
      scroll: 'manual',
    });
  }

  private _readQuery(params: ParamMap): BrowseQuery {
    const sort = Number(params.get('sort'));
    const page = Number(params.get('page'));
    const tags = (params.get('tags') ?? '')
      .split(',')
      .map((tag) => (/^\d+$/.test(tag) ? OLD_TAGS[Number(tag)] : tag.trim()))
      .filter((tag) => !!tag);
    return {
      search: (params.get('search') ?? '').trim(),
      tags: [...new Set(tags)],
      sort: SortOptions[sort] ? sort : 0,
      pages:
        Number.isInteger(page) && page > 0 ? Math.min(page + 1, MAX_PAGES) : 1,
    };
  }

  private _getWhere(query: BrowseQuery): RepositoryWhere[] {
    const where: RepositoryWhere[] = query.tags.map((tag) => ({
      element: 'manga.tags',
      value: tag,
      specialType: 'tag',
    }));
    if (query.search)
      where.push({
        element: 'manga.name',
        value: query.search,
        specialType: 'like',
      });
    return where;
  }

  private _showTags(tags: TagType[], selected: string[]) {
    // Selected ones stay, so that they can be removed where they were added
    const shown = tags.filter(
      (tag) => tag.count > 0 || selected.includes(tag.name)
    );
    const names = shown.map((tag) => tag.name);
    this.genres = GENRES.filter(({ name }) => names.includes(name));
    this.tagGroups = [...new Set(shown.map((tag) => tag.group))].map(
      (name) => ({ name, tags: shown.filter((tag) => tag.group === name) })
    );
    this.tagCount = shown.length;
    this._cdr.markForCheck();
  }

  private _load(query: BrowseQuery) {
    const previous = this.query;
    const isNextPage =
      !this.isLoading &&
      !this.hasFailed &&
      query.pages === previous.pages + 1 &&
      query.search === previous.search &&
      query.sort === previous.sort &&
      query.tags.join() === previous.tags.join();
    const shown = isNextPage ? this.mangaList ?? [] : [];

    this.query = query;
    this.isLoading = true;
    this.hasFailed = false;
    this._cdr.markForCheck();

    return this._mangaHttpService
      .getManga(undefined, {
        where: this._getWhere(query),
        take: (isNextPage ? 1 : query.pages) * PAGE_LENGTH,
        skip: isNextPage ? previous.pages * PAGE_LENGTH : 0,
        order: SortOptions[query.sort].value,
      })
      .pipe(
        tap((res) => {
          this.isLoading = false;
          this.hasFailed = res?.status !== 'success';
          if (!this.hasFailed) {
            const ids = new Set(shown.map((manga) => manga.id));
            const list: MangaType[] = res.data?.list ?? [];
            // Titles can move to the next page between two requests
            this.mangaList = [
              ...shown,
              ...list.filter((manga) => !ids.has(manga.id)),
            ];
            this.count = res.data?.count ?? 0;
          }
          this._cdr.detectChanges();
          if (this._scrollPosition)
            this._viewportScroller.scrollToPosition(this._scrollPosition);
          this._scrollPosition = null;
        })
      );
  }
}
