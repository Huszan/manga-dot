import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';
import { ServerResponse } from 'src/app/types/server-response.type';
import { environment } from 'src/environments/environment';
import { AuthService } from '../data/auth.service';
import { generateGenericHeaders } from 'src/app/utils/route.utils';
import { MangaType } from 'src/app/types/manga.type';

@Injectable({
  providedIn: 'root',
})
export class ScrapperHttpServiceService {
  private readonly _domain;

  constructor(private _http: HttpClient, private _authService: AuthService) {
    this._domain = environment.apiUrl;
  }

  /** Tries the scrapper settings on the chapter list and one chapter. */
  preview(data: MangaType): Observable<ServerResponse> {
    return this._post('scrapper/preview', data);
  }

  scrapManga(data: MangaType): Observable<ServerResponse> {
    return this._post('scrapper/manga', data);
  }

  private _post(path: string, data: MangaType): Observable<ServerResponse> {
    const route = new URL(`${this._domain}${path}`);
    const body = {
      data,
    };

    return this._http
      .post<ServerResponse>(route.toString(), body, {
        headers: generateGenericHeaders(this._authService),
      })
      .pipe(
        catchError((err) => {
          return of(err.error as ServerResponse);
        })
      );
  }
}
