import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { FavoriteService } from 'src/app/services/data/favorite.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { FavoriteType } from 'src/app/types/favorite.type';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { fakeArray } from 'src/app/utils/base';
import { toTimeAgo } from 'src/app/utils/time';

type FavoriteSort = 'added' | 'updated' | 'name';

const SORTS: { id: FavoriteSort; name: string }[] = [
  { id: 'added', name: 'Recently added' },
  { id: 'updated', name: 'Recently updated' },
  { id: 'name', name: 'Title A to Z' },
];

const COMPARE: {
  [sort in FavoriteSort]: (a: FavoriteType, b: FavoriteType) => number;
} = {
  added: (a, b) => b.addedDate.getTime() - a.addedDate.getTime(),
  updated: (a, b) =>
    b.manga.lastUpdateDate.getTime() - a.manga.lastUpdateDate.getTime(),
  name: (a, b) => a.manga.name.localeCompare(b.manga.name),
};

/**
 * All favorites of the user who is logged in, as a section of a page. Show it only
 * to users: without one, it keeps waiting for the list.
 */
@Component({
  selector: 'app-manga-favorites',
  standalone: false,
  templateUrl: './manga-favorites.component.html',
  styleUrls: ['./manga-favorites.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaFavoritesComponent implements OnDestroy {
  readonly sorts = SORTS;
  readonly placeholders = fakeArray(7);

  sort: FavoriteSort = 'added';
  /** Undefined while loading. */
  mangaList?: MangaType[];
  hasFailed = false;

  private _favorites: FavoriteType[] | null = null;
  private _progressList: ReadProgressType[] = [];
  private _subs = new Subscription();

  constructor(
    private _favoriteService: FavoriteService,
    readProgressService: ReadProgressService,
    cdr: ChangeDetectorRef
  ) {
    // The first load is started by the service itself
    if (_favoriteService.favorites$.value) _favoriteService.load();
    this._subs.add(
      _favoriteService.favorites$.subscribe((list) => {
        this._favorites = list;
        this._update();
        cdr.markForCheck();
      })
    );
    this._subs.add(
      _favoriteService.hasFailed$.subscribe((hasFailed) => {
        this.hasFailed = hasFailed;
        cdr.markForCheck();
      })
    );
    this._subs.add(
      readProgressService.readProgressList$.subscribe((list) => {
        this._progressList = list ?? [];
        cdr.markForCheck();
      })
    );
  }

  get countLabel(): string {
    const count = this.mangaList?.length;
    return count === 1 ? '1 title' : `${count} titles`;
  }

  setSort(sort: FavoriteSort) {
    this.sort = sort;
    this._update();
  }

  retry() {
    this._favoriteService.load();
  }

  getProgress(manga: MangaType): ReadProgressType | undefined {
    return this._progressList.find((el) => el.mangaId === manga.id);
  }

  /** What the titles are sorted by, unless the tile already shows it. */
  getInfo(manga: MangaType): string | undefined {
    return this.sort === 'updated'
      ? `Updated ${toTimeAgo(manga.lastUpdateDate)}`
      : undefined;
  }

  trackByManga(_: number, manga: MangaType) {
    return manga.id;
  }

  ngOnDestroy() {
    this._subs.unsubscribe();
  }

  private _update() {
    this.mangaList = this._favorites
      ? [...this._favorites].sort(COMPARE[this.sort]).map(({ manga }) => manga)
      : undefined;
  }
}
