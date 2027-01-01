import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Optional,
} from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { MatLegacyDialog as MatDialog, MatLegacyDialogRef as MatDialogRef } from '@angular/material/legacy-dialog';
import { MatLegacySnackBar as MatSnackBar } from '@angular/material/legacy-snack-bar';
import { AuthService } from '../../../services/data/auth.service';
import {
  dateOfBirthValidators,
  getMaxDateOfBirth,
  MIN_DATE_OF_BIRTH,
} from '../../../utils/age';
import { useConfirmDialog } from '../../../utils/base';

/** For logged-in users without a date of birth. Also works as a dialog. */
@Component({
  selector: 'app-date-of-birth-form',
  templateUrl: './date-of-birth-form.component.html',
  styleUrls: ['./date-of-birth-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateOfBirthFormComponent {
  readonly min = MIN_DATE_OF_BIRTH;
  readonly max = getMaxDateOfBirth();

  form = new FormGroup({
    dateOfBirth: new FormControl('', {
      nonNullable: true,
      validators: dateOfBirthValidators,
    }),
  });
  isLoading = false;

  constructor(
    private _auth: AuthService,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar,
    private _cdr: ChangeDetectorRef,
    @Optional() private _dialogRef?: MatDialogRef<DateOfBirthFormComponent>
  ) {}

  onSubmit() {
    if (!this.form.valid || this.isLoading) return;
    const { dateOfBirth } = this.form.getRawValue();
    const [year, month, day] = dateOfBirth.split('-').map(Number);
    const date = new Date(year, month - 1, day).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    useConfirmDialog(
      this._dialog,
      {
        title: `Were you born on ${date}?`,
        desc: 'You cannot change your date of birth later.',
      },
      () => this._save(dateOfBirth)
    );
  }

  private _save(dateOfBirth: string) {
    this.isLoading = true;
    this._cdr.markForCheck();
    this._auth.setDateOfBirth(dateOfBirth).subscribe((res) => {
      this.isLoading = false;
      this._cdr.markForCheck();
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
      if (res?.status === 'success') this._dialogRef?.close();
    });
  }
}
