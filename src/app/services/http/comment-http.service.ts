import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, Observable, of } from 'rxjs';
import { CommentReportReason } from 'src/app/types/comment.type';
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

/** What the user writes in a form for comments. */
export interface CommentDraft {
  text: string;
  /** Whether the user agreed that a moderator may have to review it. */
  forReview: boolean;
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

  /**
   * `data` is the new CommentType. A suspicious text is not saved, and the answer has
   * `needsReview`, unless the user agreed to a review with `forReview`. This and
   * other refusals are the same for replies and changes.
   */
  create(target: CommentTarget, { text, forReview }: CommentDraft) {
    return this._request('POST', this._getPath(target), {
      body: { text, forReview },
    });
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
  reply(id: number, { text, forReview }: CommentDraft) {
    return this._request('POST', `comments/${id}/replies`, {
      body: { text, forReview },
    });
  }

  /** `data` is the changed CommentType. */
  update(id: number, { text, forReview }: CommentDraft) {
    return this._request('PUT', `comments/${id}`, {
      body: { text, forReview },
    });
  }

  delete(id: number) {
    return this._request('DELETE', `comments/${id}`);
  }

  /** Adds the like of the user or takes it back. `data` is a CommentLikesType. */
  setLiked(id: number, isLiked: boolean) {
    return this._request(isLiked ? 'PUT' : 'DELETE', `comments/${id}/like`);
  }

  /** Tells moderators about the comment or reply of someone else. */
  report(id: number, reason: CommentReportReason, note: string) {
    return this._request('POST', `comments/${id}/reports`, {
      body: { reason, note },
    });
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

  /**
   * The comments that wait for review, oldest first, for moderators. `data` is a
   * ModeratedCommentListType. `after` is the id of the last one that is shown.
   */
  getWaitingList(after?: number) {
    return this._request('GET', 'moderation/comments/waiting', {
      params: after === undefined ? {} : { after },
    });
  }

  /** Like getWaitingList, for comments that users have reported. */
  getReportedList(after?: number) {
    return this._request('GET', 'moderation/comments/reported', {
      params: after === undefined ? {} : { after },
    });
  }

  /** For moderators. `data` is a ModerationCountType. */
  getModerationCount() {
    return this._request('GET', 'moderation/count');
  }

  /**
   * Approves or refuses a waiting comment, or keeps a reported one, for moderators.
   * `text` is what they have seen: it fails when the author has changed it. `data` is the ModeratedCommentType.
   */
  review(id: number, text: string, action: 'approve' | 'refuse' | 'keep') {
    return this._request('POST', `moderation/comments/${id}/${action}`, {
      body: { text },
    });
  }

  /** For moderators. `data` is the removed ModeratedCommentType. */
  removeAsModerator(id: number) {
    return this._request('POST', `moderation/comments/${id}/remove`);
  }

  /**
   * Banned users, for moderators. `data` is a BannedUserListType. `skip` is how many are
   * already shown.
   */
  getBannedList(skip: number) {
    return this._request('GET', 'moderation/banned-users', {
      params: { skip },
    });
  }

  /** Bans the author of a comment or lifts the ban, for moderators. */
  setBanned(userId: number, isBanned: boolean) {
    return this._request(
      isBanned ? 'PUT' : 'DELETE',
      `moderation/users/${userId}/ban`
    );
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
