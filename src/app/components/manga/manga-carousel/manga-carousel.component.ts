import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { fakeArray } from 'src/app/utils/base';

export interface MangaCarouselItem {
  manga: MangaType;
  progress?: ReadProgressType;
}

/**
 * A row of covers that moves one page at a time. After the last page it starts
 * again from the first one.
 */
@Component({
  selector: 'app-manga-carousel',
  standalone: false,
  templateUrl: './manga-carousel.component.html',
  styleUrls: ['./manga-carousel.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaCarouselComponent
  implements OnChanges, AfterViewInit, OnDestroy
{
  // Not "title", which the browser would show as a tooltip
  @Input() heading!: string;
  @Input() headingNav?: { link: string; queryParams: any };
  /** Placeholders are shown until it is set. */
  @Input() items?: MangaCarouselItem[];
  /** Shows the position of each manga next to its cover. */
  @Input() isRanked = false;

  @ViewChild('scroller') scrollerRef!: ElementRef<HTMLElement>;

  pageCount = 1;
  currentPage = 0;
  /** The way back is offered only after the row was moved. */
  hasMoved = false;

  fakeArray = fakeArray;

  private _resizeObserver?: ResizeObserver;
  private _updateTimeout?: ReturnType<typeof setTimeout>;
  private _scrollEndTimeout?: ReturnType<typeof setTimeout>;
  /** Where a running animation ends, so that fast clicks are not lost. */
  private _targetPage?: number;

  constructor(private _cdr: ChangeDetectorRef) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['items']) this._updateAfterRender();
  }

  ngAfterViewInit(): void {
    this._resizeObserver = new ResizeObserver(() => this._updateAfterRender());
    this._resizeObserver.observe(this.scrollerRef.nativeElement);
  }

  ngOnDestroy(): void {
    this._resizeObserver?.disconnect();
    clearTimeout(this._updateTimeout);
    clearTimeout(this._scrollEndTimeout);
  }

  trackByManga(_: number, item: MangaCarouselItem) {
    return item.manga.id;
  }

  onScroll() {
    this._updatePages();
    clearTimeout(this._scrollEndTimeout);
    this._scrollEndTimeout = setTimeout(
      () => (this._targetPage = undefined),
      150
    );
  }

  goNext() {
    const page = this._targetPage ?? this.currentPage;
    this._goTo(page + 1 < this.pageCount ? page + 1 : 0);
  }

  goPrevious() {
    const page = this._targetPage ?? this.currentPage;
    this._goTo(page > 0 ? page - 1 : this.pageCount - 1);
  }

  private _goTo(page: number) {
    this._targetPage = page;
    this.hasMoved = true;
    const isMotionReduced = matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    this.scrollerRef.nativeElement.scrollTo({
      left: page * this._getPageWidth(),
      behavior: isMotionReduced ? 'auto' : 'smooth',
    });
  }

  private _updateAfterRender() {
    clearTimeout(this._updateTimeout);
    this._updateTimeout = setTimeout(() => {
      this._updatePages();
      this._cdr.detectChanges();
    });
  }

  private _updatePages() {
    const scroller = this.scrollerRef.nativeElement;
    const pageWidth = this._getPageWidth();
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (!pageWidth || maxScroll < 2) {
      this.pageCount = 1;
      this.currentPage = 0;
      return;
    }
    // The last page can be narrower. A few pixels are only rounding.
    this.pageCount = Math.ceil((maxScroll - 2) / pageWidth) + 1;
    this.currentPage =
      scroller.scrollLeft >= maxScroll - 2
        ? this.pageCount - 1
        : Math.min(
            Math.round(scroller.scrollLeft / pageWidth),
            this.pageCount - 1
          );
    if (scroller.scrollLeft > 2) this.hasMoved = true;
  }

  /** The width of the tiles that fit completely. Their size is set in CSS. */
  private _getPageWidth(): number {
    const scroller = this.scrollerRef.nativeElement;
    const [first, second] = Array.from(
      scroller.children
    ) as (HTMLElement | undefined)[];
    if (!first || !second) return 0;
    const step =
      second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    const style = getComputedStyle(scroller);
    const width =
      scroller.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight);
    const gap = step - first.getBoundingClientRect().width;
    return Math.max(1, Math.floor((width + gap) / step + 0.05)) * step;
  }
}
