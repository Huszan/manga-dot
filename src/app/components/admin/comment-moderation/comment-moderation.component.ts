import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, Subscription } from 'rxjs';
import { AuthService } from 'src/app/services/data/auth.service';
import { ModerationNewsService } from 'src/app/services/data/moderation-news.service';
import { CommentHttpService } from 'src/app/services/http/comment-http.service';
import {
  ModeratedCommentListType,
  ModeratedCommentType,
} from 'src/app/types/comment.type';
import { ServerResponse } from 'src/app/types/server-response.type';
import { canReadMature } from 'src/app/utils/age';
import { useConfirmDialog } from 'src/app/utils/base';
import { getReportReasonLabel } from 'src/app/utils/comment-report';
import { toTimeAgo } from 'src/app/utils/time';
import {
  BAN_NOTICE,
  REMOVE_NOTICE,
} from '../../manga/manga-comments/manga-comments.component';

type View = 'waiting' | 'reported' | 'latest' | 'banned';

/**
 * The comments on all manga and chapters, for moderators and admins: those that the
 * filter held, those that users reported, or the latest ones. Also lists banned users.
 */
@Component({
  selector: 'app-comment-moderation',
  standalone: false,
  templateUrl: './comment-moderation.component.html',
  styleUrls: ['./comment-moderation.component.scss'],
})
export class CommentModerationComponent implements OnInit, OnDestroy {
  readonly toTimeAgo = toTimeAgo;
  readonly getReportReasonLabel = getReportReasonLabel;
  readonly emptyMessages: { [view in View]: string } = {
    waiting: 'No comments are waiting for review.',
    reported: 'There are no reported comments.',
    latest: 'There are no comments yet.',
    banned: '',
  };

  readonly views: { value: View; label: string }[] = [
    { value: 'waiting', label: 'Waiting for review' },
    { value: 'reported', label: 'Reported' },
    { value: 'latest', label: 'Latest' },
    { value: 'banned', label: 'Banned users' },
  ];
  view: View = 'waiting';
  count$ = this._news.count$;

  /** Null until the first ones are loaded. */
  comments: ModeratedCommentType[] | null = null;
  hasMore = false;
  isLoading = false;
  loadError: string | null = null;
  /** The comments that are being reviewed or removed. */
  busyIds = new Set<number>();

  private _loading = new Subscription();

  constructor(
    private _http: CommentHttpService,
    private _auth: AuthService,
    private _news: ModerationNewsService,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar
  ) {}

  ngOnInit() {
    this._news.refresh();
    this.load();
  }

  open(view: View) {
    this.view = view;
    this.reload();
  }

  /** Starts again from the first comments. */
  reload() {
    this._loading.unsubscribe();
    this.isLoading = false;
    this.comments = null;
    this.loadError = null;
    this.hasMore = false;
    // Banned users have their own component
    if (this.view !== 'banned') this.load();
  }

  /** The backend leaves out the comments on mature manga then. */
  get isMatureLeftOut(): boolean {
    return !canReadMature(this._auth.currentUser$.value);
  }

  /** The chapter, or the manga when there is none or it was deleted. */
  getLink({ mangaId, chapterIndex }: ModeratedCommentType) {
    return chapterIndex === null
      ? ['/manga', mangaId]
      : ['/manga', mangaId, chapterIndex];
  }

  /** Loads the first comments, or those after the ones that are shown. */
  load() {
    if (this.isLoading) return;
    this.isLoading = true;
    this.loadError = null;
    const last = this.comments?.[this.comments.length - 1]?.id;
    this._loading = this._getList(last).subscribe((res) => {
      this.isLoading = false;
      if (res?.status === 'success') {
        const list: ModeratedCommentListType = res.data;
        this.comments = [...(this.comments ?? []), ...list.comments];
        this.hasMore = list.hasMore;
      } else {
        this.loadError = res?.message || 'The comments could not be loaded.';
      }
    });
  }

  onApprove(comment: ModeratedCommentType) {
    this._review(comment, 'approve');
  }

  onKeep(comment: ModeratedCommentType) {
    this._review(comment, 'keep');
  }

  onRefuse(comment: ModeratedCommentType) {
    useConfirmDialog(
      this._dialog,
      {
        title: `Refuse the comment of ${comment.author.name}?`,
        desc:
          'Others will never see it, and its author will see that it was not ' +
          'approved. This cannot be undone.',
      },
      () => this._review(comment, 'refuse')
    );
  }

  onRemove({ id, author }: ModeratedCommentType) {
    useConfirmDialog(
      this._dialog,
      { title: `Remove the comment of ${author.name}?`, desc: REMOVE_NOTICE },
      () => this._remove(id)
    );
  }

  onBan({ id, author }: ModeratedCommentType) {
    useConfirmDialog(
      this._dialog,
      { title: `Ban ${author.name}?`, desc: BAN_NOTICE },
      () =>
        this._change(id, this._http.setBanned(author.id, true), () =>
          this._showBanned(author.id)
        )
    );
  }

  getReviewLabel({ status }: ModeratedCommentType): string {
    if (status === 'visible') return 'Approved';
    return status === 'refused' ? 'Refused' : 'Removed';
  }

  trackComment(_index: number, comment: ModeratedCommentType) {
    return comment.id;
  }

  /** `last` is the id of the last comment that is shown. */
  private _getList(last?: number) {
    switch (this.view) {
      case 'waiting':
        return this._http.getWaitingList(last);
      case 'reported':
        return this._http.getReportedList(last);
      default:
        return this._http.getModerationList(last);
    }
  }

  private _review(
    { id, text }: ModeratedCommentType,
    action: 'approve' | 'refuse' | 'keep'
  ) {
    this._change(id, this._http.review(id, text, action), (data) =>
      this._showChanged(data)
    );
  }

  private _remove(id: number) {
    this._change(id, this._http.removeAsModerator(id), (data) =>
      this._showChanged(data)
    );
  }

  /** `show` gets the data of the answer after a success. */
  private _change(
    id: number,
    request$: Observable<ServerResponse>,
    show: (data: any) => void
  ) {
    this.busyIds.add(id);
    request$.subscribe((res) => {
      this.busyIds.delete(id);
      if (res?.status === 'success') show(res.data);
      // Its author or another moderator may have changed it
      else this.reload();
      this._news.refresh();
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
    });
  }

  private _showChanged(comment: ModeratedCommentType) {
    // Null while another list is being loaded
    if (!this.comments) return;
    if (this.view === 'latest') {
      this.comments = this.comments.map((el) =>
        el.id === comment.id ? comment : el
      );
      return;
    }
    this._keepOnly((el) => el.id !== comment.id);
  }

  /** The other lists leave out the comments of banned users. */
  private _showBanned(userId: number) {
    if (!this.comments) return;
    if (this.view === 'latest') {
      this.comments = this.comments.map((el) =>
        el.author.id === userId
          ? { ...el, isAuthorBlocked: true, canBan: false }
          : el
      );
      return;
    }
    this._keepOnly((el) => el.author.id !== userId);
  }

  private _keepOnly(isLeft: (comment: ModeratedCommentType) => boolean) {
    this.comments = this.comments!.filter(isLeft);
    // Nothing would be left to continue after
    if (!this.comments.length && this.hasMore) this.reload();
  }

  ngOnDestroy() {
    this._loading.unsubscribe();
  }
}
