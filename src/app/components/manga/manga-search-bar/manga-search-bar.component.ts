import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { debounceTime, filter, Subject, Subscription } from 'rxjs';

const BROWSE_PATH = '/manga/browse';

/** On the browse page it filters while typing, and shows what is searched. */
@Component({
  selector: 'app-manga-search-bar',
  standalone: false,
  templateUrl: './manga-search-bar.component.html',
  styleUrls: ['./manga-search-bar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaSearchBarComponent implements OnDestroy {
  searchString = '';

  /** The search in the address, as far as this component knows. */
  private _current = '';
  private _typed$ = new Subject<void>();
  private _subscriptions: Subscription[] = [];

  constructor(private _router: Router, private _cdr: ChangeDetectorRef) {
    this._readAddress();
    this._subscriptions.push(
      _router.events
        .pipe(filter((event) => event instanceof NavigationEnd))
        .subscribe(() => this._readAddress()),
      this._typed$.pipe(debounceTime(400)).subscribe(() => {
        // The page can have changed since the last key
        if (this._isBrowsing) this.search();
      })
    );
  }

  onInput(event: Event) {
    this.searchString = (event.target as HTMLInputElement).value;
    this._typed$.next();
  }

  search() {
    const search = this.searchString.trim();
    const isBrowsing = this._isBrowsing;
    if (isBrowsing ? search === this._current : !search) return;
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
    // Elsewhere there are no results to update
    if (this._isBrowsing) this.search();
  }

  ngOnDestroy() {
    this._subscriptions.forEach((el) => el.unsubscribe());
  }

  private get _isBrowsing(): boolean {
    return this._router.url.split('?')[0] === BROWSE_PATH;
  }

  private _readAddress() {
    const { queryParams } = this._router.parseUrl(this._router.url);
    const search = this._isBrowsing ? queryParams['search'] ?? '' : '';
    // Otherwise this would undo what was typed since the search started
    if (search === this._current) return;
    this._current = search;
    this.searchString = search;
    this._cdr.markForCheck();
  }
}
