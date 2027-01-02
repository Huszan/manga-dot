import { Component, Inject, OnInit } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable } from 'rxjs';
import { AuthService } from 'src/app/services/data/auth.service';
import { UserAdminHttpService } from 'src/app/services/http/user-admin-http.service';
import { ServerResponse } from 'src/app/types/server-response.type';
import { UserDetailType } from 'src/app/types/user-admin.type';
import { useConfirmDialog } from 'src/app/utils/base';
import { toTimeAgo } from 'src/app/utils/time';
import { DayValue } from '../day-chart/day-chart.component';

export interface UserDetailData {
  id: number;
}

export const ACCOUNT_TYPES = [
  { value: 'user', label: 'User' },
  { value: 'mod', label: 'Moderator' },
  { value: 'admin', label: 'Admin' },
];

const ROLE_NOTICES: { [accountType: string]: string } = {
  user: 'They lose access to the pages for staff at once.',
  mod:
    'They will see the newest comments of all users and can remove them, ' +
    'except those of admins. They can also ban users.',
  admin:
    'They can then change everything: manga, sources and all users, ' +
    'including you.',
};

/** Dialog with the activity of a user and everything an admin can do. */
@Component({
  selector: 'app-user-detail',
  standalone: false,
  templateUrl: './user-detail.component.html',
  styleUrls: ['./user-detail.component.scss'],
})
export class UserDetailComponent implements OnInit {
  readonly accountTypes = ACCOUNT_TYPES;
  readonly toTimeAgo = toTimeAgo;

  detail: UserDetailType | null = null;
  days: DayValue[] = [];
  errorMessage: string | null = null;
  isSaving = false;
  /** Whether lists of users are out of date. */
  isChanged = false;

  get isOwnAccount() {
    return this._data.id === this._auth.currentUser$.value?.id;
  }

  constructor(
    @Inject(MAT_DIALOG_DATA) private _data: UserDetailData,
    private _dialogRef: MatDialogRef<UserDetailComponent>,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar,
    private _http: UserAdminHttpService,
    private _auth: AuthService
  ) {}

  ngOnInit() {
    this._load();
  }

  onRole(accountType: string, label: string) {
    useConfirmDialog(
      this._dialog,
      {
        title: `Change the role of ${this.detail!.user.name} to ${label}?`,
        desc: ROLE_NOTICES[accountType],
      },
      () => this._save(this._http.setAccountType(this._data.id, accountType))
    );
  }

  onBlock() {
    useConfirmDialog(
      this._dialog,
      {
        title: `Block ${this.detail!.user.name}?`,
        desc:
          'They are logged out at once and cannot log in again until you ' +
          'unblock them. Their comments are hidden until then. Nothing is ' +
          'deleted.',
      },
      () => this._save(this._http.setBlocked(this._data.id, true))
    );
  }

  onUnblock() {
    this._save(this._http.setBlocked(this._data.id, false));
  }

  onActivate() {
    useConfirmDialog(
      this._dialog,
      {
        title: `Activate the account of ${this.detail!.user.name}?`,
        desc:
          'They can then log in without opening the link in the email, so ' +
          'nobody has checked that the address is theirs.',
      },
      () => this._save(this._http.activate(this._data.id))
    );
  }

  onDelete() {
    const { name, email } = this.detail!.user;
    useConfirmDialog(
      this._dialog,
      {
        title: `Delete ${name}?`,
        desc:
          `The account ${email}, its comments, likes, reading progress and ` +
          'activity are deleted. This cannot be undone.',
      },
      () => this._save(this._http.delete(this._data.id), true)
    );
  }

  onClose() {
    this._dialogRef.close();
  }

  private _save(request: Observable<ServerResponse>, isDeleted = false) {
    this.isSaving = true;
    request.subscribe((res) => {
      this.isSaving = false;
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
      if (res?.status !== 'success') return;
      this.isChanged = true;
      if (isDeleted) this.onClose();
      else this._load();
    });
  }

  private _load() {
    this._http.get(this._data.id).subscribe((res) => {
      if (res?.status !== 'success') {
        this.errorMessage = res?.message || 'The user could not be loaded.';
        return;
      }
      const detail: UserDetailType = res.data;
      this.detail = detail;
      this.days = detail.days.map((el) => ({
        day: el.day,
        value: el.chaptersRead,
      }));
    });
  }
}
