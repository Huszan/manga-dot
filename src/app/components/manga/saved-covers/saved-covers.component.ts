import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, Subscription } from 'rxjs';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { SavedCoverType } from 'src/app/types/cover-suggestion.type';
import { ServerResponse } from 'src/app/types/server-response.type';
import { useConfirmDialog } from 'src/app/utils/base';
import { getSmallCoverUrl } from 'src/app/utils/cover';

/** Covers that are saved for a manga. Changes are made at once. */
@Component({
  selector: 'app-saved-covers',
  standalone: false,
  templateUrl: './saved-covers.component.html',
  styleUrls: ['./saved-covers.component.scss'],
})
export class SavedCoversComponent implements OnChanges, OnDestroy {
  @Input() mangaId!: number;
  /** The cover in use. The list is loaded again when it changes. */
  @Input() imagePath?: string;
  /** Address of the cover that is used now. */
  @Output() changed = new EventEmitter<string>();

  covers: SavedCoverType[] = [];
  isBusy = false;
  error: string | null = null;

  private _request: Subscription | undefined;

  constructor(
    private _mangaHttpService: MangaHttpService,
    private _dialog: MatDialog
  ) {}

  ngOnChanges() {
    this._send(this._mangaHttpService.getCovers(this.mangaId));
  }

  ngOnDestroy() {
    this._request?.unsubscribe();
  }

  onUse(cover: SavedCoverType) {
    if (cover.isCurrent) return;
    this._send(
      this._mangaHttpService.useCover(this.mangaId, cover.key),
      () => {
        const current = this.covers.find((el) => el.isCurrent);
        if (current) this.changed.emit(current.url);
      }
    );
  }

  onRemove(cover: SavedCoverType) {
    useConfirmDialog(
      this._dialog,
      {
        title: 'Remove this cover?',
        desc: 'Its file is deleted from the server. This cannot be undone.',
      },
      () =>
        this._send(this._mangaHttpService.removeCover(this.mangaId, cover.key))
    );
  }

  getPreviewUrl = (cover: SavedCoverType) => getSmallCoverUrl(cover.url, 130);

  trackByKey = (_: number, cover: SavedCoverType) => cover.key;

  /** All of these requests answer with the list of covers. */
  private _send(request: Observable<ServerResponse>, onSuccess?: () => void) {
    this._request?.unsubscribe();
    this.isBusy = true;
    this.error = null;
    this._request = request.subscribe((res) => {
      this.isBusy = false;
      if (res?.status !== 'success') {
        this.error =
          res?.message || 'The server could not be reached. Try again.';
        return;
      }
      this.covers = res.data.covers;
      onSuccess?.();
    });
  }
}
