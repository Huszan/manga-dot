import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { SortOptions, Tags } from '../../manga/manga-browse/manga-browse.component';
import { MangaCarouselItem } from '../../manga/manga-carousel/manga-carousel.component';

interface Genre {
  name: string;
  /** The position in the list of tags, which the browse page expects. */
  tag: number;
  color: string;
  cover?: MangaType;
}

const ROW_LENGTH = 24;
const TOP_LENGTH = 10;
const SPOTLIGHT_LENGTH = 5;

const GENRE_COLORS: [name: string, color: string][] = [
  ['Action', '#0f6a70'],
  ['Fantasy', '#1a5f72'],
  ['Comedy', '#b52c1b'],
  ['Horror', '#37327e'],
  ['Sports', '#1a51b3'],
  ['Romance', '#b0284a'],
  ['Mystery', '#2a4678'],
  ['Supernatural', '#17534a'],
];

@Component({
  selector: 'app-home-view',
  standalone: false,
  templateUrl: './home-view.component.html',
  styleUrls: ['./home-view.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeViewComponent implements OnDestroy {
  // Undefined while loading, and empty when there is nothing to show
  spotlight?: MangaType[];
  popular?: MangaCarouselItem[];
  newest?: MangaCarouselItem[];
  bestRated?: MangaCarouselItem[];

  progressList: ReadProgressType[] | null = null;
  continueItems: MangaCarouselItem[] = [];

  genres: Genre[] = GENRE_COLORS.map(([name, color]) => ({
    name,
    color,
    tag: Tags.indexOf(name),
  }));

  private _subscriptions: Subscription[] = [];

  constructor(
    private _mangaHttpService: MangaHttpService,
    private _readProgressService: ReadProgressService,
    private _cdr: ChangeDetectorRef
  ) {
    this._fetchManga(0, (list) => {
      // Its covers are shown large and not blurred
      this.spotlight = list
        .filter((manga) => !manga.isMature)
        .slice(0, SPOTLIGHT_LENGTH);
      this.popular = this._toItems(list.slice(0, TOP_LENGTH));
      this._setGenreCovers(list);
    });
    this._fetchManga(2, (list) => (this.newest = this._toItems(list)));
    this._fetchManga(5, (list) => (this.bestRated = this._toItems(list)));

    // The list is kept between pages, so chapter counts in it get out of date.
    // The first load is started by the service itself.
    if (_readProgressService.readProgressList$.value !== null)
      _readProgressService.getProgress();

    this._subscriptions.push(
      _readProgressService.readProgressList$.subscribe((list) => {
        this.progressList = list;
        this.continueItems = (list ?? []).flatMap((progress) =>
          progress.manga ? [{ manga: progress.manga, progress }] : []
        );
        _cdr.markForCheck();
      })
    );
  }

  /** `sort` is a position in `SortOptions`. */
  getBrowseLink(sort: number) {
    return { link: '/manga/browse', queryParams: { sort } };
  }

  ngOnDestroy(): void {
    this._subscriptions.forEach((el) => {
      el.unsubscribe();
    });
  }

  private _fetchManga(sort: number, next: (list: MangaType[]) => void) {
    this._subscriptions.push(
      this._mangaHttpService
        .getManga(undefined, {
          take: ROW_LENGTH,
          order: SortOptions[sort].value,
        })
        .subscribe((res) => {
          next(res?.data?.list ?? []);
          this._cdr.markForCheck();
        })
    );
  }

  private _toItems(list: MangaType[]): MangaCarouselItem[] {
    return list.map((manga) => ({ manga }));
  }

  /** Gives each genre the cover of a different popular manga. */
  private _setGenreCovers(list: MangaType[]) {
    const unused = list.filter((manga) => !manga.isMature);
    this.genres = this.genres.map((genre) => {
      const index = unused.findIndex((manga) =>
        manga.tags.includes(genre.name)
      );
      const [cover] = index < 0 ? [] : unused.splice(index, 1);
      return { ...genre, cover };
    });
  }
}
