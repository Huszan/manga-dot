import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { AvatarType } from '../../../types/avatar.type';
import { getFaceUrl, isLightColor } from '../../../utils/avatar';

/**
 * The avatar a user built, or the first letter of the name. It is decoration:
 * show the name or a label next to it.
 */
@Component({
  selector: 'app-user-avatar',
  standalone: false,
  templateUrl: './user-avatar.component.html',
  styleUrls: ['./user-avatar.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[style.width.px]': 'size',
    '[style.height.px]': 'size',
    '[style.--avatar-color]': 'avatar?.color',
    '[class.light]': 'isLight',
    '[attr.data-pattern]': 'avatar?.pattern',
  },
})
export class UserAvatarComponent {
  @Input() name = '';
  /** Without a face, the letter is shown on the background. */
  @Input() avatar?: AvatarType | null;
  /** Width on the screen in CSS pixels. */
  @Input() size = 44;

  /** The address that did not load. */
  failedUrl = '';

  get isLight(): boolean {
    return !this.avatar || isLightColor(this.avatar.color);
  }

  get faceUrl(): string {
    return this.avatar?.face ? getFaceUrl(this.avatar.face, this.size) : '';
  }
}
