import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  NgZone,
  ViewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MangaService } from 'src/app/services/data/manga.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { useConfirmDialog } from 'src/app/utils/base';

/**
 * A manga as a printed book. It tilts towards the mouse, and the band around it
 * shows more about the manga.
 */
@Component({
  selector: 'app-manga-carousel-tile',
  standalone: false,
  templateUrl: './manga-carousel-tile.component.html',
  styleUrls: ['./manga-carousel-tile.component.scss'],
  // The caption often has no room for the whole name
  host: { '[attr.title]': 'manga?.name' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaCarouselTileComponent implements AfterViewInit {
  /** A placeholder is shown until it is set. */
  @Input() manga?: MangaType;
  @Input() progress?: ReadProgressType;
  @Input() rank?: number;
  /** Shown below the name instead of the chapters. */
  @Input() info?: string;

  @ViewChild('card') cardRef!: ElementRef<HTMLElement>;

  constructor(
    private _zone: NgZone,
    private _mangaService: MangaService,
    private _readProgressService: ReadProgressService,
    private _dialog: MatDialog
  ) {}

  ngAfterViewInit(): void {
    const card = this.cardRef.nativeElement;
    // Only changes styles, so Angular does not have to check the page each time
    this._zone.runOutsideAngular(() => {
      card.addEventListener('pointermove', (event) => this._tilt(event));
      card.addEventListener('pointerleave', () => {
        card.style.removeProperty('--x');
        card.style.removeProperty('--y');
      });
    });
  }

  get caption(): string {
    const count = this.manga?.chapterCount;
    if (!count) return '';
    // A position from 0, which is not always the number of the chapter
    if (this.progress)
      return `${this.progress.lastReadChapter + 1} of ${count} chapters`;
    return count === 1 ? '1 chapter' : `${count} chapters`;
  }

  /** The thickness of the book, in percent of its width. It has more pages with
   * more chapters. */
  get depth(): number {
    const count = this.manga?.chapterCount ?? 0;
    return Math.round(Math.min(22, 11 + Math.sqrt(count) * 0.7));
  }

  onOpen(event: MouseEvent) {
    // These open another tab, and this page stays as it is
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    this._mangaService.selectedManga$.next(this.manga!);
  }

  onRemoveProgress() {
    const id = this.progress?.id;
    if (!id) return;
    useConfirmDialog(
      this._dialog,
      {
        title: 'Are you sure you want to remove your reading progress?',
        desc: `This action can't be reversed`,
      },
      () => this._readProgressService.removeProgress(id)
    );
  }

  /** Sets where the mouse is, from -1 to 1 with 0 in the centre of the card. */
  private _tilt(event: PointerEvent) {
    if (
      event.pointerType !== 'mouse' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const card = this.cardRef.nativeElement;
    const { left, top, width, height } = card.getBoundingClientRect();
    const x = ((event.clientX - left) / width) * 2 - 1;
    const y = ((event.clientY - top) / height) * 2 - 1;
    card.style.setProperty('--x', x.toFixed(3));
    card.style.setProperty('--y', y.toFixed(3));
  }
}
