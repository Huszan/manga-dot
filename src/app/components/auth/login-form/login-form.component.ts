import { ChangeDetectorRef, Component } from '@angular/core';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { AuthService } from '../../../services/data/auth.service';
import { MatLegacySnackBar as MatSnackBar } from '@angular/material/legacy-snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { MatLegacyDialog as MatDialog } from '@angular/material/legacy-dialog';
import { ResendActivateFormComponent } from '../resend-activate-form/resend-activate-form.component';
import { ServerResponse } from '../../../types/server-response.type';
import { ForgotPasswordDialogComponent } from '../forgot-password-dialog/forgot-password-dialog.component';

@Component({
  selector: 'app-login-form',
  templateUrl: './login-form.component.html',
  styleUrls: ['./login-form.component.scss'],
})
export class LoginFormComponent {
  form!: FormGroup;
  isLoading: boolean = false;
  isPasswordVisible: boolean = false;

  constructor(
    private _fb: FormBuilder,
    private _cdr: ChangeDetectorRef,
    private _auth: AuthService,
    private _snackbar: MatSnackBar,
    private _router: Router,
    private _route: ActivatedRoute,
    private _dialog: MatDialog
  ) {
    this._initAuthCheck();
    this._initForm();
  }

  private _initForm() {
    this.form = this._fb.group({
      email: ['', Validators.required],
      password: ['', Validators.required],
    });
  }

  private _initAuthCheck() {
    let authCheck = this._auth.authByToken();
    if (!authCheck) return;
    authCheck.subscribe((res) => {
      let user = res.data;
      if (user) {
        this._leave().then(() => {
          this._snackbar.open(
            'You are already logged in. Go and read some mangas!',
            'Yay',
            { duration: 5000 }
          );
        });
      }
    });
  }

  /** Goes back to the page that asked for the login, or else home. */
  private _leave() {
    const returnUrl = this._route.snapshot.queryParamMap.get('returnUrl');
    // Replaces the login page, which would only send the user forward again
    return this._router.navigateByUrl(
      returnUrl?.startsWith('/') ? returnUrl : '/',
      { replaceUrl: true }
    );
  }

  get email() {
    return this.form.get('email') as FormControl;
  }

  get password() {
    return this.form.get('password') as FormControl;
  }

  resetForm() {
    this._initForm();
  }

  onSubmit() {
    if (!this.form.valid) return;
    this.isLoading = true;
    this._auth
      .loginUser(this.email.value, this.password.value)
      .subscribe((res) => {
        if (res?.status !== 'success') {
          this._snackbar.open(
            res?.message
              ? res.message
              : 'Something went wrong. Try again later.',
            'Close',
            {
              duration: 4000,
            }
          );
        } else {
          this._snackbar.open(res.message ? res.message : 'Success!', 'Close', {
            duration: 4000,
          });
          this.resetForm();
          this._leave();
        }
        this.isLoading = false;
        this._cdr.detectChanges();
      });
  }

  openResendDialog() {
    const dialogRef = this._dialog.open(ResendActivateFormComponent);
    dialogRef.afterClosed().subscribe((res) => this._showDialogResult(res));
  }

  openForgotPasswordDialog() {
    const dialogRef = this._dialog.open(ForgotPasswordDialogComponent);
    dialogRef.afterClosed().subscribe((res) => this._showDialogResult(res));
  }

  private _showDialogResult(res?: ServerResponse) {
    // Undefined when the dialog was dismissed
    if (!res) return;
    this._snackbar.open(
      res.message ? res.message : 'Something went wrong. Try again later.',
      'Close',
      { duration: 4000 }
    );
  }
}
