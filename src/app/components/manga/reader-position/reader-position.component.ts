import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';

/** Shows how far the chapter was read, and opens other pages of it. */
@Component({
  selector: 'app-reader-position',
  standalone: false,
  templateUrl: './reader-position.component.html',
  styleUrls: ['./reader-position.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReaderPositionComponent {
  /** Counted from 0. */
  @Input() page = 0;
  /** The last one, when several are shown. */
  @Input() lastPage = 0;
  @Input() count = 0;
  @Input() direction: 'ltr' | 'rtl' = 'ltr';
  @Output() pageChange = new EventEmitter<number>();

  /** Chosen on the slider while it is being moved, counted from 1. */
  private _chosen: number | null = null;

  get shown(): string {
    if (this._chosen !== null) return String(this._chosen);
    return this.lastPage > this.page
      ? `${this.page + 1}–${this.lastPage + 1}`
      : String(this.page + 1);
  }

  get progress(): number {
    return ((this._chosen ?? this.lastPage + 1) / this.count) * 100;
  }

  onInput(event: Event) {
    this._chosen = Number((event.target as HTMLInputElement).value);
  }

  onChange(event: Event) {
    this._chosen = null;
    this.pageChange.emit(Number((event.target as HTMLInputElement).value) - 1);
  }
}
