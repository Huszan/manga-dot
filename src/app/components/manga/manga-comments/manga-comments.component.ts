import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from 'src/app/services/data/auth.service';
import {
  CommentDraft,
  CommentHttpService,
  CommentTarget,
} from 'src/app/services/http/comment-http.service';
import {
  CommentAuthorType,
  CommentLikesType,
  CommentListType,
  CommentThreadType,
  CommentType,
  ReplyListType,
} from 'src/app/types/comment.type';
import { ServerResponse } from 'src/app/types/server-response.type';
import { UserType } from 'src/app/types/user.type';
import { useConfirmDialog } from 'src/app/utils/base';
import { toTimeAgo } from 'src/app/utils/time';
import {
  CommentFormComponent,
  CommentProblem,
} from './comment-form/comment-form.component';
import { CommentReportComponent } from './comment-report/comment-report.component';

const GENERIC_ERROR = 'Something went wrong. Try again later.';
/** Shown before a moderator removes a comment. */
export const REMOVE_NOTICE =
  'Only its author will see that a moderator removed it. Its text stays ' +
  'visible to moderators. This cannot be undone.';
/** Shown before a moderator bans a user. */
export const BAN_NOTICE =
  'They are logged out at once and cannot log in again. All their comments are ' +
  'hidden, including those waiting for review. Nothing is deleted, and the ban ' +
  'can be lifted on the moderation page.';

/**
 * The comments on one manga or chapter. Create it again for another one. Show it
 * only to users who may open the manga.
 */
@Component({
  selector: 'app-manga-comments',
  standalone: false,
  templateUrl: './manga-comments.component.html',
  styleUrls: ['./manga-comments.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaCommentsComponent implements OnInit, OnDestroy {
  readonly toTimeAgo = toTimeAgo;

  @Input() mangaId!: number;
  /** The id of the chapter, or nothing for comments on the whole manga. */
  @Input() chapterId?: number;

  /** The number of comments, once it is known and when it changes. */
  @Output() countChange = new EventEmitter<number>();

  user: UserType | null = null;
  /** Null until the first ones are loaded. */
  comments: CommentThreadType[] | null = null;
  count = 0;
  hasMore = false;
  isLoading = false;
  loadError: string | null = null;
  isPosting = false;
  postProblem: CommentProblem | null = null;
  /** The comment that is being edited. */
  editedId: number | null = null;
  isSavingEdit = false;
  editProblem: CommentProblem | null = null;
  /** The comment or reply that is being answered. */
  answeredId: number | null = null;
  isSavingReply = false;
  replyProblem: CommentProblem | null = null;
  /** The comments whose next replies are being loaded. */
  loadingReplies = new Set<number>();

  /** The comments whose likes are being saved. */
  private _likingIds = new Set<number>();

  /**
   * The last reply that was loaded, by the id of the comment. Own new replies can be
   * shown after it while there are others in between.
   */
  private _lastReplies = new Map<number, number>();
  private _subs = new Subscription();

  constructor(
    private _http: CommentHttpService,
    private _auth: AuthService,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar,
    private _router: Router,
    private _cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this._subs.add(
      this._auth.currentUser$.subscribe((user) => {
        this.user = user;
        this._cdr.markForCheck();
      })
    );
    this.load();
  }

  get publicName(): string {
    return this.user?.displayName || this.user?.name || '';
  }

  /** Logging in leads back to this page. */
  get loginParams() {
    return { returnUrl: this._router.url };
  }

  private get _target(): CommentTarget {
    return { mangaId: this.mangaId, chapterId: this.chapterId };
  }

  private _setCount(count: number) {
    this.count = count;
    this.countChange.emit(count);
  }

  /** Loads the first comments, or older ones than those shown. */
  load() {
    if (this.isLoading) return;
    this.isLoading = true;
    this.loadError = null;
    const before = this.comments?.[this.comments.length - 1]?.id;
    this._subs.add(
      this._http.getList(this._target, before).subscribe((res) => {
        this.isLoading = false;
        if (res?.status === 'success') {
          const list: CommentListType = res.data;
          this.comments = [...(this.comments ?? []), ...list.comments];
          list.comments.forEach((el) => this._rememberLast(el.id, el.replies));
          this._setCount(list.count);
          this.hasMore = list.hasMore;
        } else {
          this.loadError = res?.message || 'The comments could not be loaded.';
        }
        this._cdr.markForCheck();
      })
    );
  }

  onPost(draft: CommentDraft, form: CommentFormComponent) {
    this.isPosting = true;
    this.postProblem = null;
    this._http.create(this._target, draft).subscribe((res) => {
      this.isPosting = false;
      if (res?.status === 'success') {
        this.comments = [
          { ...res.data, replies: [], hasMoreReplies: false },
          ...this.comments!,
        ];
        this._countChange(null, res.data);
        form.clear();
      } else this.postProblem = this._toProblem(res);
      this._cdr.markForCheck();
    });
  }

  startEdit({ id }: CommentType) {
    this.editedId = id;
    this.editProblem = null;
  }

  onEditSave(comment: CommentType, draft: CommentDraft) {
    this.isSavingEdit = true;
    this.editProblem = null;
    this._http.update(comment.id, draft).subscribe((res) => {
      this.isSavingEdit = false;
      if (res?.status === 'success') {
        this._updateComment(comment.id, res.data);
        this._countChange(comment, res.data);
        this.editedId = null;
      } else this.editProblem = this._toProblem(res);
      this._cdr.markForCheck();
    });
  }

  /** Loads the replies after those that are shown. */
  loadReplies({ id }: CommentThreadType) {
    this.loadingReplies.add(id);
    this._subs.add(
      this._http.getReplies(id, this._lastReplies.get(id)).subscribe((res) => {
        this.loadingReplies.delete(id);
        if (res?.status === 'success') {
          const { replies, hasMoreReplies }: ReplyListType = res.data;
          this._rememberLast(id, replies);
          this._changeThread(id, (thread) => {
            const ids = new Set(replies.map((el) => el.id));
            return {
              ...thread,
              replies: [
                ...thread.replies.filter((el) => !ids.has(el.id)),
                ...replies,
              ].sort((a, b) => a.id - b.id),
              hasMoreReplies,
            };
          });
        } else this._showMessage(res?.message);
        this._cdr.markForCheck();
      })
    );
  }

  /** Answers to replies say who they are for, because they have no own thread. */
  getReplyStart({ parentId, author }: CommentType): string {
    return parentId && author && author.id !== this.user?.id
      ? `@${author.name} `
      : '';
  }

  startReply({ id }: CommentType) {
    this.answeredId = id;
    this.replyProblem = null;
  }

  onReply(comment: CommentType, draft: CommentDraft) {
    this.isSavingReply = true;
    this.replyProblem = null;
    this._http.reply(comment.id, draft).subscribe((res) => {
      this.isSavingReply = false;
      if (res?.status === 'success') {
        this._changeThread(comment.parentId ?? comment.id, (thread) => ({
          ...thread,
          replies: [...thread.replies, res.data],
        }));
        this._countChange(null, res.data);
        this.answeredId = null;
      } else this.replyProblem = this._toProblem(res);
      this._cdr.markForCheck();
    });
  }

  onLike({ id, isLiked }: CommentType) {
    if (!this.user) {
      this._showMessage('You need to be logged in');
      return;
    }
    if (this._likingIds.has(id)) return;
    this._likingIds.add(id);
    this._http.setLiked(id, !isLiked).subscribe((res) => {
      this._likingIds.delete(id);
      if (res?.status === 'success') {
        const likes: CommentLikesType = res.data;
        this._updateComment(id, likes);
      } else this._showMessage(res?.message);
      this._cdr.markForCheck();
    });
  }

  onDelete(comment: CommentType) {
    useConfirmDialog(
      this._dialog,
      {
        title: 'Delete your comment?',
        desc: 'This cannot be undone.',
      },
      () => this._delete(comment)
    );
  }

  onReport(comment: CommentType) {
    this._dialog.open(CommentReportComponent, {
      data: comment,
      width: '480px',
      maxWidth: '95vw',
      maxHeight: '100dvh',
      autoFocus: 'dialog',
    });
  }

  /** For moderators. */
  onRemove(comment: CommentType) {
    useConfirmDialog(
      this._dialog,
      {
        title: `Remove the comment of ${comment.author!.name}?`,
        desc: REMOVE_NOTICE,
      },
      () =>
        this._http
          .removeAsModerator(comment.id)
          .subscribe((res) => this._afterDelete(comment, res))
    );
  }

  /** For moderators. */
  onBan({ id, name }: CommentAuthorType) {
    useConfirmDialog(
      this._dialog,
      { title: `Ban ${name}?`, desc: BAN_NOTICE },
      () =>
        this._http.setBanned(id, true).subscribe((res) => {
          if (res?.status === 'success') this._hideAuthor(id);
          this._showMessage(res?.message);
          this._cdr.markForCheck();
        })
    );
  }

  trackComment(_index: number, comment: CommentType) {
    return comment.id;
  }

  /** Only the author gets comments that others do not see. */
  getStatusLabel({ status }: CommentType): string {
    switch (status) {
      case 'pending':
        return 'Waiting for review';
      case 'refused':
        return 'Not approved by a moderator';
      case 'removed':
        return 'Removed by a moderator';
      default:
        return '';
    }
  }

  /** Templates do not know the types of what they are given. */
  asComment(comment: CommentType): CommentType {
    return comment;
  }

  private _rememberLast(id: number, replies: CommentType[]) {
    if (replies.length) {
      this._lastReplies.set(id, replies[replies.length - 1].id);
    }
  }

  private _changeThread(
    id: number,
    change: (thread: CommentThreadType) => CommentThreadType
  ) {
    this.comments = this.comments!.map((el) => (el.id === id ? change(el) : el));
  }

  /** Changes a comment or reply. */
  private _updateComment(id: number, data: Partial<CommentType>) {
    this.comments = this.comments!.map((el) =>
      el.id === id
        ? { ...el, ...data }
        : {
            ...el,
            replies: el.replies.map((reply) =>
              reply.id === id ? { ...reply, ...data } : reply
            ),
          }
    );
  }

  private _delete(comment: CommentType) {
    this._http
      .delete(comment.id)
      .subscribe((res) => this._afterDelete(comment, res));
  }

  /** Also after removing one as a moderator, which looks the same here. */
  private _afterDelete(
    { id, parentId, status }: CommentType,
    res: ServerResponse
  ) {
    if (res?.status === 'success') {
      this._changeThread(parentId ?? id, (thread) =>
        parentId
          ? {
              ...thread,
              replies: thread.replies.filter((el) => el.id !== id),
            }
          : this._toDeleted(thread)
      );
      // Others were not counted
      if (status === 'visible') this._setCount(this.count - 1);
      this._removeEmptyThreads();
    }
    this._showMessage(res?.message);
    this._cdr.markForCheck();
  }

  /** What is left of a comment that has replies. */
  private _toDeleted(thread: CommentThreadType): CommentThreadType {
    return {
      ...thread,
      text: '',
      editedAt: null,
      author: null,
      status: 'visible',
      canRemove: false,
      canBan: false,
    };
  }

  /** Deleted comments stay only as long as they have replies. */
  private _removeEmptyThreads() {
    this.comments = this.comments!.filter(
      (el) => el.author || el.replies.length || el.hasMoreReplies
    );
    // Nothing would be left to show, or to continue after
    if (!this.comments.length && this.hasMore) this.load();
  }

  /**
   * After a ban. The others stay as they are, because loading everything again could
   * lose a reply that is being written.
   */
  private _hideAuthor(userId: number) {
    this.comments = this.comments!.map((el) => {
      const thread = {
        ...el,
        replies: el.replies.filter((reply) => reply.author?.id !== userId),
      };
      return el.author?.id === userId ? this._toDeleted(thread) : thread;
    });
    this._removeEmptyThreads();
    // The user can have more comments than those that are shown
    this._subs.add(
      this._http.getList(this._target).subscribe((res) => {
        if (res?.status !== 'success') return;
        this._setCount(res.data.count);
        this._cdr.markForCheck();
      })
    );
  }

  /** Only visible comments are counted. `before` is null for a new one. */
  private _countChange(before: CommentType | null, after: CommentType) {
    const change =
      Number(after.status === 'visible') - Number(before?.status === 'visible');
    if (change) this._setCount(this.count + change);
  }

  /** Shown in the form, so that the text can be changed. */
  private _toProblem(res?: ServerResponse): CommentProblem {
    return {
      message: res?.message || GENERIC_ERROR,
      needsReview: !!res?.needsReview,
    };
  }

  private _showMessage(message = GENERIC_ERROR) {
    this._snackbar.open(message, 'Close', { duration: 4000 });
  }

  ngOnDestroy() {
    this._subs.unsubscribe();
  }
}
