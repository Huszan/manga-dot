import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostBinding,
  HostListener,
  NgZone,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, Subscription } from 'rxjs';
import { AuthService } from 'src/app/services/data/auth.service';
import { MangaService } from 'src/app/services/data/manga.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { ReaderSettingsService } from 'src/app/services/data/reader-settings.service';
import { ThemeService } from 'src/app/services/theme.service';
import { WakeLockService } from 'src/app/services/wake-lock.service';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { ChapterType } from 'src/app/types/chapter.type';
import { MangaType } from 'src/app/types/manga.type';
import { PageType } from 'src/app/types/page.type';
import {
  ReaderLayout,
  ReaderSettings,
} from 'src/app/types/reader-settings.type';
import { AgeRestriction } from 'src/app/types/server-response.type';
import {
  isStrip,
  PageRatios,
  pairFrom,
  pairWith,
} from 'src/app/utils/page-pairs';
import { ReaderSettingsComponent } from '../reader-settings/reader-settings.component';

type PageState = 'waiting' | 'loading' | 'loaded' | 'failed' | 'missing';

/** In pixels. */
const GAPS = { none: 0, small: 16, large: 64 };
const PAGES_AHEAD = 3;
/** Its pages are always a strip. */
const STRIP_TAG = 'Webtoon';
/** How long to wait for images that tell what the pages are like. */
const DETECTION_TIMEOUT = 5000;
/** The same as in the styles. */
const HEADER_HEIGHT = 56;
/** Smaller movements do not show or hide the bars. */
const SCROLL_TOLERANCE = 6;

@Component({
  selector: 'app-manga-chapter',
  standalone: false,
  templateUrl: './manga-chapter.component.html',
  styleUrls: ['./manga-chapter.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaChapterComponent implements OnInit, OnDestroy {
  @ViewChildren('pageRef') pageRefs!: QueryList<ElementRef<HTMLElement>>;
  @ViewChild(ReaderSettingsComponent) settingsPanel?: ReaderSettingsComponent;

  mangaId = 0;
  chapterId = 0;
  manga: MangaType | null = null;
  pages: PageType[] | null = null;
  pageStates: PageState[] = [];
  /** The page in the middle of the screen, or the first one that is shown. */
  currentPage = 0;

  /** Null until the pages are loaded and it is known what suits them. */
  layout: ReaderLayout | null = null;
  /** The pages on the screen, when they are not in a strip. */
  shownPages: number[] = [];
  /** The end of the chapter is shown instead of pages. */
  isAtEnd = false;

  loadError: string | null = null;
  restriction: AgeRestriction | null = null;

  settings: ReaderSettings = this._readerSettings.get(0);
  hasOwnSettings = false;
  readonly canBeFullscreen = document.fullscreenEnabled;
  areBarsHidden = false;

  private _ratios: PageRatios = [];
  /** What was found out about a manga, also used for its other chapters. */
  private _detected?: { mangaId: number; layout: ReaderLayout };
  private _detectionTimeout?: ReturnType<typeof setTimeout>;
  /** Chooses the shown pages again, when more is known about them. */
  private _choosePages: () => number[] = () => [0];
  private _loadId = 0;
  private _isRetrying = false;
  private _lastScroll = 0;
  private _lastWidth = window.innerWidth;
  /** How much of the current page is above the top, to keep it there. */
  private _pageOffset = 0;
  private _frame?: number;
  private _subs = new Subscription();

  constructor(
    private _cdr: ChangeDetectorRef,
    private _zone: NgZone,
    private _route: ActivatedRoute,
    private _router: Router,
    private _title: Title,
    private _element: ElementRef<HTMLElement>,
    private _readerSettings: ReaderSettingsService,
    private _wakeLock: WakeLockService,
    private _mangaService: MangaService,
    private _mangaHttp: MangaHttpService,
    private _readProgressService: ReadProgressService,
    private _authService: AuthService,
    private _theme: ThemeService
  ) {}

  ngOnInit() {
    this._subs.add(
      this._mangaService.selectedManga$.subscribe(() => this._updateManga())
    );
    this._subs.add(
      this._mangaService.loadError$.subscribe((error) => {
        this.loadError = error;
        this._cdr.markForCheck();
      })
    );
    this._subs.add(
      this._mangaService.restriction$.subscribe((restriction) => {
        this.restriction = restriction;
        this._cdr.markForCheck();
      })
    );
    this._subs.add(
      this._theme.isDark$.subscribe(() => this._cdr.markForCheck())
    );
    this._subs.add(
      this._mangaService.accessChange$.subscribe(() => this._load())
    );
    // Other chapters are opened from this page, which then stays the same
    this._subs.add(
      this._route.paramMap.subscribe((params) => {
        this.mangaId = Number(params.get('id'));
        this.chapterId = Number(params.get('chapter'));
        this._readSettings();
        this._updateManga();
        this._load();
      })
    );
    this._zone.runOutsideAngular(() => {
      window.addEventListener('scroll', this._onScroll, { passive: true });
      window.addEventListener('resize', this._onResize);
    });
  }

  /** With `page-light` or `page-dark`, which set the other colours. */
  @HostBinding('class')
  get background(): string {
    // The messages shown instead of the pages follow the theme of the site
    if (this.loadError || this.restriction) return '';
    let { background } = this.settings;
    if (background === 'site')
      background = this._theme.isDark$.value ? 'dark' : 'white';
    const isDark = background === 'dark' || background === 'black';
    return `${isDark ? 'page-dark' : 'page-light'} ${background}`;
  }

  get stripWidth(): string {
    return `${this.settings.stripWidth}px`;
  }

  get gap(): string {
    return `${GAPS[this.settings.gap]}px`;
  }

  /** The colour that everything is multiplied with, or null for no change. */
  get tint(): string | null {
    const { brightness, warmth } = this.settings;
    if (brightness === 100 && warmth === 0) return null;
    // Less green and much less blue looks warmer
    const channels = [0, 0.25, 0.6].map((loss) =>
      Math.round(255 * (brightness / 100) * (1 - (loss * warmth) / 100))
    );
    return `rgb(${channels.join(', ')})`;
  }

  /** Without the scrollbar, which `100vw` includes. */
  readerWidth = `${document.documentElement.clientWidth}px`;

  get readerClasses(): string[] {
    return this.layout === 'strip'
      ? ['strip']
      : ['paged', this.layout ?? '', this.settings.fit];
  }

  get direction(): 'ltr' | 'rtl' {
    return this.layout === 'strip' ? 'ltr' : this.settings.direction;
  }

  get lastPage(): number {
    return this.shownPages[this.shownPages.length - 1] ?? this.currentPage;
  }

  get chapters(): ChapterType[] | undefined {
    return this.manga?.chapters;
  }

  get chapter(): ChapterType | undefined {
    return this.chapters?.[this.chapterId];
  }

  get previousLink(): (string | number)[] | null {
    return this._linkTo(this.chapterId - 1);
  }

  get nextLink(): (string | number)[] | null {
    return this._linkTo(this.chapterId + 1);
  }

  private _linkTo(chapter: number): (string | number)[] | null {
    return this.chapters?.[chapter] ? ['/manga', this.mangaId, chapter] : null;
  }

  // Loading

  private _updateManga() {
    const manga = this._mangaService.selectedManga$.value;
    this.manga = manga?.id === this.mangaId ? manga : null;
    this._title.setTitle(
      this.chapter
        ? `Manga dot | ${this.manga!.name} - ${this.chapter.name}`
        : 'Manga dot'
    );
    this._cdr.markForCheck();
  }

  private async _load() {
    const loadId = ++this._loadId;
    this.pages = null;
    this.pageStates = [];
    this.currentPage = 0;
    this._ratios = [];
    this.shownPages = [];
    this.isAtEnd = false;
    // Hidden on purpose when it is not a strip, so they stay hidden
    if (this.layout === 'strip') this.areBarsHidden = false;
    this.layout = null;
    clearTimeout(this._detectionTimeout);
    this._cdr.markForCheck();

    // Pages from an earlier visit are not shown in the meantime. Their links are
    // different, so every image would be downloaded twice.
    const isLoaded = await this._mangaService.requestPages(
      this.mangaId,
      this.chapterId
    );
    if (!isLoaded || loadId !== this._loadId) return;

    this.pages = this.chapter?.pages ?? [];
    this.pageStates = this.pages.map((page) =>
      page.isMissing ? 'missing' : 'waiting'
    );
    const lastRead = Number(
      this._route.snapshot.queryParamMap.get('lastReadPage')
    );
    if (lastRead > 0)
      this.currentPage = Math.max(
        0,
        Math.min(lastRead, this.pages.length - 1)
      );
    this._cdr.detectChanges();
    this._loadNearby();
    // Without this, the images that decide the layout would not start to load
    this._cdr.detectChanges();
    this._updateLayout();
    if (!this.layout)
      this._detectionTimeout = setTimeout(
        () => this._updateLayout(true),
        DETECTION_TIMEOUT
      );
  }

  // Layout

  private _chooseLayout(isLate: boolean): ReaderLayout | null {
    const { mode } = this.settings;
    if (mode === 'strip' || !this.pages?.length) return 'strip';
    if (mode === 'single') return 'single';
    if (mode === 'double')
      return window.innerWidth > window.innerHeight ? 'double' : 'single';

    if (this.manga?.tags.includes(STRIP_TAG)) return 'strip';
    if (this._detected?.mangaId === this.mangaId) return this._detected.layout;
    const isLoading = !isLate && this.pageStates.includes('loading');
    const isLongStrip = isStrip(this._ratios, isLoading);
    // Without any image, only the messages about them are shown
    if (isLongStrip === null) return isLoading ? null : 'strip';
    const layout = isLongStrip ? 'strip' : 'single';
    this._detected = { mangaId: this.mangaId, layout };
    return layout;
  }

  /** Returns whether it changed, which opens the current page again. */
  private _updateLayout(isLate = false): boolean {
    if (!this.pages) return false;
    const layout = this._chooseLayout(isLate);
    if (layout === this.layout) return false;
    const isFirst = this.layout === null;
    this.layout = layout;
    // The end stays, with the comment that may be written there. Turning a phone
    // or opening its keyboard can change the layout.
    if (this.isAtEnd && layout && layout !== 'strip') {
      this._choosePages = () => this._pairWith(this.pages!.length - 1);
      this._cdr.detectChanges();
      return true;
    }
    this.isAtEnd = false;
    this.shownPages = [];
    if (layout === 'strip') this.areBarsHidden = false;
    this._cdr.detectChanges();
    if (!layout) return true;
    clearTimeout(this._detectionTimeout);
    // A strip starts below the header of the site
    if (isFirst && layout === 'strip' && this.currentPage === 0)
      this._updatePosition();
    else this.goToPage(this.currentPage);
    return true;
  }

  /** Loads the images near the current page. */
  private _loadNearby() {
    const height = window.innerHeight;
    this.pageRefs.forEach((ref, i) => {
      if (this.pageStates[i] !== 'waiting') return;
      // When going back, two pages can be needed
      const pagesBehind = this.layout === 'double' ? 2 : 1;
      let isNear =
        i >= this.currentPage - pagesBehind && i <= this.lastPage + PAGES_AHEAD;
      if (!isNear && this.layout === 'strip') {
        const rect = ref.nativeElement.getBoundingClientRect();
        isNear = rect.bottom > -height && rect.top < 2 * height;
      }
      if (isNear) this.pageStates[i] = 'loading';
    });
  }

  onImageLoad(i: number, event: Event) {
    const page = this.pageRefs.get(i)?.nativeElement;
    if (!page) return;
    const { naturalWidth, naturalHeight } = event.target as HTMLImageElement;
    this._ratios[i] = naturalHeight ? naturalWidth / naturalHeight : undefined;
    if (this.layout !== 'strip') {
      this.pageStates[i] = 'loaded';
      if (!this.layout) this._updateLayout();
      else if (this.shownPages.includes(i)) this._onShownPageLoad();
      return;
    }

    const before = page.getBoundingClientRect();
    this.pageStates[i] = 'loaded';
    this._cdr.detectChanges();
    // Its height was a guess. What is being read must not move.
    if (before.bottom <= HEADER_HEIGHT + 1)
      this._scrollTo(
        window.scrollY + page.getBoundingClientRect().height - before.height
      );
    this._updatePosition();
  }

  onImageError(i: number) {
    this.pageStates[i] = 'failed';
    if (!this.layout) this._updateLayout();
  }

  private _onShownPageLoad() {
    // One of them can turn out to be two pages in one image
    if (this.shownPages.length > 1 && !this.isAtEnd)
      this._open(this._choosePages);
    else this._saveProgress();
  }

  /** Loads all images that failed again. */
  async onRetry() {
    if (this._isRetrying || !this.chapter?.id) return;
    this._isRetrying = true;
    const loadId = this._loadId;
    // The links stop working after some hours, so new ones are needed
    const res = await firstValueFrom(
      this._mangaHttp.getMangaPages(this.mangaId, this.chapter.id)
    );
    this._isRetrying = false;
    const pages = res?.data?.pages as PageType[] | undefined;
    if (loadId !== this._loadId || !this.pages) return;
    if (pages?.length !== this.pages.length) return;

    // A new link would download an image again that is already there
    this.pages = this.pages.map((page, i) =>
      ['loaded', 'loading'].includes(this.pageStates[i]) ? page : pages[i]
    );
    this.pageStates = this.pageStates.map((state, i) => {
      if (state !== 'failed') return state;
      return pages[i].isMissing ? 'missing' : 'waiting';
    });
    if (this.layout !== 'strip') this._loadNearby();
    this._cdr.detectChanges();
    this._updatePosition();
  }

  trackByIndex(index: number) {
    return index;
  }

  // Position

  private _onScroll = () => {
    this._frame ??= requestAnimationFrame(() => {
      this._frame = undefined;
      this._updateBars();
      this._updatePosition();
    });
  };

  private _onResize = () => {
    // The address bar of a phone changes only the height
    if (window.innerWidth !== this._lastWidth) {
      this._lastWidth = window.innerWidth;
      this.readerWidth = `${document.documentElement.clientWidth}px`;
      this._cdr.detectChanges();
      this._restorePosition();
    }
    // A phone can be turned
    if (this.settings.mode === 'double')
      this._zone.run(() => this._updateLayout());
    this._onScroll();
  };

  private _updateBars() {
    if (this.layout !== 'strip') return;
    const scroll = window.scrollY;
    const change = scroll - this._lastScroll;
    if (Math.abs(change) < SCROLL_TOLERANCE) return;
    this._lastScroll = scroll;
    const areHidden =
      change > 0 && !!this.pages && !this.settingsPanel?.isOpen;
    if (areHidden === this.areBarsHidden) return;
    this._zone.run(() => {
      this.areBarsHidden = areHidden;
      this._cdr.detectChanges();
    });
  }

  /** Finds the current page of a strip. */
  private _updatePosition() {
    if (this.layout !== 'strip') return;
    if (!this.pages?.length || !this.pageRefs.length) return;
    const rects = this.pageRefs.map((ref) =>
      ref.nativeElement.getBoundingClientRect()
    );
    const isAtEnd = rects[rects.length - 1].bottom <= window.innerHeight;
    const middle = window.innerHeight / 2;
    let current = rects.length - 1;
    while (!isAtEnd && current > 0 && rects[current].top > middle) current--;

    const { top, height } = rects[current];
    this._pageOffset = height ? -top / height : 0;
    this._zone.run(() => {
      this.currentPage = current;
      this._loadNearby();
      this._saveProgress();
      this._cdr.detectChanges();
    });
  }

  /** Keeps the same part of the page on screen after its size changed. */
  private _restorePosition() {
    if (this.layout !== 'strip') return;
    const page = this.pageRefs.get(this.currentPage)?.nativeElement;
    // Above the pages there is nothing to keep
    if (!page || (this.currentPage === 0 && this._pageOffset < 0)) return;
    const { top, height } = page.getBoundingClientRect();
    this._scrollTo(window.scrollY + top + this._pageOffset * height);
  }

  /** Scrolls without showing or hiding the bars. */
  private _scrollTo(top: number) {
    window.scrollTo(0, top);
    this._lastScroll = window.scrollY;
  }

  goToPage(index: number) {
    if (this.layout !== 'strip') {
      this._open(() => this._pairWith(index));
      this._scrollToReader();
      return;
    }
    const page = this.pageRefs.get(index)?.nativeElement;
    if (!page) return;
    this._scrollTo(
      window.scrollY +
        page.getBoundingClientRect().top -
        (this.areBarsHidden ? 0 : HEADER_HEIGHT)
    );
    this._updatePosition();
  }

  // Single and double pages

  private _pairFrom(page: number): number[] {
    if (this.layout !== 'double') return [page];
    const { isFirstAlone } = this.settings;
    return pairFrom(page, this._ratios, this.pages!.length, isFirstAlone);
  }

  private _pairWith(page: number): number[] {
    if (this.layout !== 'double') return [page];
    const { isFirstAlone } = this.settings;
    return pairWith(page, this._ratios, this.pages!.length, isFirstAlone);
  }

  private _open(choosePages: () => number[]) {
    this._choosePages = choosePages;
    this.shownPages = choosePages();
    this.currentPage = this.shownPages[0];
    this.isAtEnd = false;
    this._loadNearby();
    this._saveProgress();
    this._cdr.detectChanges();
  }

  /** Each page starts at its top. */
  private _scrollToReader() {
    const { top } = this._element.nativeElement.getBoundingClientRect();
    this._scrollTo(window.scrollY + top);
  }

  /** Opens the next or previous pages, or the next chapter after the end. */
  turn(isForward: boolean) {
    if (!this.pages?.length || !this.layout) return;
    if (isForward) {
      if (this.isAtEnd) {
        if (this.nextLink) this._router.navigate(this.nextLink);
        return;
      }
      const page = this.lastPage + 1;
      if (page >= this.pages.length) {
        this.isAtEnd = true;
        this._cdr.detectChanges();
      } else {
        this._open(() => this._pairFrom(page));
      }
    } else if (this.isAtEnd) this._open(this._choosePages);
    else {
      const page = this.currentPage - 1;
      if (page < 0) return;
      // Without pages that were shown already
      this._open(() => this._pairWith(page).filter((el) => el <= page));
    }
    this._scrollToReader();
  }

  /** The sides turn the page, and the middle shows or hides the bars. */
  onTap(event: MouseEvent) {
    if (!this.layout || this.layout === 'strip') return;
    // This only closes the settings
    if (this.settingsPanel?.isOpen) return;
    if ((event.target as Element).closest('a, button, input')) return;
    const position = event.clientX / document.documentElement.clientWidth;
    if (position > 1 / 3 && position < 2 / 3) {
      this.areBarsHidden = !this.areBarsHidden;
      this._cdr.detectChanges();
      this._scrollToReader();
    } else this._turnTo(position < 0.5);
  }

  private _turnTo(isLeft: boolean) {
    this.turn(isLeft === (this.settings.direction === 'rtl'));
  }

  private _saveProgress() {
    // Pages that could not be seen do not count as read
    const shown = this.shownPages.length ? this.shownPages : [this.currentPage];
    const isSeen = shown.every((page) =>
      ['loaded', 'missing'].includes(this.pageStates[page])
    );
    if (!isSeen) return;
    const userId = this._authService.currentUser$.value?.id;
    if (userId === undefined) return;
    this._readProgressService.updateProgress({
      userId,
      mangaId: this.mangaId,
      lastReadChapter: this.chapterId,
      lastReadChapterId: this.chapter?.id,
      lastReadPage: this.lastPage,
    });
  }

  // Navigation

  onChapterSelect(event: Event) {
    const chapter = Number((event.target as HTMLSelectElement).value);
    this._router.navigate(['/manga', this.mangaId, chapter]);
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.repeat) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (event.key === 'f') this._onFullscreenKey(event);
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    // There the arrows do something else
    const isInControl = (event.target as Element).closest?.(
      'input, select, textarea, mat-drawer, [role="menu"], [role="dialog"], ' +
        'app-manga-comments'
    );
    if (isInControl) return;
    if (this.layout && this.layout !== 'strip') {
      this._turnTo(event.key === 'ArrowLeft');
      return;
    }
    const link =
      event.key === 'ArrowLeft' ? this.previousLink : this.nextLink;
    if (link) this._router.navigate(link);
  }

  // Full screen

  get isFullscreen(): boolean {
    return !!document.fullscreenElement;
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange() {
    // Only shows the other icon
  }

  toggleFullscreen() {
    if (!this.canBeFullscreen) return;
    // It can be refused, and then nothing changes
    if (this.isFullscreen) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  private _onFullscreenKey(event: KeyboardEvent) {
    const isTyping = (event.target as Element).closest?.(
      'select, textarea, [role="dialog"], ' +
        'input:not([type="radio"], [type="checkbox"], [type="range"])'
    );
    if (!isTyping) this.toggleFullscreen();
  }

  // Settings

  private _readSettings() {
    this.settings = this._readerSettings.get(this.mangaId);
    this.hasOwnSettings = this._readerSettings.hasOwn(this.mangaId);
    this._wakeLock.set(this.settings.isKeptAwake);
  }

  changeSettings(settings: ReaderSettings) {
    this._readerSettings.save(this.mangaId, settings);
    this._applySettings();
  }

  setOwnSettings(hasOwn: boolean) {
    this._readerSettings.setOwn(this.mangaId, hasOwn);
    this._applySettings();
  }

  private _applySettings() {
    const { isFirstAlone } = this.settings;
    this._readSettings();
    this._cdr.detectChanges();
    if (!this.pages || this._updateLayout()) return;
    if (this.layout === 'strip') {
      this._restorePosition();
      this._updatePosition();
    } else if (this.layout && isFirstAlone !== this.settings.isFirstAlone)
      this.goToPage(this.currentPage);
  }

  ngOnDestroy() {
    this._loadId++;
    clearTimeout(this._detectionTimeout);
    this._subs.unsubscribe();
    window.removeEventListener('scroll', this._onScroll);
    window.removeEventListener('resize', this._onResize);
    if (this._frame !== undefined) cancelAnimationFrame(this._frame);
    this._readProgressService.saveNow();
    this._wakeLock.set(false);
    if (this.isFullscreen) document.exitFullscreen().catch(() => {});
  }
}
