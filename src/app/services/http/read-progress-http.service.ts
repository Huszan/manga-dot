import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { ServerResponse } from 'src/app/types/server-response.type';
import { generateGenericHeaders } from 'src/app/utils/route.utils';
import { environment } from 'src/environments/environment';
import { AuthService } from '../data/auth.service';

@Injectable({
  providedIn: 'root',
})
export class ReadProgressHttpService {
  private readonly _domain;

  constructor(private _http: HttpClient, private _authService: AuthService) {
    this._domain = environment.apiUrl;
  }

  get(userId: number, progressId?: number): Observable<ServerResponse> {
    let route = new URL(
      `${this._domain}user/${userId}/progress${
        progressId ? `/${progressId}` : ''
      }`
    );

    return this._http
      .get<ServerResponse>(route.toString(), {
        headers: generateGenericHeaders(this._authService),
      })
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        })
      );
  }

  set(progress: ReadProgressType): Observable<ServerResponse> {
    let route = new URL(`${this._domain}user/${progress.userId}/progress`);

    return this._http
      .post<ServerResponse>(
        route.toString(),
        { data: progress },
        { headers: generateGenericHeaders(this._authService) }
      )
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        })
      );
  }

  /** Arrives even when the page is being closed, unlike other requests. */
  setOnLeave(progress: ReadProgressType) {
    const headers = generateGenericHeaders(this._authService);
    fetch(`${this._domain}user/${progress.userId}/progress`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        Authorization: headers.get('Authorization')!,
      },
      body: JSON.stringify({ data: progress }),
    }).catch(() => {});
  }

  del(userId: number, progressId: number): Observable<ServerResponse> {
    let route = new URL(`${this._domain}user/${userId}/progress/${progressId}`);

    return this._http
      .delete<ServerResponse>(route.toString(), {
        headers: generateGenericHeaders(this._authService),
      })
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        })
      );
  }
}
