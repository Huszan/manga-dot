import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
} from '@angular/core';
import { WakeLockService } from 'src/app/services/wake-lock.service';
import {
  BACKGROUNDS,
  DIRECTIONS,
  MIN_BRIGHTNESS,
  PAGE_FITS,
  PAGE_GAPS,
  READING_MODES,
  ReaderLayout,
  ReaderSettings,
  STRIP_WIDTH,
} from 'src/app/types/reader-settings.type';

const LABELS = {
  auto: 'Automatic',
  strip: 'Long strip',
  single: 'Single page',
  double: 'Double page',
  rtl: 'Right to left',
  ltr: 'Left to right',
  height: 'Height',
  width: 'Width',
  original: 'Original',
  none: 'None',
  small: 'Small',
  large: 'Large',
  site: 'Site',
  white: 'White',
  grey: 'Grey',
  dark: 'Dark',
  black: 'Black',
};

/** Most backgrounds show their colour instead. */
const ICONS: { [value in keyof typeof LABELS]?: string } = {
  auto: 'auto_awesome',
  strip: 'view_day',
  single: 'insert_drive_file',
  double: 'menu_book',
  rtl: 'arrow_back',
  ltr: 'arrow_forward',
  height: 'height',
  // Turned in the styles, because there is no such icon
  width: 'height',
  original: 'crop_free',
  none: 'density_small',
  small: 'density_medium',
  large: 'density_large',
  site: 'contrast',
};

const toOptions = (values: readonly (keyof typeof LABELS)[]) =>
  values.map((value) => ({
    value,
    label: LABELS[value],
    icon: ICONS[value],
  }));

/** The button in the header of the reader, with the panel it opens. */
@Component({
  selector: 'app-reader-settings',
  standalone: false,
  templateUrl: './reader-settings.component.html',
  styleUrls: ['./reader-settings.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReaderSettingsComponent {
  @Input() settings!: ReaderSettings;
  /** What is shown now, which depends on the pages and the screen too. */
  @Input() layout: ReaderLayout | null = null;
  @Input() hasOwn = false;
  @Input() isFullscreen = false;
  @Output() changed = new EventEmitter<ReaderSettings>();
  @Output() hasOwnChange = new EventEmitter<boolean>();
  @Output() fullscreenToggle = new EventEmitter<void>();

  readonly modes = toOptions(READING_MODES);
  readonly directions = toOptions(DIRECTIONS);
  readonly fits = toOptions(PAGE_FITS);
  readonly gaps = toOptions(PAGE_GAPS);
  readonly backgrounds = toOptions(BACKGROUNDS);
  readonly stripWidth = STRIP_WIDTH;
  readonly minBrightness = MIN_BRIGHTNESS;
  readonly canKeepAwake = this._wakeLock.isSupported;
  readonly canBeFullscreen = document.fullscreenEnabled;

  isOpen = false;
  isScreenShown = false;

  constructor(
    private _element: ElementRef<HTMLElement>,
    private _wakeLock: WakeLockService
  ) {}

  get hint(): string | null {
    const { mode } = this.settings;
    if (mode === 'auto' && this.layout)
      return `Shown as: ${LABELS[this.layout].toLowerCase()}`;
    if (mode === 'double' && this.layout === 'single')
      return 'Shown as single pages, because the screen is too narrow';
    return null;
  }

  change(key: keyof ReaderSettings, value: string | number | boolean) {
    this.changed.emit({ ...this.settings, [key]: value });
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.isOpen = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!event.composedPath().includes(this._element.nativeElement))
      this.isOpen = false;
  }
}
