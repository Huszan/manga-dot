import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatLegacyDialogRef as MatDialogRef } from '@angular/material/legacy-dialog';
import { AuthService } from '../../../services/data/auth.service';

@Component({
  selector: 'app-forgot-password-dialog',
  templateUrl: './forgot-password-dialog.component.html',
  styleUrls: ['./forgot-password-dialog.component.scss'],
})
export class ForgotPasswordDialogComponent {
  form!: FormGroup;
  isLoading: boolean = false;

  constructor(
    public dialogRef: MatDialogRef<ForgotPasswordDialogComponent>,
    private _fb: FormBuilder,
    private _auth: AuthService
  ) {
    this._initForm();
  }

  private _initForm() {
    this.form = this._fb.group({
      email: ['', [Validators.required, Validators.email]],
    });
  }

  get email() {
    return this.form.get('email')!;
  }

  onSubmit() {
    if (!this.form.valid || this.isLoading) return;
    this.isLoading = true;
    this._auth.forgotPassword(this.email.value).subscribe((res) => {
      this.dialogRef.close(res);
    });
  }
}
