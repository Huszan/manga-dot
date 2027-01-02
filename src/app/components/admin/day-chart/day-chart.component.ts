import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
} from '@angular/core';

export interface DayValue {
  /** YYYY-MM-DD in UTC. */
  day: string;
  value: number;
}

/** One bar for each day. The last day is today. */
@Component({
  selector: 'app-day-chart',
  standalone: false,
  templateUrl: './day-chart.component.html',
  styleUrls: ['./day-chart.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DayChartComponent implements OnChanges {
  // Not "title", which the browser would show as a tooltip
  @Input() heading!: string;
  /** What is counted, such as "chapters". */
  @Input() unit!: string;
  @Input() days: DayValue[] = [];

  /** Top of the scale, an even number so that the middle is whole. */
  max = 2;
  activeIndex: number | null = null;

  get active() {
    return this.activeIndex === null ? null : this.days[this.activeIndex];
  }

  /** Middle of the active bar, in percent of the width. */
  get activePosition() {
    return ((this.activeIndex! + 0.5) / this.days.length) * 100;
  }

  ngOnChanges() {
    this.max = this._roundUp(Math.max(0, ...this.days.map((el) => el.value)));
    this.activeIndex = null;
  }

  onPointer(event: PointerEvent) {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const index = Math.floor(
      ((event.clientX - box.left) / box.width) * this.days.length
    );
    this.activeIndex = Math.min(Math.max(index, 0), this.days.length - 1);
  }

  onKey(event: Event, step: number) {
    event.preventDefault();
    const index = (this.activeIndex ?? this.days.length - 1) + step;
    this.activeIndex = Math.min(Math.max(index, 0), this.days.length - 1);
  }

  onFocus() {
    this.activeIndex ??= this.days.length - 1;
  }

  trackByDay(_index: number, el: DayValue) {
    return el.day;
  }

  private _roundUp(value: number) {
    if (value <= 2) return 2;
    const size = 10 ** Math.floor(Math.log10(value));
    const step = [1, 2, 4, 6, 8, 10].find((el) => el * size >= value)!;
    return Math.max(step * size, 2);
  }
}
