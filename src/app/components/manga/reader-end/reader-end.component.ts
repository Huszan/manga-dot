import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
  SimpleChanges,
} from '@angular/core';
import { ChapterType } from 'src/app/types/chapter.type';
import { MangaType } from 'src/app/types/manga.type';

/** Comes after the last page of a chapter. */
@Component({
  selector: 'app-reader-end',
  standalone: false,
  templateUrl: './reader-end.component.html',
  styleUrls: ['./reader-end.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReaderEndComponent implements OnChanges {
  /** With its chapters. */
  @Input() manga!: MangaType;
  /** Its position in the list of chapters. */
  @Input() chapterId!: number;

  /** They are requested only then. */
  areCommentsOpen = false;

  ngOnChanges(changes: SimpleChanges) {
    if (changes['chapterId']) this.areCommentsOpen = false;
  }

  get chapter(): ChapterType | undefined {
    return this.manga.chapters?.[this.chapterId];
  }

  get next(): ChapterType | undefined {
    return this.manga.chapters?.[this.chapterId + 1];
  }

  get credit(): string | undefined {
    return this.chapter?.credit;
  }

  /** Kept with the chapter, for when it is opened again. */
  onCommentCount(count: number) {
    if (this.chapter) this.chapter.commentCount = count;
  }
}
