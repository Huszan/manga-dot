import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from 'src/app/services/data/auth.service';
import { CommentHttpService } from 'src/app/services/http/comment-http.service';
import { CommentListType, CommentType } from 'src/app/types/comment.type';
import { UserType } from 'src/app/types/user.type';
import { useConfirmDialog } from 'src/app/utils/base';
import { toTimeAgo } from 'src/app/utils/time';
import { CommentFormComponent } from './comment-form/comment-form.component';

const GENERIC_ERROR = 'Something went wrong. Try again later.';

/**
 * The comments of one manga. Create it again for another one. Show it only to
 * users who may open the manga.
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

  user: UserType | null = null;
  /** Null until the first ones are loaded. */
  comments: CommentType[] | null = null;
  count = 0;
  hasMore = false;
  isLoading = false;
  loadError: string | null = null;
  isPosting = false;
  /** The comment that is being edited. */
  editedId: number | null = null;
  isSavingEdit = false;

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

  /** Loads the first comments, or older ones than those shown. */
  load() {
    if (this.isLoading) return;
    this.isLoading = true;
    this.loadError = null;
    const before = this.comments?.[this.comments.length - 1]?.id;
    this._subs.add(
      this._http.getList(this.mangaId, before).subscribe((res) => {
        this.isLoading = false;
        if (res?.status === 'success') {
          const list: CommentListType = res.data;
          this.comments = [...(this.comments ?? []), ...list.comments];
          this.count = list.count;
          this.hasMore = list.hasMore;
        } else {
          this.loadError = res?.message || 'The comments could not be loaded.';
        }
        this._cdr.markForCheck();
      })
    );
  }

  onPost(text: string, form: CommentFormComponent) {
    this.isPosting = true;
    this._http.create(this.mangaId, text).subscribe((res) => {
      this.isPosting = false;
      if (res?.status === 'success') {
        this.comments = [res.data, ...this.comments!];
        this.count++;
        form.clear();
      } else this._showMessage(res?.message);
      this._cdr.markForCheck();
    });
  }

  onEditSave(id: number, text: string) {
    this.isSavingEdit = true;
    this._http.update(id, text).subscribe((res) => {
      this.isSavingEdit = false;
      if (res?.status === 'success') {
        this.comments = this.comments!.map((el) =>
          el.id === id ? res.data : el
        );
        this.editedId = null;
      } else this._showMessage(res?.message);
      this._cdr.markForCheck();
    });
  }

  onDelete(id: number) {
    useConfirmDialog(
      this._dialog,
      {
        title: 'Delete your comment?',
        desc: 'This cannot be undone.',
      },
      () => this._delete(id)
    );
  }

  trackComment(_index: number, comment: CommentType) {
    return comment.id;
  }

  private _delete(id: number) {
    this._http.delete(id).subscribe((res) => {
      if (res?.status === 'success') {
        this.comments = this.comments!.filter((el) => el.id !== id);
        this.count--;
        // Nothing would be left to show, or to continue after
        if (!this.comments.length && this.hasMore) this.load();
      }
      this._showMessage(res?.message);
      this._cdr.markForCheck();
    });
  }

  private _showMessage(message = GENERIC_ERROR) {
    this._snackbar.open(message, 'Close', { duration: 4000 });
  }

  ngOnDestroy() {
    this._subs.unsubscribe();
  }
}
