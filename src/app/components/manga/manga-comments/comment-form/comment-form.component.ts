import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { FormControl } from '@angular/forms';

/** The backend checks the same limit, in its `comment-text.ts`. */
const MAX_LENGTH = 2000;

/** For a new comment, or for editing one. */
@Component({
  selector: 'app-comment-form',
  standalone: false,
  templateUrl: './comment-form.component.html',
  styleUrls: ['./comment-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentFormComponent implements OnInit {
  @Input() label = 'Your comment';
  @Input() submitLabel = 'Post comment';
  /** The text to start with. */
  @Input() text = '';
  @Input() isSaving = false;
  @Input() canCancel = false;

  /** The text without spaces around it. It stays here until `clear`. */
  @Output() submitted = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  control = new FormControl('', { nonNullable: true });

  ngOnInit() {
    this.control.setValue(this.text);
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
