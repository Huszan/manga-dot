import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { MangaType } from 'src/app/types/manga.type';

/** The look of a button or link for a genre. */
@Component({
  selector: 'button[app-genre-tile], a[app-genre-tile]',
  standalone: false,
  templateUrl: './genre-tile.component.html',
  styleUrls: ['./genre-tile.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--genre-color]': 'color',
    '[class.selected]': 'isSelected',
  },
})
export class GenreTileComponent {
  @Input() name!: string;
  @Input() color!: string;
  @Input() cover?: MangaType;
  @Input() isSelected = false;
}
