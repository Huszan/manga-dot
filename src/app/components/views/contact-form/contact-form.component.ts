import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  FormGroupDirective,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { catchError, of, Subscription } from 'rxjs';
import { ServerResponse } from '../../../types/server-response.type';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  ContactHttpService,
  ContactInfo,
} from '../../../services/http/contact-http.service';

@Component({
  selector: 'app-contact-form',
  standalone: false,
  templateUrl: './contact-form.component.html',
  styleUrls: ['./contact-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactFormComponent implements OnDestroy {
  @ViewChild(FormGroupDirective) formDirective!: FormGroupDirective;
  form!: FormGroup;
  isLoading: boolean = false;

  availableSubjects = [
    'General message',
    'Report missing chapters/pages',
    'Report incorrect data',
    'Report not responding image',
    'Report a bug',
    'Other report',
    'New manga request',
    'Update manga request',
    'Feature request',
    'Other request',
    'Lost account',
  ];

  private _subscription: Subscription;

  constructor(
    private _fb: FormBuilder,
    private _cdr: ChangeDetectorRef,
    private _snackbar: MatSnackBar,
    private _route: ActivatedRoute,
    private contactHttpService: ContactHttpService
  ) {
    this.initForm();
    // Links can choose a subject, such as those on the home page. Those in the
    // footer can be used while this page is open.
    this._subscription = this._route.queryParamMap.subscribe((params) => {
      const subject = params.get('subject') ?? '';
      if (this.availableSubjects.includes(subject))
        this.subject.setValue(subject);
    });
  }

  ngOnDestroy(): void {
    this._subscription.unsubscribe();
  }

  private initForm() {
    this.form = this._fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      subject: ['', Validators.required],
      message: ['', Validators.required],
    });
  }

  get name() {
    return this.form.get('name') as FormControl;
  }

  get email() {
    return this.form.get('email') as FormControl;
  }

  get subject() {
    return this.form.get('subject') as FormControl;
  }

  get message() {
    return this.form.get('message') as FormControl;
  }

  resetForm() {
    // Unlike form.reset(), this also clears the submitted state, which would
    // show every empty field as an error
    this.formDirective.resetForm();
  }

  onSubmit() {
    if (!this.form.valid) return;
    this.isLoading = true;
    const info: ContactInfo = {
      name: this.name.value,
      email: this.email.value,
      subject: this.subject.value,
      message: this.message.value,
    };
    this.contactHttpService
      .sendMail(info)
      .pipe(catchError((err) => of(err.error as ServerResponse)))
      .subscribe((res) => {
        if (res?.status === 'success') {
          this._snackbar.open(
            res.message ? res.message : 'Email sent successfully!',
            '',
            { duration: 3000 }
          );
          this.resetForm();
        } else {
          // The form keeps its values, so the message can be sent again
          this._snackbar.open(
            res?.message
              ? res.message
              : 'Something went wrong. Try again later',
            '',
            { duration: 5000 }
          );
        }
        this.isLoading = false;
        this._cdr.detectChanges();
      });
  }
}
