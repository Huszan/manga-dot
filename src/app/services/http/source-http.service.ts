import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ServerResponse } from 'src/app/types/server-response.type';
import { generateGenericHeaders } from 'src/app/utils/route.utils';
import { AuthService } from '../data/auth.service';

@Injectable({
  providedIn: 'root',
})
export class SourceHttpService {
  constructor(private _http: HttpClient, private _authService: AuthService) {}

  getSources() {
    return this._request('GET', 'sources');
  }

  getSeriesList(
    sourceKey: string,
    query: { search: string; page: number; rating: string }
  ) {
    return this._request('GET', `sources/${sourceKey}/series`, {
      params: query,
    });
  }

  getSeries(sourceKey: string, externalId: string) {
    return this._request('GET', `sources/${sourceKey}/series/${externalId}`);
  }

  /** Queues the given chapters, or all missing ones. */
  download(sourceKey: string, externalId: string, chapterIds?: string[]) {
    return this._request(
      'POST',
      `sources/${sourceKey}/series/${externalId}/download`,
      { body: { chapterIds } }
    );
  }

  getLibrary() {
    return this._request('GET', 'source-series');
  }

  checkForUpdates(id: number) {
    return this._request('POST', `source-series/${id}/check`);
  }

  deleteFiles(id: number) {
    return this._request('DELETE', `source-series/${id}/files`);
  }

  deleteSeries(id: number) {
    return this._request('DELETE', `source-series/${id}`);
  }

  private _request(
    method: string,
    path: string,
    options: { params?: any; body?: any } = {}
  ): Observable<ServerResponse> {
    return this._http
      .request<ServerResponse>(method, environment.apiUrl + path, {
        ...options,
        headers: generateGenericHeaders(this._authService),
      })
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }
}
