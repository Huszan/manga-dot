import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { MangaService } from 'src/app/services/data/manga.service';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';

/**
 * The top of the home page, with one manga at a time. Its covers are not
 * blurred, so it must not be given mature manga.
 */
@Component({
  selector: 'app-home-spotlight',
  standalone: false,
  templateUrl: './home-spotlight.component.html',
  styleUrls: ['./home-spotlight.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeSpotlightComponent {
  /** A placeholder is shown until it is set. */
  @Input() mangaList?: MangaType[];
  @Input() progressList: ReadProgressType[] | null = null;

  selectedId?: number;

  constructor(private _mangaService: MangaService) {}

  get selected(): MangaType | undefined {
    return (
      this.mangaList?.find((manga) => manga.id === this.selectedId) ??
      this.mangaList?.[0]
    );
  }

  get progress(): ReadProgressType | undefined {
    return this.progressList?.find((el) => el.mangaId === this.selected?.id);
  }

  trackById(_: number, manga: MangaType) {
    return manga.id;
  }

  onOpen() {
    this._mangaService.selectedManga$.next(this.selected!);
  }
}
