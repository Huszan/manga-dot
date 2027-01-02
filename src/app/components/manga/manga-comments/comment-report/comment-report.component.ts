import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Inject,
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CommentHttpService } from 'src/app/services/http/comment-http.service';
import {
  CommentReportReason,
  CommentType,
} from 'src/app/types/comment.type';
import { REPORT_REASONS } from 'src/app/utils/comment-report';

/** A dialog for reporting the comment it gets as its data. */
@Component({
  selector: 'app-comment-report',
  standalone: false,
  templateUrl: './comment-report.component.html',
  styleUrls: ['./comment-report.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentReportComponent {
  readonly reasons = REPORT_REASONS;
  /** The backend checks the same limit, in its `comment-text.ts`. */
  readonly maxNoteLength = 500;

  reason = new FormControl<CommentReportReason | null>(null);
  note = new FormControl('', { nonNullable: true });
  isSending = false;
  error: string | null = null;

  constructor(
    @Inject(MAT_DIALOG_DATA) public comment: CommentType,
    private _dialogRef: MatDialogRef<CommentReportComponent>,
    private _http: CommentHttpService,
    private _snackbar: MatSnackBar,
    private _cdr: ChangeDetectorRef
  ) {}

  onSubmit(event: Event) {
    // Or the browser sends the form and loads the page again
    event.preventDefault();
    const reason = this.reason.value;
    if (!reason || this.isSending) return;
    this.isSending = true;
    this.error = null;
    this._http
      .report(this.comment.id, reason, this.note.value)
      .subscribe((res) => {
        this.isSending = false;
        this._cdr.markForCheck();
        if (res?.status !== 'success') {
          this.error = res?.message || 'Something went wrong. Try again later.';
          return;
        }
        this._snackbar.open(res.message!, 'Close', { duration: 4000 });
        this._dialogRef.close();
      });
  }

  onCancel() {
    this._dialogRef.close();
  }
}
