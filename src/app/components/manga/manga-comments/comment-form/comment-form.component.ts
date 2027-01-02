import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { FormControl } from '@angular/forms';

/** The backend checks the same limit, in its `comment-text.ts`. */
const MAX_LENGTH = 2000;

/** For a new comment or reply, or for editing one. */
@Component({
  selector: 'app-comment-form',
  standalone: false,
  templateUrl: './comment-form.component.html',
  styleUrls: ['./comment-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentFormComponent implements OnInit, AfterViewInit {
  @Input() label = 'Your comment';
  @Input() submitLabel = 'Post comment';
  /** The text to start with. */
  @Input() text = '';
  @Input() isSaving = false;
  @Input() canCancel = false;
  /** Whether to start writing at once, after the text. */
  @Input() hasFocus = false;

  /** The text without spaces around it. It stays here until `clear`. */
  @Output() submitted = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  @ViewChild('textarea') private _textarea!: ElementRef<HTMLTextAreaElement>;

  control = new FormControl('', { nonNullable: true });

  ngOnInit() {
    this.control.setValue(this.text);
  }

  ngAfterViewInit() {
    if (!this.hasFocus) return;
    const { nativeElement } = this._textarea;
    nativeElement.focus();
    nativeElement.setSelectionRange(this.text.length, this.text.length);
  }

  get remaining(): number {
    return MAX_LENGTH - this.control.value.trim().length;
  }

  get canSubmit(): boolean {
    return !this.isSaving && this.remaining >= 0 && this.remaining < MAX_LENGTH;
  }

  onSubmit(event: Event) {
    // Or the browser sends the form and loads the page again
    event.preventDefault();
    if (this.canSubmit) this.submitted.emit(this.control.value.trim());
  }

  clear() {
    this.control.setValue('');
  }
}
