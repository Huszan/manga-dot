import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, map } from 'rxjs';
import { ModerationCountType } from 'src/app/types/comment.type';
import { CommentHttpService } from '../http/comment-http.service';
import { AuthService } from './auth.service';

const NOTHING: ModerationCountType = { waiting: 0, reported: 0 };

/** Counts the comments that were held or reported, for moderators and admins. */
@Injectable({
  providedIn: 'root',
})
export class ModerationNewsService {
  count$ = new BehaviorSubject<ModerationCountType>(NOTHING);

  private _canModerate = false;

  constructor(private _http: CommentHttpService, auth: AuthService) {
    auth.currentUser$
      .pipe(
        map(
          (user) =>
            user?.accountType === 'admin' || user?.accountType === 'mod'
        ),
        distinctUntilChanged()
      )
      .subscribe((canModerate) => {
        this._canModerate = canModerate;
        this.count$.next(NOTHING);
        this.refresh();
      });
  }

  refresh() {
    if (!this._canModerate) return;
    this._http.getModerationCount().subscribe((res) => {
      if (this._canModerate && res?.status === 'success') {
        this.count$.next(res.data);
      }
    });
  }
}
