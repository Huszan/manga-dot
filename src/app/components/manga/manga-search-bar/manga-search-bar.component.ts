import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { NavigationEnd, Router } from '@angular/router';
import {
  debounceTime,
  EMPTY,
  filter,
  Observable,
  Subject,
  Subscription,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { MangaType } from 'src/app/types/manga.type';

const BROWSE_PATH = '/manga/browse';
const SUGGESTION_COUNT = 5;

/**
 * On the browse page it filters while typing, and shows what is searched.
 * Elsewhere it suggests the most popular results in a dropdown.
 */
@Component({
  selector: 'app-manga-search-bar',
  standalone: false,
  templateUrl: './manga-search-bar.component.html',
  styleUrls: ['./manga-search-bar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaSearchBarComponent implements OnDestroy {
  @ViewChild('input') input?: ElementRef<HTMLInputElement>;
  @ViewChild(MatAutocompleteTrigger) trigger?: MatAutocompleteTrigger;

  searchString = '';
  isBrowsing = false;
  /** Undefined until the first results for what was typed are loaded. */
  suggestions?: { search: string; list: MangaType[]; count: number };

  /** The search in the address, as far as this component knows. */
  private _current = '';
  private _typed$ = new Subject<void>();
  /** Results that are still loading are not shown after this. */
  private _dismissed$ = new Subject<void>();
  private _subscriptions: Subscription[] = [];

  constructor(
    private _router: Router,
    private _cdr: ChangeDetectorRef,
    private _mangaHttpService: MangaHttpService
  ) {
    this._readAddress();
    this._subscriptions.push(
      _router.events
        .pipe(filter((event) => event instanceof NavigationEnd))
        .subscribe(() => {
          this._dismissSuggestions();
          this._readAddress();
        }),
      this._typed$
        .pipe(
          debounceTime(400),
          switchMap(() => {
            // The page can have changed since the last key
            if (!this.isBrowsing) return this._loadSuggestions();
            this.search();
            return EMPTY;
          })
        )
        .subscribe()
    );
  }

  onInput(event: Event) {
    this.searchString = (event.target as HTMLInputElement).value;
    if (!this.searchString.trim()) this._dismissSuggestions();
    this._typed$.next();
  }

  onEnter(event: Event) {
    // The dropdown has already handled it when one of its options is active
    if (event.defaultPrevented || (event as KeyboardEvent).isComposing) return;
    this.search();
  }

  /** Without a manga, it shows all results. */
  onSelect(manga: MangaType | null) {
    if (!manga) return this.search();
    this.searchString = '';
    this._dismissSuggestions();
    this._router.navigate(['/manga', manga.id]);
  }

  /** What the field contains after an option is selected. */
  getFieldText = (manga: MangaType | null) => (manga ? '' : this.searchString);

  /** The name that was found, when it is not the one shown, or the authors. */
  getDetails(manga: MangaType): string {
    const search = this.suggestions!.search.toLowerCase();
    const isFound = (name: string) => name.toLowerCase().includes(search);
    const altName = isFound(manga.name)
      ? undefined
      : manga.altNames?.find(isFound);
    return altName ?? manga.authors.join(', ');
  }

  trackById(_: number, manga: MangaType) {
    return manga.id;
  }

  search() {
    const search = this.searchString.trim();
    const isBrowsing = this.isBrowsing;
    if (isBrowsing ? search === this._current : !search) return;
    this._dismissSuggestions();
    this._current = search;
    this._router.navigate([BROWSE_PATH], {
      queryParams: { search: search || null, page: null },
      // Keeps the tags and the order
      queryParamsHandling: isBrowsing ? 'merge' : undefined,
      // One step back instead of one for every pause while typing
      replaceUrl: isBrowsing,
    });
  }

  clear() {
    this.searchString = '';
    this._dismissSuggestions();
    // Elsewhere there are no results to update
    if (this.isBrowsing) this.search();
  }

  ngOnDestroy() {
    this._subscriptions.forEach((el) => el.unsubscribe());
  }

  private _loadSuggestions(): Observable<unknown> {
    const search = this.searchString.trim();
    if (!search) return EMPTY;
    return this._mangaHttpService
      .getManga(undefined, {
        where: [{ element: 'manga.name', value: search, specialType: 'like' }],
        take: SUGGESTION_COUNT,
        order: { element: 'manga.view_count', sort: 'DESC' },
      })
      .pipe(
        takeUntil(this._dismissed$),
        tap((res) => {
          if (res?.status !== 'success') return this._dismissSuggestions();
          this.suggestions = {
            search,
            list: res.data?.list ?? [],
            count: res.data?.count ?? 0,
          };
          this._cdr.detectChanges();
          // It does not open by itself for a text it has seen before
          if (document.activeElement === this.input?.nativeElement)
            this.trigger?.openPanel();
        })
      );
  }

  private _dismissSuggestions() {
    this._dismissed$.next();
    this.suggestions = undefined;
    this.trigger?.closePanel();
    this._cdr.markForCheck();
  }

  private _readAddress() {
    this.isBrowsing = this._router.url.split('?')[0] === BROWSE_PATH;
    this._cdr.markForCheck();
    const { queryParams } = this._router.parseUrl(this._router.url);
    const search = this.isBrowsing ? queryParams['search'] ?? '' : '';
    // Otherwise this would undo what was typed since the search started
    if (search === this._current) return;
    this._current = search;
    this.searchString = search;
  }
}
