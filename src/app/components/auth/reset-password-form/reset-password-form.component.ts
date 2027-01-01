import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../services/data/auth.service';

@Component({
    selector: 'app-reset-password-form',
    templateUrl: './reset-password-form.component.html',
    styleUrls: ['./reset-password-form.component.scss'],
    standalone: false
})
export class ResetPasswordFormComponent implements OnInit {
  form!: FormGroup;
  isLoading: boolean = false;
  isPasswordVisible: boolean = false;
  private _token: string | null = null;

  constructor(
    private _fb: FormBuilder,
    private _activatedRoute: ActivatedRoute,
    private _router: Router,
    private _snackbar: MatSnackBar,
    private _auth: AuthService
  ) {
    this._initForm();
  }

  ngOnInit() {
    this._token = this._activatedRoute.snapshot.queryParamMap.get('token');
    if (!this._token) {
      this._goToLogin();
      this._showMessage('This password reset link is not valid');
    }
  }

  private _initForm() {
    this.form = this._fb.group({
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(6),
          Validators.maxLength(24),
        ],
      ],
    });
  }

  get password() {
    return this.form.get('password')!;
  }

  onSubmit() {
    if (!this.form.valid || !this._token || this.isLoading) return;
    this.isLoading = true;
    this._auth
      .resetPassword(this._token, this.password.value)
      .subscribe((res) => {
        this.isLoading = false;
        this._showMessage(
          res?.message ? res.message : 'Something went wrong. Try again later.'
        );
        if (res?.status === 'success') this._goToLogin();
      });
  }

  private _goToLogin() {
    // Replaces the history entry, so the token does not stay in it
    this._router.navigate(['login'], { replaceUrl: true });
  }

  private _showMessage(message: string) {
    this._snackbar.open(message, 'Close', { duration: 5000 });
  }
}
