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

  setStorageLimit(maxStoredBytes: number) {
    return this._request('PUT', 'sources/storage-limit', {
      body: { maxStoredBytes },
    });
  }

  getListOptions(sourceKey: string) {
    return this._request('GET', `sources/${sourceKey}/options`);
  }

  /** `query` holds the search, page, sort and the source's own filters. */
  getSeriesList(
    sourceKey: string,
    query: { [key: string]: string | number }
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

  /** Takes the given chapters out of the queue, or all of the series. */
  removeFromQueue(id: number, chapterIds?: string[]) {
    return this._request('POST', `source-series/${id}/dequeue`, {
      body: { chapterIds },
    });
  }

  moveToTop(id: number) {
    return this._request('POST', `source-series/${id}/move-to-top`);
  }

  /**
   * For a manga added by hand, the server changes nothing when more than
   * `maxRemoved` chapters would be lost. `data` then says which ones.
   */
  deleteFiles(id: number, maxRemoved = 0) {
    return this._request('DELETE', `source-series/${id}/files`, {
      params: { maxRemoved },
    });
  }

  /** Unlinks a manga added by hand. `maxRemoved` is as in `deleteFiles`. */
  deleteSeries(id: number, maxRemoved = 0) {
    return this._request('DELETE', `source-series/${id}`, {
      params: { maxRemoved },
    });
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
