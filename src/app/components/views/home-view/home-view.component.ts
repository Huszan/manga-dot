import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
} from '@angular/core';
import { combineLatest, Subscription } from 'rxjs';
import { FavoriteService } from 'src/app/services/data/favorite.service';
import {
  GenreCovers,
  GenreService,
  GENRES,
} from 'src/app/services/data/genre.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { SortOptions } from '../../manga/manga-browse/manga-browse.component';
import { MangaCarouselItem } from '../../manga/manga-carousel/manga-carousel.component';

const ROW_LENGTH = 24;
const TOP_LENGTH = 10;
const SPOTLIGHT_LENGTH = 5;

// The subjects must be in `SUBJECTS` of the contact form
const CONTACT_LINKS = [
  {
    label: 'Report a missing chapter',
    subject: 'Report missing chapters/pages',
  },
  { label: 'Request a manga', subject: 'New manga request' },
  { label: 'Suggest a feature', subject: 'Feature request' },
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
  favoriteItems: MangaCarouselItem[] = [];

  genres = GENRES;
  genreCovers: GenreCovers = {};
  contactLinks = CONTACT_LINKS;

  private _subscriptions: Subscription[] = [];

  constructor(
    private _mangaHttpService: MangaHttpService,
    private _readProgressService: ReadProgressService,
    private _cdr: ChangeDetectorRef,
    genreService: GenreService,
    favoriteService: FavoriteService
  ) {
    this._fetchManga(0, (list) => {
      // Its covers are shown large and not blurred
      this.spotlight = list
        .filter((manga) => !manga.isMature)
        .slice(0, SPOTLIGHT_LENGTH);
      this.popular = this._toItems(list.slice(0, TOP_LENGTH));
    });
    this._subscriptions.push(
      _mangaHttpService.getTags().subscribe((tags) => {
        if (!tags) return;
        const names = tags.filter((el) => el.count > 0).map((el) => el.name);
        this.genres = this.genres.filter(({ name }) => names.includes(name));
        _cdr.markForCheck();
      }),
      genreService.getCovers().subscribe((covers) => {
        this.genreCovers = covers;
        _cdr.markForCheck();
      })
    );
    this._fetchManga(2, (list) => (this.newest = this._toItems(list)));
    this._fetchManga(5, (list) => (this.bestRated = this._toItems(list)));

    // These lists are kept between pages, so chapter counts in them get out of
    // date. The first load is started by the services themselves.
    if (_readProgressService.readProgressList$.value !== null)
      _readProgressService.getProgress();
    if (favoriteService.favorites$.value !== null) favoriteService.load();

    this._subscriptions.push(
      _readProgressService.readProgressList$.subscribe((list) => {
        this.progressList = list;
        this.continueItems = (list ?? []).flatMap((progress) =>
          progress.manga ? [{ manga: progress.manga, progress }] : []
        );
        _cdr.markForCheck();
      }),
      combineLatest([
        favoriteService.favorites$,
        _readProgressService.readProgressList$,
      ]).subscribe(([favorites, progressList]) => {
        this.favoriteItems = (favorites ?? []).map(({ manga }) => ({
          manga,
          progress: progressList?.find((el) => el.mangaId === manga.id),
        }));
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
}
