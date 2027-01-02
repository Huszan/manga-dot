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

/** What is commented on: one chapter, or the whole manga without `chapterId`. */
export interface CommentTarget {
  mangaId: number;
  /** Not its position. */
  chapterId?: number;
}

@Injectable({
  providedIn: 'root',
})
export class CommentHttpService {
  constructor(private _http: HttpClient, private _authService: AuthService) {}

  /**
   * `data` is a CommentListType. `before` is the id of the last comment that is
   * already shown, to get older ones.
   */
  getList(target: CommentTarget, before?: number) {
    return this._request('GET', this._getPath(target), {
      params: before === undefined ? {} : { before },
      headers: generateOptionalHeaders(this._authService),
    });
  }

  /** `data` is the new CommentType. */
  create(target: CommentTarget, text: string) {
    return this._request('POST', this._getPath(target), { body: { text } });
  }

  /**
   * `data` is a ReplyListType. `after` is the id of the last reply that is already
   * shown, to get newer ones.
   */
  getReplies(id: number, after?: number) {
    return this._request('GET', `comments/${id}/replies`, {
      params: after === undefined ? {} : { after },
      headers: generateOptionalHeaders(this._authService),
    });
  }

  /** `id` can also be that of a reply. `data` is the new CommentType. */
  reply(id: number, text: string) {
    return this._request('POST', `comments/${id}/replies`, { body: { text } });
  }

  /** `data` is the changed CommentType. */
  update(id: number, text: string) {
    return this._request('PUT', `comments/${id}`, { body: { text } });
  }

  delete(id: number) {
    return this._request('DELETE', `comments/${id}`);
  }

  /** Adds the like of the user or takes it back. `data` is a CommentLikesType. */
  setLiked(id: number, isLiked: boolean) {
    return this._request(isLiked ? 'PUT' : 'DELETE', `comments/${id}/like`);
  }

  /**
   * The latest comments on everything, for moderators. `data` is a
   * ModeratedCommentListType. `before` works as in `getList`.
   */
  getModerationList(before?: number) {
    return this._request('GET', 'moderation/comments', {
      params: before === undefined ? {} : { before },
    });
  }

  /** For moderators. `data` is the removed ModeratedCommentType. */
  removeAsModerator(id: number) {
    return this._request('POST', `moderation/comments/${id}/remove`);
  }

  private _getPath({ mangaId, chapterId }: CommentTarget): string {
    return chapterId === undefined
      ? `manga/${mangaId}/comments`
      : `manga/${mangaId}/chapters/${chapterId}/comments`;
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
