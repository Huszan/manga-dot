import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
} from '@angular/core';
import { fakeArray } from 'src/app/utils/base';

/** The longest animation in the styles, with its delay. */
const ANIMATION_TIME = 1700;
const HEART_COUNT = 12;

/** Celebrates a new favorite with a heartbeat like in a manga. */
@Component({
  selector: 'app-favorite-button',
  standalone: false,
  templateUrl: './favorite-button.component.html',
  styleUrls: ['./favorite-button.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FavoriteButtonComponent implements OnChanges, OnDestroy {
  @Input() isFavorite = false;
  @Output() toggled = new EventEmitter<void>();

  isAnimated = false;
  hearts = fakeArray(HEART_COUNT).map((i) => {
    // From -1 to 1, mixed up so that they do not rise in a row
    const side = (((i * 5) % HEART_COUNT) / (HEART_COUNT - 1)) * 2 - 1;
    return {
      left: `${side * 50}px`,
      // Outwards, so that they spread
      drift: `${side * 60}px`,
      height: `${-85 - (i % 4) * 25}px`,
      turn: `${side * 30}deg`,
      size: `${22 + (i % 5) * 4}px`,
      delay: `${0.1 + (i % 3) * 0.14}s`,
    };
  });

  private _wasClicked = false;
  private _timeout?: ReturnType<typeof setTimeout>;

  constructor(private _cdr: ChangeDetectorRef) {}

  ngOnChanges(changes: SimpleChanges) {
    if (!changes['isFavorite']) return;
    clearTimeout(this._timeout);
    // It also changes when the favorites are loaded
    this.isAnimated = this.isFavorite && this._wasClicked;
    this._wasClicked = false;
    if (!this.isAnimated) return;
    this._timeout = setTimeout(() => {
      this.isAnimated = false;
      this._cdr.markForCheck();
    }, ANIMATION_TIME);
  }

  onClick() {
    this._wasClicked = true;
    this.toggled.emit();
  }

  ngOnDestroy() {
    clearTimeout(this._timeout);
  }
}
