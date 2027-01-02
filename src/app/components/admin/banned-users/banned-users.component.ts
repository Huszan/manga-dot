import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { ModerationNewsService } from 'src/app/services/data/moderation-news.service';
import { CommentHttpService } from 'src/app/services/http/comment-http.service';
import {
  BannedUserListType,
  BannedUserType,
} from 'src/app/types/banned-user.type';
import { toTimeAgo } from 'src/app/utils/time';

/** The users who are banned, for moderators and admins, who can lift bans here. */
@Component({
  selector: 'app-banned-users',
  standalone: false,
  templateUrl: './banned-users.component.html',
  styleUrls: ['./banned-users.component.scss'],
})
export class BannedUsersComponent implements OnInit, OnDestroy {
  readonly toTimeAgo = toTimeAgo;

  /** Null until the first ones are loaded. */
  users: BannedUserType[] | null = null;
  hasMore = false;
  isLoading = false;
  loadError: string | null = null;
  /** The users whose bans are being lifted. */
  busyIds = new Set<number>();

  private _loading = new Subscription();

  constructor(
    private _http: CommentHttpService,
    private _news: ModerationNewsService,
    private _snackbar: MatSnackBar
  ) {}

  ngOnInit() {
    this.load();
  }

  /** Loads the first users, or those after the ones that are shown. */
  load() {
    if (this.isLoading) return;
    this.isLoading = true;
    this.loadError = null;
    const known = this.users ?? [];
    this._loading = this._http.getBannedList(known.length).subscribe((res) => {
      this.isLoading = false;
      if (res?.status === 'success') {
        const list: BannedUserListType = res.data;
        // New bans in the meantime move the others down
        const ids = new Set(known.map((el) => el.id));
        this.users = [...known, ...list.users.filter((el) => !ids.has(el.id))];
        this.hasMore = list.hasMore;
      } else {
        this.loadError = res?.message || 'The users could not be loaded.';
      }
    });
  }

  onLift({ id }: BannedUserType) {
    this.busyIds.add(id);
    this._http.setBanned(id, false).subscribe((res) => {
      this.busyIds.delete(id);
      // An admin may have taken it back or banned the user again
      this._reload();
      if (res?.status === 'success') this._news.refresh();
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
    });
  }

  trackUser(_index: number, user: BannedUserType) {
    return user.id;
  }

  /** Starts again from the first users. */
  private _reload() {
    this._loading.unsubscribe();
    this.isLoading = false;
    this.users = null;
    this.hasMore = false;
    this.load();
  }

  ngOnDestroy() {
    this._loading.unsubscribe();
  }
}
