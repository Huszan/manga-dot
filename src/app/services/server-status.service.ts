import { Injectable } from '@angular/core';
import {
  HttpBackend,
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
} from '@angular/common/http';
import {
  BehaviorSubject,
  catchError,
  finalize,
  map,
  Observable,
  of,
  share,
  tap,
  timeout,
} from 'rxjs';
import { environment } from '../../environments/environment';
import { ServerResponse } from '../types/server-response.type';
import { StoreItem, StoreService } from './store.service';

const CHECK_TIMEOUT = 10000;

/** Whether the backend can be used by the current user. */
@Injectable({
  providedIn: 'root',
})
export class ServerStatusService {
  /** Also true in maintenance mode, unless an admin is logged in. */
  isDown$ = new BehaviorSubject<boolean>(false);
  isMaintenance$ = new BehaviorSubject<boolean>(false);

  private _http: HttpClient;
  private _currentCheck: Observable<boolean> | null = null;
  private _needsReload = false;

  // Requests made straight through the backend skip the interceptor, which
  // would otherwise report failed checks to this service again.
  constructor(httpBackend: HttpBackend, private _store: StoreService) {
    this._http = new HttpClient(httpBackend);
  }

  /**
   * Call when a request got no usable response. needsReload tells that the page
   * lacks data because of it, so it has to be reloaded once the server is back.
   */
  reportFailure(err: HttpErrorResponse, needsReload: boolean) {
    this._needsReload = this._needsReload || needsReload;
    if (err.status === 503) {
      this._update(false, this._isMaintenanceResponse(err.error));
    } else {
      // One request can also fail for other reasons, such as a browser extension
      this.check().subscribe();
    }
  }

  setMaintenance(isOn: boolean): Observable<ServerResponse> {
    return this._http
      .put<ServerResponse>(
        `${environment.apiUrl}maintenance`,
        { isOn },
        { headers: this._headers }
      )
      .pipe(
        tap(() => this.isMaintenance$.next(isOn)),
        catchError((err) => of(err.error as ServerResponse))
      );
  }

  /** Updates the status and emits whether the server is available. */
  check(): Observable<boolean> {
    if (this._currentCheck) return this._currentCheck;
    this._currentCheck = this._http
      .post(`${environment.apiUrl}test`, null, { headers: this._headers })
      .pipe(
        timeout(CHECK_TIMEOUT),
        map((res) => ({ isAvailable: true, body: res })),
        catchError((err) =>
          of({ isAvailable: !this._isUnavailable(err), body: err.error })
        ),
        map(({ isAvailable, body }) => {
          this._update(isAvailable, this._isMaintenanceResponse(body));
          return isAvailable;
        }),
        finalize(() => (this._currentCheck = null)),
        share()
      );
    return this._currentCheck;
  }

  // AuthService depends on this service, so the token comes from the store
  private get _headers(): HttpHeaders {
    const token = this._store.getItem(StoreItem.AUTH_TOKEN);
    const headers = new HttpHeaders();
    return token ? headers.set('Authorization', `Bearer ${token}`) : headers;
  }

  private _isMaintenanceResponse(body: any): boolean {
    return body?.isMaintenance === true;
  }

  private _update(isAvailable: boolean, isMaintenance: boolean) {
    this.isMaintenance$.next(isMaintenance);
    const isBack = isAvailable && this.isDown$.value;
    if (isBack && this._needsReload) {
      window.location.reload();
      return;
    }
    if (isAvailable) this._needsReload = false;
    if (this.isDown$.value === isAvailable) this.isDown$.next(!isAvailable);
  }

  private _isUnavailable(err: unknown): boolean {
    // Anything else is a timeout
    if (!(err instanceof HttpErrorResponse)) return true;
    return [0, 502, 503, 504].includes(err.status);
  }
}
