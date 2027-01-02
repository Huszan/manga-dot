import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Input,
  OnChanges,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MangaService } from 'src/app/services/data/manga.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { ChapterType } from 'src/app/types/chapter.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { useConfirmDialog } from 'src/app/utils/base';

interface ChapterRow {
  chapter: ChapterType;
  /** Its position in reading order, which is also its address. */
  index: number;
}

const CHAPTERS_BEFORE_CURRENT = 4;

/** The chapters of one manga, whose order admins can change. */
@Component({
  selector: 'app-manga-chapter-list',
  standalone: false,
  templateUrl: './manga-chapter-list.component.html',
  styleUrls: ['./manga-chapter-list.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaChapterListComponent implements OnChanges {
  @Input() mangaId!: number;
  /** Placeholders are shown until it is set. */
  @Input() chapters?: ChapterType[];
  @Input() progress: ReadProgressType | null = null;
  /** Why the chapters could not be loaded. */
  @Input() error: string | null = null;

  chapterSearch = '';
  isNewestFirst = false;
  areAllChaptersShown = false;
  /** The chapters in the list, and how many more there are around them. */
  chapterRows: ChapterRow[] = [];
  hiddenBefore = 0;
  hiddenAfter = 0;
  /** The chapters while an admin changes their order, else null. */
  arrangedChapters: ChapterType[] | null = null;
  isSavingOrder = false;

  private readonly _chaptersShown = matchMedia('(max-width: 800px)').matches
    ? 12
    : 30;

  constructor(
    private _element: ElementRef<HTMLElement>,
    private _mangaService: MangaService,
    private _mangaHttp: MangaHttpService,
    private _progressService: ReadProgressService,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar,
    private _cdr: ChangeDetectorRef
  ) {}

  ngOnChanges() {
    this._updateRows();
  }

  get isArranging(): boolean {
    return this.isSavingOrder || !!this.arrangedChapters;
  }

  /** Only the last position is saved, so all chapters before it count. */
  isRead(index: number): boolean {
    return !!this.progress && index < this.progress.lastReadChapter;
  }

  isCurrent(index: number): boolean {
    return this.progress?.lastReadChapter === index;
  }

  onChapterSearch(event: Event) {
    this.chapterSearch = (event.target as HTMLInputElement).value;
    this._updateRows();
  }

  setNewestFirst(isNewestFirst: boolean) {
    this.isNewestFirst = isNewestFirst;
    this._updateRows();
  }

  showAllChapters() {
    this.areAllChaptersShown = true;
    this._updateRows();
  }

  private _updateRows() {
    const search = this.chapterSearch.trim().toLowerCase();
    let rows = (this.chapters ?? []).map((chapter, index) => ({
      chapter,
      index,
    }));
    if (this.isNewestFirst) rows.reverse();
    if (search)
      rows = rows.filter(({ chapter }) =>
        chapter.name.toLowerCase().includes(search)
      );

    let start = 0;
    let end = rows.length;
    if (!search && !this.areAllChaptersShown && end > this._chaptersShown) {
      // The chapter to continue has to be among them
      const current = rows.findIndex(({ index }) => this.isCurrent(index));
      if (current >= this._chaptersShown)
        start = Math.min(
          current - CHAPTERS_BEFORE_CURRENT,
          end - this._chaptersShown
        );
      end = start + this._chaptersShown;
    }
    this.hiddenBefore = start;
    this.hiddenAfter = rows.length - end;
    this.chapterRows = rows.slice(start, end);
  }

  trackChapter = (_: number, chapter: ChapterType) => chapter.id;
  trackRow = (_: number, { chapter }: ChapterRow) => chapter.id;

  onOrderEdit() {
    this.arrangedChapters = [...this.chapters!];
    this._cdr.markForCheck();
    // The button is in a menu at the top of the page, which first takes the
    // focus back
    setTimeout(() => this._element.nativeElement.scrollIntoView());
  }

  onChapterDrop(event: CdkDragDrop<ChapterType[]>) {
    moveItemInArray(
      this.arrangedChapters!,
      event.previousIndex,
      event.currentIndex
    );
  }

  onOrderSave() {
    this._setOrder(this.arrangedChapters!.map((el) => el.id!));
  }

  onOrderReset() {
    useConfirmDialog(
      this._dialog,
      {
        title: 'Reset the order of the chapters?',
        desc: 'The order that was set by hand will be lost.',
      },
      () => this._setOrder(null)
    );
  }

  private _setOrder(chapterIds: number[] | null) {
    const id = this.mangaId;
    this.isSavingOrder = true;
    this._mangaHttp.setChapterOrder(id, chapterIds).subscribe((res) => {
      this.isSavingOrder = false;
      if (res?.status === 'success') {
        this.arrangedChapters = null;
        this._mangaService.reloadChapters(id);
        // Progress is a position in the list, which has changed
        this._progressService.getProgress();
      }
      this._cdr.markForCheck();
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
    });
  }
}
