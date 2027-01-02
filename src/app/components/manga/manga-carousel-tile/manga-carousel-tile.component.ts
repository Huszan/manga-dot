import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  ViewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MangaService } from 'src/app/services/data/manga.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { useConfirmDialog } from 'src/app/utils/base';

/** A cover that grows and shows more about the manga when pointed at. */
@Component({
  selector: 'app-manga-carousel-tile',
  standalone: false,
  templateUrl: './manga-carousel-tile.component.html',
  styleUrls: ['./manga-carousel-tile.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaCarouselTileComponent {
  /** A placeholder is shown until it is set. */
  @Input() manga?: MangaType;
  @Input() progress?: ReadProgressType;
  @Input() rank?: number;
  /** Shown below the name instead of the chapters. */
  @Input() info?: string;

  @ViewChild('card') cardRef!: ElementRef<HTMLElement>;

  /** The side that stays in place when the cover grows. */
  origin = 'center';

  constructor(
    private _element: ElementRef<HTMLElement>,
    private _mangaService: MangaService,
    private _readProgressService: ReadProgressService,
    private _dialog: MatDialog
  ) {}

  get caption(): string {
    const count = this.manga?.chapterCount;
    if (!count) return '';
    // A position from 0, which is not always the number of the chapter
    if (this.progress)
      return `${this.progress.lastReadChapter + 1} of ${count} chapters`;
    return count === 1 ? '1 chapter' : `${count} chapters`;
  }

  get progressPercent(): number {
    if (!this.progress || !this.manga?.chapterCount) return 0;
    const read = this.progress.lastReadChapter + 1;
    return Math.min(100, (read / this.manga.chapterCount) * 100);
  }

  /** Keeps the enlarged cover inside the row or grid that holds the tile. */
  updateOrigin() {
    const card = this.cardRef.nativeElement;
    const row =
      this._element.nativeElement.parentElement!.getBoundingClientRect();
    const { left } = card.getBoundingClientRect();
    const growth = card.offsetWidth * 0.15;
    if (left - growth < row.left) this.origin = 'left center';
    else if (left + card.offsetWidth + growth > row.right)
      this.origin = 'right center';
    else this.origin = 'center';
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
}
