import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnInit,
} from '@angular/core';
import { BehaviorSubject, map } from 'rxjs';
import { AuthService } from 'src/app/services/data/auth.service';
import { canReadMature } from 'src/app/utils/age';
import { isImageCashed, loadImage } from 'src/app/utils/base';
import { getSmallCoverUrl } from 'src/app/utils/cover';

@Component({
  selector: 'app-image-container',
  standalone: false,
  templateUrl: './image-container.component.html',
  styleUrls: ['./image-container.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageContainerComponent implements OnInit {
  /** From our backend. */
  @Input() primaryUrl?: string;
  @Input() fallbackUrl!: string;
  /** Blurs the image, unless the user is an adult or an admin. */
  @Input() isMature?: boolean;

  /** About how wide it is shown, in CSS pixels. Without it, the full image is
   * loaded, which is only for large ones. */
  @Input() width?: number;

  imageUrl = new BehaviorSubject<string | undefined>(undefined);
  isCached = false;

  canReadMature$ = this._auth.currentUser$.pipe(map(canReadMature));

  constructor(private cdr: ChangeDetectorRef, private _auth: AuthService) {}

  ngOnInit() {
    if (this.primaryUrl) {
      this.loadPrimary();
    } else {
      this.loadFallback();
    }
  }

  get imageClass() {
    return this.isCached ? '' : 'fade-in'; // Apply animation only if not cached
  }

  loadPrimary() {
    const primaryUrl = this.width
      ? getSmallCoverUrl(this.primaryUrl!, this.width)
      : this.primaryUrl!;
    if (isImageCashed(primaryUrl)) {
      this.imageUrl.next(primaryUrl);
      this.isCached = true;
      this.cdr.detectChanges();
      return;
    }
    loadImage(primaryUrl).then((url) => {
      if (url) {
        this.imageUrl.next(url);
        this.cdr.detectChanges();
      } else {
        this.loadFallback();
      }
    });
  }

  loadFallback() {
    if (isImageCashed(this.fallbackUrl)) {
      this.imageUrl.next(this.fallbackUrl);
      this.isCached = true;
      this.cdr.detectChanges();
      return;
    }
    loadImage(this.fallbackUrl).then((url) => {
      this.imageUrl.next(url ? url : '');
      this.cdr.detectChanges();
    });
  }
}
