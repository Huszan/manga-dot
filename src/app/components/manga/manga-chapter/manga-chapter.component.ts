import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MangaService } from '../../../services/data/manga.service';
import { MangaType } from '../../../types/manga.type';
import { DomSanitizer } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { AuthService } from 'src/app/services/data/auth.service';
import { PageType } from 'src/app/types/page.type';
import { AgeRestriction } from 'src/app/types/server-response.type';

@Component({
    selector: 'app-manga-chapter',
    templateUrl: './manga-chapter.component.html',
    styleUrls: ['./manga-chapter.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false
})
export class MangaChapterComponent implements OnInit, OnDestroy {
  @ViewChild('pagesWrapperRef') pagesWrapper: ElementRef | undefined =
    undefined;
  manga: MangaType | null = null;
  pages: PageType[] | null = null;
  chapterId: number = 0;
  mangaId: number = 0;
  currentPage: number = 1;
  isChapterAccesible: boolean = true;
  loadError: string | null = null;
  restriction: AgeRestriction | null = null;
  lastReadPage: number | undefined;

  loadedImages: boolean[] = [];
  isImagesLoaded: boolean = false;
  isInitialized: boolean = false;

  mangaSub!: Subscription;
  paramsSub!: Subscription;
  queryParamsSub!: Subscription;
  loadErrorSub!: Subscription;
  private _ageSubs = new Subscription();

  constructor(
    private _cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private _router: Router,
    private _mangaService: MangaService,
    private _sanitizer: DomSanitizer,
    private _readProgressService: ReadProgressService,
    private _authService: AuthService
  ) {}

  ngOnInit() {
    this._cdr.detectChanges();
    this._initSubToParams();
    this._initSubToQueryParams();
    this._initMangaSub();
    this._initLoadErrorSub();
    this._initAgeSubs();
  }

  pageWrapperClass(i: number): string {
    return `page-wrapper${
      this.lastReadPage && this.lastReadPage === i ? ' scroll-target' : ''
    }`;
  }

  private _initSubToParams() {
    this.paramsSub = this._subToParams();
  }

  private _initSubToQueryParams() {
    this.queryParamsSub = this._subToQueryParams();
  }

  private _subToParams() {
    return this.route.params.subscribe((params) => {
      this.mangaId = Number(params['id']);
      this.chapterId = Number(params['chapter']);
      this._reset();
      this._mangaService.requestPages(this.mangaId, this.chapterId);
    });
  }

  private _subToQueryParams() {
    return this.route.queryParams.subscribe((params) => {
      this.lastReadPage = Number(params['lastReadPage']);
    });
  }

  private _initMangaSub() {
    this.mangaSub = this._mangaService.selectedManga$.subscribe((manga) => {
      if (this.mangaId === manga?.id) {
        this.manga = manga;
        this._getIsInitialized();
        if (!this.isInitialized) return;
        this.pages = this.manga.chapters![this.chapterId].pages;
        this._startPageObserver();
      }
    });
  }

  private _initLoadErrorSub() {
    this.loadErrorSub = this._mangaService.loadError$.subscribe((error) => {
      this.loadError = error;
      this._cdr.detectChanges();
    });
  }

  private _initAgeSubs() {
    this._ageSubs.add(
      this._mangaService.restriction$.subscribe((restriction) => {
        this.restriction = restriction;
        this._cdr.detectChanges();
      })
    );
    this._ageSubs.add(
      this._mangaService.accessChange$.subscribe(() => {
        this.isInitialized = false;
        this.manga = null;
        this.pages = null;
        this._cdr.detectChanges();
        this._mangaService.requestPages(this.mangaId, this.chapterId);
      })
    );
  }

  private _startPageObserver() {
    if (this.pages === null) return;
    this.loadedImages = new Array(this.pages.length).fill(false);
    this._cdr.detectChanges();
    this.initializeIntersectionObserver();
    // There is nothing to load for these
    this.pages?.forEach((page, i) => {
      if (page.isMissing) this.onImageLoad(i);
    });
  }

  private _reset() {
    if (this.manga && this.manga.id !== this.mangaId) {
      this.isInitialized = false;
      this.manga = null;
    }
    this.pages = null;
  }

  private _getIsInitialized() {
    this.isInitialized = !!(
      this.manga &&
      this.manga.chapters &&
      this.manga.chapters[this.chapterId]?.pages
    );
  }

  navigateToChapter(chapter: number) {
    this.chapterId = chapter;
    if (!this.isChapterValid) return;
    this._router.navigate(['/manga', this.mangaId, this.chapterId]);
  }

  onChapterSelect(event: any) {
    const chapter = event.value;
    this.navigateToChapter(chapter);
  }

  get isFirstChapter() {
    if (!this.manga) return false;
    return this.chapterId === 0;
  }

  get isLastChapter() {
    if (!this.manga) return false;
    return this.chapterId === this.manga.chapterCount - 1;
  }

  get isChapterValid() {
    if (!this.manga) return true;
    return this.chapterId >= 0 && this.chapterId <= this.manga.chapterCount - 1;
  }

  sanitizeUrl(url: string) {
    return this._sanitizer.bypassSecurityTrustUrl(url);
  }

  onPageInView(index: number) {
    this.currentPage = index + 1;
    if (!this.lastReadPage || this.lastReadPage < index) {
      const userId = this._authService.currentUser$.value?.id;
      if (userId === undefined) return;
      const progress: ReadProgressType = {
        userId,
        mangaId: this.mangaId,
        lastReadChapter: this.chapterId,
        lastReadChapterId: this.manga?.chapters?.[this.chapterId]?.id,
        lastReadPage: index,
      };
      this._readProgressService.updateProgress(progress);
    }
  }

  initializeIntersectionObserver() {
    if (!this.pagesWrapper)
      setTimeout(() => this.initializeIntersectionObserver, 100);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const imgElement = entry.target as HTMLImageElement;
          const index = Number(imgElement.getAttribute('data-index'));

          if (
            entry.isIntersecting ||
            (this.lastReadPage !== undefined && index <= this.lastReadPage)
          ) {
            if (!this.loadedImages[index] && this.pages) {
              imgElement.src = this.pages[index].url;
              imgElement.onload = () => this.onImageLoad(index);
              imgElement.onerror = () => this.onImageLoad(index);
              observer.unobserve(imgElement); // Stop observing this image after loading
            }
          }
        });
      },
      { rootMargin: '100%', threshold: 0 }
    );

    this.pagesWrapper!.nativeElement.querySelectorAll('.manga-image').forEach(
      (img: Element) => observer.observe(img)
    );
  }

  onImageLoad(i: number) {
    this.loadedImages[i] = true;
    if (this.loadedImages.every((el) => el)) {
      this.isImagesLoaded = true;
    }
    if (
      this.lastReadPage !== undefined &&
      i <= this.lastReadPage &&
      this.loadedImages.slice(0, this.lastReadPage).every((el) => el)
    ) {
      this.goToLastReadPage();
    }
    this._cdr.detectChanges();
  }

  goToLastReadPage() {
    const target = this.getScrollTarget();
    if (!target) return;
    target.scrollIntoView({
      block: 'start',
    });
  }

  getScrollTarget(): HTMLElement | undefined {
    if (!this.pagesWrapper || !this.lastReadPage) return;
    return this.pagesWrapper.nativeElement.children[this.lastReadPage];
  }

  ngOnDestroy(): void {
    this.mangaSub.unsubscribe();
    this.paramsSub.unsubscribe();
    this.queryParamsSub.unsubscribe();
    this.loadErrorSub.unsubscribe();
    this._ageSubs.unsubscribe();
  }
}
