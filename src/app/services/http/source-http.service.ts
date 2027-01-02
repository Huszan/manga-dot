import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ServerResponse } from 'src/app/types/server-response.type';
import { BulkActionType } from 'src/app/types/source.type';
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

  /** Limits by source key. */
  setImagesAtOnce(imagesAtOnce: { [sourceKey: string]: number }) {
    return this._request('PUT', 'sources/images-at-once', {
      body: { imagesAtOnce },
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

  /**
   * Queues the given chapters, or all missing ones. Those with uploaded pages
   * are left out and returned, unless `replaceManual` is set.
   */
  download(
    sourceKey: string,
    externalId: string,
    chapterIds?: string[],
    replaceManual = false
  ) {
    return this._request(
      'POST',
      `sources/${sourceKey}/series/${externalId}/download`,
      { body: { chapterIds, replaceManual } }
    );
  }

  /** Queues the missing pages of the given chapters, or of all. */
  refetchMissingPages(id: number, chapterIds?: string[]) {
    return this._request('POST', `source-series/${id}/refetch`, {
      body: { chapterIds },
    });
  }

  /** Uploads an image for a missing page. The first page is 1. */
  uploadPage(chapterId: number, page: number, image: File) {
    return this._request('PUT', `source-chapters/${chapterId}/pages/${page}`, {
      body: this._toForm([image]),
    });
  }

  /** Uploads all pages of a failed chapter, in the given order. */
  uploadChapter(chapterId: number, images: File[]) {
    return this._request('PUT', `source-chapters/${chapterId}/pages`, {
      body: this._toForm(images),
    });
  }

  getLibrary() {
    return this._request('GET', 'source-series');
  }

  /** Number of new chapters in the whole library. */
  getNewCount() {
    return this._request('GET', 'source-series/new-count');
  }

  markSeen(id: number) {
    return this._request('POST', `source-series/${id}/seen`);
  }

  setAutoDownload(id: number, isAutoDownload: boolean) {
    return this._request('PUT', `source-series/${id}/auto-download`, {
      body: { isAutoDownload },
    });
  }

  /** The running or last check of the downloaded files, or null. */
  getFileCheck() {
    return this._request('GET', 'file-check');
  }

  /** Checks the files of a series, or of the whole library. */
  startFileCheck(seriesId?: number) {
    return this._request('POST', 'file-check', { body: { seriesId } });
  }

  stopFileCheck() {
    return this._request('DELETE', 'file-check');
  }

  /** Does the same to many series of the library. */
  runBulkAction(action: BulkActionType, seriesIds: number[]) {
    return this._request('POST', 'source-series/bulk', {
      body: { action, seriesIds },
    });
  }

  /** The running or last check of several series, or null. */
  getUpdateCheck() {
    return this._request('GET', 'update-check');
  }

  /** Looks for new chapters of these series, one by one on the server. */
  startUpdateCheck(seriesIds: number[]) {
    return this._request('POST', 'update-check', { body: { seriesIds } });
  }

  stopUpdateCheck() {
    return this._request('DELETE', 'update-check');
  }

  /** The running or last replacement of covers, or null. */
  getCoverReplacement() {
    return this._request('GET', 'cover-replacement');
  }

  /** Gives those of these series with a small cover a larger one. */
  startCoverReplacement(seriesIds: number[]) {
    return this._request('POST', 'cover-replacement', { body: { seriesIds } });
  }

  stopCoverReplacement() {
    return this._request('DELETE', 'cover-replacement');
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

  private _toForm(images: File[]) {
    const form = new FormData();
    images.forEach((image) => form.append('images', image));
    return form;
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
