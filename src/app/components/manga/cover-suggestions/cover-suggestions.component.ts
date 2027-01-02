import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import {
  CoverSuggestionsType,
  CoverSuggestionType,
} from 'src/app/types/cover-suggestion.type';

/** Larger covers from other sites, searched when an admin asks for them. */
@Component({
  selector: 'app-cover-suggestions',
  standalone: false,
  templateUrl: './cover-suggestions.component.html',
  styleUrls: ['./cover-suggestions.component.scss'],
})
export class CoverSuggestionsComponent implements OnDestroy {
  @Input() mangaId!: number;
  /** Address of the cover in the form. */
  @Input() selectedUrl = '';
  /** Null when the chosen cover was clicked again. */
  @Output() picked = new EventEmitter<CoverSuggestionType | null>();

  isLoading = false;
  result: CoverSuggestionsType | null = null;
  error: string | null = null;

  private _request: Subscription | undefined;

  constructor(private _mangaHttpService: MangaHttpService) {}

  ngOnDestroy() {
    this._request?.unsubscribe();
  }

  onSearch() {
    this._request?.unsubscribe();
    this.isLoading = true;
    this.result = null;
    this.error = null;
    this._request = this._mangaHttpService
      .getCoverSuggestions(this.mangaId)
      .subscribe((res) => {
        this.isLoading = false;
        if (res?.status === 'success') this.result = res.data;
        else
          this.error =
            res?.message || 'The server could not be reached. Try again.';
      });
  }

  onPick(cover: CoverSuggestionType) {
    this.picked.emit(cover.url === this.selectedUrl ? null : cover);
  }

  getLabel({ volume, language }: CoverSuggestionType) {
    return [volume && `Volume ${volume}`, language?.toUpperCase()]
      .filter((el) => el)
      .join(', ');
  }
}
