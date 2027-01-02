import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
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
import { AuthService } from '../../../services/data/auth.service';
import {
  ContactHttpService,
  ContactInfo,
} from '../../../services/http/contact-http.service';

interface Hint {
  title: string;
  text: string;
}

interface Subject {
  /** Sent in the email, and used by links to this page. */
  value: string;
  label: string;
  hint: Hint;
}

interface Attachment {
  file: File;
  /** Only for the preview. Has to be revoked. */
  url: string;
}

// The backend checks the same limits and types
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENTS_MB = 15;
const IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
];

const DEFAULT_HINT: Hint = {
  title: 'Something missing?',
  text: 'Tell us about it, or share an idea for the site.',
};

const SUBJECTS: Subject[] = [
  {
    value: 'Report missing chapters/pages',
    label: 'Missing chapter or page',
    hint: {
      title: 'Which chapter?',
      text: 'Give us the title and the chapter number.',
    },
  },
  {
    value: 'Report not responding image',
    label: 'Image does not load',
    hint: {
      title: 'Which page?',
      text: 'Give us the title, chapter and page number.',
    },
  },
  {
    value: 'Report incorrect data',
    label: 'Wrong information',
    hint: {
      title: 'What should it say?',
      text: 'Give us the title and what to correct.',
    },
  },
  {
    value: 'Report a bug',
    label: 'Something is broken',
    hint: {
      title: 'What happened?',
      text: 'Tell us what you clicked, and in which browser.',
    },
  },
  {
    value: 'New manga request',
    label: 'Request a manga',
    hint: {
      title: 'What should we add?',
      text: 'The title is enough. A link helps.',
    },
  },
  {
    value: 'Feature request',
    label: 'Suggest a feature',
    hint: {
      title: 'What is your idea?',
      text: 'Tell us what you would use it for.',
    },
  },
  {
    value: 'Lost account',
    label: 'Lost account',
    hint: {
      title: 'Locked out?',
      text: 'Write from the email address of your account.',
    },
  },
  {
    value: 'General message',
    label: 'Something else',
    hint: {
      title: 'What is on your mind?',
      text: 'Questions and kind words are welcome too.',
    },
  },
];

@Component({
  selector: 'app-contact-form',
  standalone: false,
  templateUrl: './contact-form.component.html',
  styleUrls: ['./contact-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactFormComponent implements OnDestroy {
  @ViewChild(FormGroupDirective) formDirective?: FormGroupDirective;
  form!: FormGroup;
  isLoading: boolean = false;

  subjects = SUBJECTS;
  attachments: Attachment[] = [];
  attachmentError = '';
  maxAttachments = MAX_ATTACHMENTS;
  imageTypes = IMAGE_TYPES.join(',');

  private _subscription: Subscription;

  constructor(
    private _fb: FormBuilder,
    private _cdr: ChangeDetectorRef,
    private _snackbar: MatSnackBar,
    private _route: ActivatedRoute,
    private _element: ElementRef<HTMLElement>,
    private _authService: AuthService,
    private contactHttpService: ContactHttpService
  ) {
    this.initForm();
    // Links can choose a subject, such as those on the home page. Those in the
    // footer can be used while this page is open.
    this._subscription = this._route.queryParamMap.subscribe((params) => {
      const subject = params.get('subject') ?? '';
      if (this.subjects.some(({ value }) => value === subject)) {
        this.subject.setValue(subject);
        this._cdr.markForCheck();
      }
    });
    this._subscription.add(
      this._authService.currentUser$.subscribe(() => this._fillSender())
    );
  }

  ngOnDestroy(): void {
    this._subscription.unsubscribe();
    this._clearAttachments();
  }

  private initForm() {
    this.form = this._fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      subject: ['', Validators.required],
      message: ['', Validators.required],
    });
  }

  /**
   * Enters the name and email of the logged in user, or removes them after a
   * logout. Keeps what was typed.
   */
  private _fillSender() {
    const user = this._authService.currentUser$.value;
    if (this.name.pristine) this.name.setValue(user?.name ?? '');
    if (this.email.pristine) this.email.setValue(user?.email ?? '');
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

  /** What the girl says about the chosen subject. */
  get hint(): Hint {
    const subject = this.subjects.find(
      ({ value }) => value === this.subject.value
    );
    return subject?.hint ?? DEFAULT_HINT;
  }

  onFilesChosen(input: HTMLInputElement) {
    this._addAttachments(Array.from(input.files ?? []));
    // Otherwise the same file could not be chosen again
    input.value = '';
  }

  onPaste(event: ClipboardEvent) {
    const data = event.clipboardData;
    // Text copied from some programs comes with a picture of it
    if (!data?.files.length || data.types.includes('text/plain')) return;
    event.preventDefault();
    this._addAttachments(Array.from(data.files));
  }

  removeAttachment(attachment: Attachment) {
    URL.revokeObjectURL(attachment.url);
    this.attachments = this.attachments.filter((item) => item !== attachment);
    this.attachmentError = '';
  }

  /** Adds the files that fit, and tells why the others were left out. */
  private _addAttachments(files: File[]) {
    this.attachmentError = '';
    let size = this.attachments.reduce((sum, { file }) => sum + file.size, 0);
    for (const file of files) {
      if (!IMAGE_TYPES.includes(file.type)) {
        this.attachmentError =
          'Only JPEG, PNG, GIF, WebP and AVIF images can be added';
      } else if (this.attachments.length >= MAX_ATTACHMENTS) {
        this.attachmentError = `You can add up to ${MAX_ATTACHMENTS} images`;
      } else if (size + file.size > MAX_ATTACHMENTS_MB * 1024 ** 2) {
        this.attachmentError = `Images can have up to ${MAX_ATTACHMENTS_MB} MB in total`;
      } else {
        size += file.size;
        this.attachments.push({ file, url: URL.createObjectURL(file) });
      }
    }
  }

  private _clearAttachments() {
    this.attachments.forEach(({ url }) => URL.revokeObjectURL(url));
    this.attachments = [];
    this.attachmentError = '';
  }

  resetForm() {
    // Unlike form.reset(), this also clears the submitted state, which would
    // show every empty field as an error
    this.formDirective?.resetForm();
    this._fillSender();
    this._clearAttachments();
  }

  onSubmit() {
    if (!this.form.valid) {
      // It can be out of view on small screens
      this._element.nativeElement
        .querySelector<HTMLElement>('input.ng-invalid, textarea.ng-invalid')
        ?.focus();
      return;
    }
    this.isLoading = true;
    const info: ContactInfo = {
      name: this.name.value,
      email: this.email.value,
      subject: this.subject.value,
      message: this.message.value,
    };
    this.contactHttpService
      .sendMail(
        info,
        this.attachments.map(({ file }) => file)
      )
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
