import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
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
export class ReaderEndComponent {
  /** With its chapters. */
  @Input() manga!: MangaType;
  @Input() chapterId!: number;

  get next(): ChapterType | undefined {
    return this.manga.chapters?.[this.chapterId + 1];
  }

  get credit(): string | undefined {
    return this.manga.chapters?.[this.chapterId]?.credit;
  }
}
