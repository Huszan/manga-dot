import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, map } from 'rxjs';
import { SourceHttpService } from '../http/source-http.service';
import { AuthService } from './auth.service';

/** Counts the new chapters in the source library, for admins. */
@Injectable({
  providedIn: 'root',
})
export class SourceNewsService {
  count$ = new BehaviorSubject<number>(0);

  private _isAdmin = false;

  constructor(private _http: SourceHttpService, auth: AuthService) {
    auth.currentUser$
      .pipe(
        map((user) => user?.accountType === 'admin'),
        distinctUntilChanged()
      )
      .subscribe((isAdmin) => {
        this._isAdmin = isAdmin;
        this.count$.next(0);
        this.refresh();
      });
  }

  refresh() {
    if (!this._isAdmin) return;
    this._http.getNewCount().subscribe((res) => {
      // Fails where sources are turned off, which has nothing new
      if (this._isAdmin) this.count$.next(res?.data?.count || 0);
    });
  }
}
