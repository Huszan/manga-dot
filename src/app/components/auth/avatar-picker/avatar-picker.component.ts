import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
} from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../../services/data/auth.service';
import { AvatarTitleType, AvatarType } from '../../../types/avatar.type';
import {
  AVATAR_COLORS,
  AVATAR_PATTERNS,
  getFaceUrl,
} from '../../../utils/avatar';

/** A dialog for logged-in users. */
@Component({
  selector: 'app-avatar-picker',
  standalone: false,
  templateUrl: './avatar-picker.component.html',
  styleUrls: ['./avatar-picker.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarPickerComponent implements OnInit {
  readonly colors = AVATAR_COLORS;
  readonly patterns = AVATAR_PATTERNS;
  readonly faceSize = 64;
  readonly getFaceUrl = getFaceUrl;

  readonly name = this._auth.currentUser$.value?.name ?? '';
  readonly saved = this._auth.currentUser$.value?.avatar ?? null;
  /** What is shown in the preview. The face is empty until one is chosen. */
  avatar: AvatarType = this.saved ?? {
    color: AVATAR_COLORS[0].value,
    pattern: 'dots',
    face: '',
  };

  search = '';
  /** Those that match the search. */
  titles: AvatarTitleType[] = [];
  isLoading = true;
  isFailed = false;
  isSaving = false;

  private _allTitles: AvatarTitleType[] = [];

  constructor(
    private _auth: AuthService,
    private _snackbar: MatSnackBar,
    private _cdr: ChangeDetectorRef,
    private _dialogRef: MatDialogRef<AvatarPickerComponent>
  ) {}

  get isCustomColor(): boolean {
    return !this.colors.some(({ value }) => value === this.avatar.color);
  }

  get faceName(): string {
    for (const { faces } of this._allTitles) {
      const face = faces.find(({ id }) => id === this.avatar.face);
      if (face) return face.name;
    }
    return '';
  }

  ngOnInit() {
    this.load();
  }

  load() {
    this.isLoading = true;
    this.isFailed = false;
    this._auth.getAvatarFaces().subscribe((res) => {
      this.isLoading = false;
      this.isFailed = res?.status !== 'success' || !res.data?.length;
      if (!this.isFailed) this._allTitles = res.data;
      this.onSearch(this.search);
      this._cdr.markForCheck();
    });
  }

  change(part: Partial<AvatarType>) {
    this.avatar = { ...this.avatar, ...part };
  }

  /** Finds characters by their own name or by their title. */
  onSearch(search: string) {
    this.search = search;
    const text = search.trim().toLowerCase();
    const isMatch = (value: string) => value.toLowerCase().includes(text);
    this.titles = this._allTitles
      .map(({ title, faces }) => ({
        title,
        faces: isMatch(title) ? faces : faces.filter((f) => isMatch(f.name)),
      }))
      .filter(({ faces }) => faces.length);
  }

  trackByTitle(_: number, { title }: AvatarTitleType) {
    return title;
  }

  onSubmit() {
    if (this.avatar.face) this._save(this.avatar);
  }

  onRemoveClick() {
    this._save(null);
  }

  onCancelClick() {
    this._dialogRef.close();
  }

  private _save(avatar: AvatarType | null) {
    if (this.isSaving) return;
    this.isSaving = true;
    this._auth.setAvatar(avatar).subscribe((res) => {
      this.isSaving = false;
      this._cdr.markForCheck();
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
      if (res?.status === 'success') this._dialogRef.close();
    });
  }
}
