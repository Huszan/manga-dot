import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { MangaService } from 'src/app/services/data/manga.service';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';

/**
 * The top of the home page, with one manga at a time. It moves on to the next
 * one when the animation of the bar at the bottom ends, until the user clicks
 * anything in it. Its covers are not blurred, so it must not be given mature
 * manga.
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

  isRotating = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The bar stops while the user may be reading or about to click something
  isHovered = false;
  isFocused = false;

  constructor(private _mangaService: MangaService) {}

  get selected(): MangaType | undefined {
    return (
      this.mangaList?.find((manga) => manga.id === this.selectedId) ??
      this.mangaList?.[0]
    );
  }

  getProgress(manga: MangaType): ReadProgressType | undefined {
    return this.progressList?.find((el) => el.mangaId === manga.id);
  }

  trackById(_: number, manga: MangaType) {
    return manga.id;
  }

  onOpen(manga: MangaType) {
    this._mangaService.selectedManga$.next(manga);
  }

  onHover(event: PointerEvent, isHovered: boolean) {
    // A touch is not followed by leaving the element in every browser
    if (event.pointerType === 'mouse') this.isHovered = isHovered;
  }

  showNext() {
    const list = this.mangaList!;
    const next = (list.indexOf(this.selected!) + 1) % list.length;
    this.selectedId = list[next].id;
  }
}
