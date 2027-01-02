import { Injectable } from '@angular/core';
import { AvatarType } from '../../types/avatar.type';
import { UserType } from '../../types/user.type';
import { AuthHttpService, AuthLogoutConfig } from '../http/auth-http.service';
import {
  BehaviorSubject,
  catchError,
  finalize,
  of,
  retry,
  take,
  takeUntil,
  tap,
  timer,
} from 'rxjs';
import { StoreItem, StoreService } from '../store.service';
import { ServerStatusService } from '../server-status.service';
import { ServerResponse } from 'src/app/types/server-response.type';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  currentUser$ = new BehaviorSubject<UserType | null>(null);

  constructor(
    private _http: AuthHttpService,
    private store: StoreService,
    private _serverStatus: ServerStatusService
  ) {
    let tokenAuth = this.authByToken();
    if (tokenAuth) {
      tokenAuth.subscribe();
    }
  }

  loginUser(email: string, password: string) {
    return this._http.login(email, password).pipe(
      retry(3),
      take(1),
      catchError((err) => {
        return of(err.error as ServerResponse);
      }),
      tap((res) => {
        if (res.status === 'success' && res.data) {
          this.currentUser$.next(res.data);
          this._setAuthToken();
          this._updateServerStatus();
        }
      })
    );
  }

  authByToken() {
    let token = this.store.getItem(StoreItem.AUTH_TOKEN);
    if (!token) return null;
    return this._http.loginToken(token).pipe(
      retry(3),
      take(1),
      tap((res) => {
        if (res.status === 'success') {
          this.currentUser$.next(res.data);
        } else {
          this.store.removeItem(StoreItem.AUTH_TOKEN);
        }
      }),
      catchError((err) => {
        // Other errors, such as no connection, say nothing about the token
        if ([400, 401, 404].includes(err.status))
          this.store.removeItem(StoreItem.AUTH_TOKEN);
        return of(err.error as ServerResponse);
      })
    );
  }

  registerUser(user: UserType) {
    return this._http.register(user).pipe(
      retry(3),
      catchError((err) => {
        return of(err.error as ServerResponse);
      })
    );
  }

  logout(config?: AuthLogoutConfig) {
    const user = this.currentUser$.value;
    if (!user?.id) return;
    return this._http.logout(user.id, config, user.authToken).pipe(
      retry(3),
      tap((res) => {
        if (res.status === 'success') {
          this.currentUser$.next(null);
          this.store.removeItem(StoreItem.AUTH_TOKEN);
          this._updateServerStatus();
        }
      }),
      catchError((err) => {
        return of(err.error as ServerResponse);
      })
    );
  }

  activate(code: string) {
    return this._http.activate(code).pipe(
      catchError((err) => {
        return of(err.error as ServerResponse);
      })
    );
  }

  resend(email: string, url: string) {
    return this._http.resend(email, url).pipe(
      catchError((err) => {
        return of(err.error as ServerResponse);
      })
    );
  }

  forgotPassword(email: string) {
    return this._http.forgotPassword(email).pipe(
      catchError((err) => {
        return of(err.error as ServerResponse);
      })
    );
  }

  resetPassword(token: string, newPassword: string) {
    return this._http.resetPassword(token, newPassword).pipe(
      tap((res) => {
        // The backend ends the stored session when the password changes
        if (res.status === 'success') {
          this.currentUser$.next(null);
          this.store.removeItem(StoreItem.AUTH_TOKEN);
        }
      }),
      catchError((err) => {
        return of(err.error as ServerResponse);
      })
    );
  }

  /** Works only once, for a user without a date of birth. */
  setDateOfBirth(dateOfBirth: string) {
    const authToken = this.currentUser$.value?.authToken;
    return this._http.setDateOfBirth(dateOfBirth, authToken).pipe(
      tap((res) => {
        const user = this.currentUser$.value;
        if (res.status === 'success' && user)
          this.currentUser$.next({ ...user, dateOfBirth });
      }),
      catchError((err) => {
        // Already set, for example in another tab
        if (err.status === 409) this.authByToken()?.subscribe();
        return of(err.error as ServerResponse);
      })
    );
  }

  /** `data` is an AvatarTitleType[]. */
  getAvatarFaces() {
    return this._http.getAvatarFaces().pipe(
      catchError((err) => {
        return of(err.error as ServerResponse);
      })
    );
  }

  /** Null goes back to the first letter of the name. */
  setAvatar(avatar: AvatarType | null) {
    const authToken = this.currentUser$.value?.authToken;
    return this._http.setAvatar(avatar, authToken).pipe(
      tap((res) => {
        const user = this.currentUser$.value;
        if (res.status === 'success' && user)
          this.currentUser$.next({ ...user, avatar: res.data.avatar });
      }),
      catchError((err) => {
        return of(err.error as ServerResponse);
      })
    );
  }

  initialize(): Promise<void> {
    return new Promise((res) => {
      let tokenAuth = this.authByToken();
      if (tokenAuth) {
        // The app is not shown before this ends, so do not wait for long
        tokenAuth
          .pipe(
            takeUntil(timer(10000)),
            finalize(() => res())
          )
          .subscribe();
      } else {
        res();
      }
    });
  }

  // In maintenance mode only admins can use the server
  private _updateServerStatus() {
    this._serverStatus.check().subscribe();
  }

  private _setAuthToken() {
    if (!this.currentUser$.value || !this.currentUser$.value?.authToken) return;
    this.store.setItem(
      StoreItem.AUTH_TOKEN,
      this.currentUser$.value?.authToken
    );
  }
}
