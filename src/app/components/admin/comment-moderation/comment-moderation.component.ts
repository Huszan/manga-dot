import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { AuthService } from 'src/app/services/data/auth.service';
import { CommentHttpService } from 'src/app/services/http/comment-http.service';
import {
  ModeratedCommentListType,
  ModeratedCommentType,
} from 'src/app/types/comment.type';
import { canReadMature } from 'src/app/utils/age';
import { useConfirmDialog } from 'src/app/utils/base';
import { toTimeAgo } from 'src/app/utils/time';
import { REMOVE_NOTICE } from '../../manga/manga-comments/manga-comments.component';

/** The latest comments on all manga and chapters, for moderators and admins. */
@Component({
  selector: 'app-comment-moderation',
  standalone: false,
  templateUrl: './comment-moderation.component.html',
  styleUrls: ['./comment-moderation.component.scss'],
})
export class CommentModerationComponent implements OnInit, OnDestroy {
  readonly toTimeAgo = toTimeAgo;

  /** Null until the first ones are loaded. */
  comments: ModeratedCommentType[] | null = null;
  hasMore = false;
  isLoading = false;
  loadError: string | null = null;
  /** The comments that are being removed. */
  removing = new Set<number>();

  private _subs = new Subscription();

  constructor(
    private _http: CommentHttpService,
    private _auth: AuthService,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar
  ) {}

  ngOnInit() {
    this.load();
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

  /** Loads the first comments, or older ones than those shown. */
  load() {
    if (this.isLoading) return;
    this.isLoading = true;
    this.loadError = null;
    const before = this.comments?.[this.comments.length - 1]?.id;
    this._subs.add(
      this._http.getModerationList(before).subscribe((res) => {
        this.isLoading = false;
        if (res?.status === 'success') {
          const list: ModeratedCommentListType = res.data;
          this.comments = [...(this.comments ?? []), ...list.comments];
          this.hasMore = list.hasMore;
        } else {
          this.loadError = res?.message || 'The comments could not be loaded.';
        }
      })
    );
  }

  onRemove({ id, author }: ModeratedCommentType) {
    useConfirmDialog(
      this._dialog,
      { title: `Remove the comment of ${author.name}?`, desc: REMOVE_NOTICE },
      () => this._remove(id)
    );
  }

  trackComment(_index: number, comment: ModeratedCommentType) {
    return comment.id;
  }

  private _remove(id: number) {
    this.removing.add(id);
    this._http.removeAsModerator(id).subscribe((res) => {
      this.removing.delete(id);
      if (res?.status === 'success') {
        this.comments = this.comments!.map((el) =>
          el.id === id ? res.data : el
        );
      }
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
    });
  }

  ngOnDestroy() {
    this._subs.unsubscribe();
  }
}
