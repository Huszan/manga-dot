import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';
import { ServerResponse } from 'src/app/types/server-response.type';
import { generateGenericHeaders } from 'src/app/utils/route.utils';
import { environment } from 'src/environments/environment';
import { AuthService } from '../data/auth.service';

@Injectable({
  providedIn: 'root',
})
export class FavoriteHttpService {
  constructor(private _http: HttpClient, private _authService: AuthService) {}

  /** `data` is a FavoriteType[], latest first. */
  getList() {
    return this._request('GET', 'favorites');
  }

  /** Repeating it changes nothing. */
  setFavorite(mangaId: number, isFavorite: boolean) {
    return this._request(
      isFavorite ? 'PUT' : 'DELETE',
      `favorites/${mangaId}`
    );
  }

  private _request(method: string, path: string): Observable<ServerResponse> {
    return this._http
      .request<ServerResponse>(method, `${environment.apiUrl}${path}`, {
        headers: generateGenericHeaders(this._authService),
      })
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }
}
