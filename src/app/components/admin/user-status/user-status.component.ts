import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { UserListItemType } from 'src/app/types/user-admin.type';

/** Whether a user can log in and, if asked for, their role. */
@Component({
  selector: 'app-user-status',
  standalone: false,
  templateUrl: './user-status.component.html',
  styleUrls: ['./user-status.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserStatusComponent {
  @Input() user!: UserListItemType;
  @Input() isRoleShown = false;

  readonly roles: { [accountType: string]: string } = {
    user: 'User',
    mod: 'Moderator',
    admin: 'Admin',
  };
}
