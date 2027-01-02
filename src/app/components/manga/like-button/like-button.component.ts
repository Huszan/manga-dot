import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  HostBinding,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
} from '@angular/core';
import { fakeArray } from 'src/app/utils/base';

/** The longest animation in the styles. */
const ANIMATION_TIME = 1100;
const DOT_COUNT = 16;

/** Celebrates a new like like a hit in a manga. */
@Component({
  selector: 'app-like-button',
  standalone: false,
  templateUrl: './like-button.component.html',
  styleUrls: ['./like-button.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LikeButtonComponent implements OnChanges, OnDestroy {
  @Input() count = 0;
  @Input() isLiked = false;
  /** What a click does, for screen readers. */
  @Input() label = 'Like';
  /** For comments: without a frame, and with a smaller animation. */
  @Input() @HostBinding('class.compact') isCompact = false;
  @Output() toggled = new EventEmitter<void>();

  isAnimated = false;
  dots = fakeArray(DOT_COUNT).map((i) => ({
    angle: `${(i * 360) / DOT_COUNT}deg`,
    // Uneven, so that they do not form a circle
    distance: `${70 + ((i * 37) % 50)}px`,
    size: `${6 + ((i * 5) % 9)}px`,
  }));

  private _wasClicked = false;
  private _timeout?: ReturnType<typeof setTimeout>;

  constructor(private _cdr: ChangeDetectorRef) {}

  ngOnChanges(changes: SimpleChanges) {
    if (!changes['isLiked']) return;
    clearTimeout(this._timeout);
    // It also changes when the user logs in
    this.isAnimated = this.isLiked && this._wasClicked;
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
