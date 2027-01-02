import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';
import { ServerResponse } from 'src/app/types/server-response.type';
import {
  generateGenericHeaders,
  generateOptionalHeaders,
} from 'src/app/utils/route.utils';
import { environment } from 'src/environments/environment';
import { AuthService } from '../data/auth.service';

@Injectable({
  providedIn: 'root',
})
export class CommentHttpService {
  constructor(private _http: HttpClient, private _authService: AuthService) {}

  /**
   * `data` is a CommentListType. `before` is the id of the last comment that is
   * already shown, to get older ones.
   */
  getList(mangaId: number, before?: number) {
    return this._request('GET', `manga/${mangaId}/comments`, {
      params: before === undefined ? {} : { before },
      headers: generateOptionalHeaders(this._authService),
    });
  }

  /** `data` is the new CommentType. */
  create(mangaId: number, text: string) {
    return this._request('POST', `manga/${mangaId}/comments`, {
      body: { text },
    });
  }

  /** `data` is the changed CommentType. */
  update(id: number, text: string) {
    return this._request('PUT', `comments/${id}`, { body: { text } });
  }

  delete(id: number) {
    return this._request('DELETE', `comments/${id}`);
  }

  private _request(
    method: string,
    path: string,
    options: {
      params?: { [name: string]: number };
      body?: object;
      headers?: HttpHeaders;
    } = {}
  ): Observable<ServerResponse> {
    return this._http
      .request<ServerResponse>(method, `${environment.apiUrl}${path}`, {
        headers: generateGenericHeaders(this._authService),
        ...options,
      })
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }
}
