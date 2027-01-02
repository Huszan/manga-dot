import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { Component, ElementRef, OnDestroy } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { MatChipInputEvent } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute } from '@angular/router';
import { Observable, of, Subscription, switchMap, tap } from 'rxjs';
import { MangaService } from '../../../services/data/manga.service';
import { MangaHttpService } from '../../../services/http/manga-http.service';
import { ScrapperHttpServiceService } from 'src/app/services/http/scrapper-http-service.service';
import {
  SessionStoreService,
  StoreItem,
} from 'src/app/services/session-store.service';
import { ChapterType } from 'src/app/types/chapter.type';
import { CoverSuggestionType } from 'src/app/types/cover-suggestion.type';
import { HtmlLocateType } from 'src/app/types/html-locate.type';
import { MangaType } from 'src/app/types/manga.type';
import { ScrapMangaType } from 'src/app/types/scrap-manga.type';
import { ScrapperPreviewType } from 'src/app/types/scrapper-preview.type';
import { ServerResponse } from 'src/app/types/server-response.type';
import { useConfirmDialog } from 'src/app/utils/base';
import { exportJsonFile, importJsonFile } from 'src/app/utils/fm.utils';

const ABSOLUTE_URL = /^\s*https?:\/\/\S+\s*$/i;

type TextArray = FormArray<FormControl<string>>;
/** `auto` lets the backend decide. Null would leave the select empty. */
type AgeLimit = 'auto' | 'adults' | 'everyone';
type LocateKey = 'chapterNames' | 'chapterUrls' | 'pages';

const text = (value = '') =>
  new FormControl(value, {
    nonNullable: true,
    validators: Validators.required,
  });

const url = (value = '') =>
  new FormControl(value, {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(ABSOLUTE_URL)],
  });

const locate = (lookedType: string, lookedAttr: string) => ({
  positions: new FormArray([text()]) as TextArray,
  lookedType: text(lookedType),
  lookedAttr: text(lookedAttr),
});

const toAgeLimit = (isMatureOverride?: boolean | null): AgeLimit => {
  if (typeof isMatureOverride !== 'boolean') return 'auto';
  return isMatureOverride ? 'adults' : 'everyone';
};

const trimAll = (array: TextArray) =>
  array.getRawValue().map((value) => value.trim());

/** Adds a manga, or edits the one whose id is in the route. */
@Component({
  selector: 'app-manga-form',
  standalone: false,
  templateUrl: './manga-form.component.html',
  styleUrls: ['./manga-form.component.scss'],
})
export class MangaFormComponent implements OnDestroy {
  /** The tags of the site, and others that the manga already has. */
  availableTags: string[] = [];
  readonly separatorKeyCodes = [ENTER, COMMA] as const;
  /** Names of manga can contain commas. */
  readonly altNameKeyCodes = [ENTER] as const;
  readonly shownChapters = 5;
  readonly shownPages = 6;

  form = new FormGroup({
    name: text(),
    altNames: new FormControl<string[]>([], { nonNullable: true }),
    picture: url(),
    authors: new FormControl<string[]>([], { nonNullable: true }),
    tags: new FormControl<string[]>([], { nonNullable: true }),
    description: text(),
    ageLimit: new FormControl<AgeLimit>('auto', { nonNullable: true }),
    scrapper: new FormGroup({
      beforeUrl: new FormControl('', { nonNullable: true }),
      chapterNames: new FormGroup({
        ...locate('a', 'content'),
        urls: new FormArray([url()]) as TextArray,
      }),
      chapterUrls: new FormGroup({
        ...locate('a', 'href'),
        urls: new FormArray([url()]) as TextArray,
      }),
      pages: new FormGroup(locate('img', 'src')),
    }),
  });

  running: 'preview' | 'chapters' | 'submit' | null = null;
  error: string | null = null;

  preview: ScrapperPreviewType | null = null;
  /** The settings were changed after `preview` was made. */
  isPreviewOutdated = false;
  failedImages = new Set<string>();
  hasCoverFailed = false;
  hasStoredCoverFailed = false;
  /** Size of the cover that is shown, such as "512 × 768". */
  coverSize = '';
  /** The suggestion that was used last. */
  pickedCover: CoverSuggestionType | null = null;

  chapters: ChapterType[] | null = null;
  skippedChapters: string[] = [];
  saved: { id: number; name: string } | null = null;

  isEdit = false;
  /** The manga being edited, as it is stored. */
  manga: MangaType | null = null;
  loadError: string | null = null;

  private _savedSettings = '';
  private _request: Subscription | undefined;
  private _subs = new Subscription();

  constructor(
    private _scrapperHttpService: ScrapperHttpServiceService,
    private _mangaHttpService: MangaHttpService,
    private _mangaService: MangaService,
    private _sessionStoreService: SessionStoreService,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar,
    private _route: ActivatedRoute,
    private _host: ElementRef<HTMLElement>
  ) {
    this._subs.add(
      this.scrapper.valueChanges.subscribe(() => this._onSettingsChange())
    );
    this._subs.add(
      this.form.controls.picture.valueChanges.subscribe(
        () => (this.hasCoverFailed = false)
      )
    );
    this._subs.add(
      this.form.valueChanges.subscribe(() => {
        this.error = null;
        // Only a new manga is kept as a draft
        if (this.isEdit) return;
        _sessionStoreService.setItem(StoreItem.MANGA_FORM_DATA, this.formData);
      })
    );
    this._subs.add(
      _mangaHttpService
        .getTags()
        .subscribe((tags) => this._addTags(tags?.map((el) => el.name) ?? []))
    );
    this._subs.add(
      this._route.paramMap.subscribe((params) => {
        const id = params.get('id');
        this.isEdit = id !== null;
        if (this.isEdit) {
          this._loadManga(Number(id));
          return;
        }
        const draft = _sessionStoreService.getItem(StoreItem.MANGA_FORM_DATA);
        if (draft) this._fill(draft);
      })
    );
  }

  ngOnDestroy() {
    this._request?.unsubscribe();
    this._subs.unsubscribe();
  }

  get scrapper() {
    return this.form.controls.scrapper;
  }

  get hasCover() {
    const { picture } = this.form.controls;
    return picture.valid && !this.hasCoverFailed;
  }

  /** Some sites do not let others show their images, so ours come first. */
  get coverUrl(): string {
    const url = this.form.controls.picture.value.trim();
    if (url === this.pickedCover?.url) return this.pickedCover.previewUrl;
    if (this._isStoredCoverShown) return this.manga!.imagePath!;
    return url;
  }

  private get _isStoredCoverShown() {
    return (
      !!this.manga?.imagePath &&
      !this.hasStoredCoverFailed &&
      this.form.controls.picture.value.trim() === this.manga.pic
    );
  }

  get isPreviewSuccessful() {
    return (
      !!this.preview &&
      !this.isPreviewOutdated &&
      !!this.preview.pages?.items.length &&
      this.preview.chapterNames.items.length > 0 &&
      !this.hasCountMismatch
    );
  }

  /** Names and links are paired by position, so there must be as many. */
  get hasCountMismatch() {
    if (!this.preview) return false;
    const names = this.preview.chapterNames.items.length;
    const links = this.preview.chapterUrls.items.length;
    return names > 0 && links > 0 && names !== links;
  }

  get previewRows() {
    if (!this.preview) return [];
    const { chapterNames, chapterUrls } = this.preview;
    const length = Math.max(
      chapterNames.items.length,
      chapterUrls.items.length
    );
    return Array.from(
      { length: Math.min(length, this.shownChapters) },
      (_, i) => ({ name: chapterNames.items[i], url: chapterUrls.items[i] })
    );
  }

  get pageCount() {
    return (this.chapters || []).reduce((sum, el) => sum + el.pages.length, 0);
  }

  /** Chapters downloaded from a source are not replaced by saving. */
  get hasSourceChapters() {
    return !!this.manga?.source;
  }

  /** A manga from a source that does not use the scrapper has no settings. */
  get hasScrapper() {
    return !this.hasSourceChapters || !!this.manga?.scrapManga;
  }

  get haveSettingsChanged() {
    return !this.isEdit || this._settings !== this._savedSettings;
  }

  /** Changed settings can be saved only once they are known to work. */
  get canSubmit() {
    return (
      !!this.chapters ||
      !this.haveSettingsChanged ||
      (this.hasSourceChapters && this.isPreviewSuccessful)
    );
  }

  get ageLimitHint(): string {
    if (this.form.controls.ageLimit.value !== 'auto')
      return 'Stays like this when the content rating changes';
    if (this.manga?.isMatureOverride === null)
      return this.manga.isMature
        ? 'Now only for adults, based on the source'
        : 'Now without an age limit';
    return 'Depends on the content rating from the source';
  }

  /** What to do next, shown next to the buttons. */
  get status(): string {
    if (this.running === 'preview') return 'Checking the first chapter…';
    if (this.running === 'chapters') {
      const count = this.isPreviewOutdated
        ? 0
        : this.preview?.chapterNames.items.length;
      return `Loading the pages of ${
        count ? count + ' chapters' : 'every chapter'
      }. This can take a few minutes…`;
    }
    if (this.running === 'submit') return this.isEdit ? 'Saving…' : 'Adding the manga…';
    if (this.chapters) {
      if (this.isEdit)
        return `${this.chapters.length} chapters are ready. Save to replace the current ones.`;
      return this.form.valid
        ? `${this.chapters.length} chapters are ready. Add the manga to save it.`
        : `${this.chapters.length} chapters are ready. Fill in the details to add the manga.`;
    }
    if (this.isPreviewSuccessful) {
      if (this.hasSourceChapters) return 'The settings work.';
      return this.haveSettingsChanged
        ? 'The settings work. Load all chapters to continue.'
        : 'The settings work. Load all chapters to replace the current ones.';
    }
    if (this.preview && this.isPreviewOutdated)
      return 'The settings have changed. Check them again.';
    if (this.preview) return 'Fix the settings marked in red, then check again.';
    if (this.isEdit) {
      return this.haveSettingsChanged
        ? 'The settings have changed. Check them before saving.'
        : 'Details can be saved without loading the chapters again.';
    }
    return 'Fill in the scrapper settings, then check them on one chapter.';
  }

  /** Describes in one line what a locator reads. */
  getSelector(key: LocateKey) {
    const { positions, lookedType, lookedAttr } =
      this.scrapper.controls[key].getRawValue();
    const attribute = lookedAttr === 'content' ? 'text' : lookedAttr;
    return `${positions[0] || '…'} > ${lookedType || '…'} → ${
      attribute || '…'
    }`;
  }

  addEntry(array: TextArray, isUrl: boolean) {
    array.push(isUrl ? url() : text());
  }

  copyNameUrls() {
    this._setArray(
      this.scrapper.controls.chapterUrls.controls.urls,
      this.scrapper.controls.chapterNames.controls.urls.getRawValue(),
      true
    );
  }

  onCoverLoad(image: HTMLImageElement) {
    // The preview of a suggestion is smaller than the cover itself
    const isPicked =
      this.form.controls.picture.value.trim() === this.pickedCover?.url;
    const { width, height } = isPicked
      ? this.pickedCover!
      : { width: image.naturalWidth, height: image.naturalHeight };
    this.coverSize = `${width} × ${height}`;
  }

  onCoverError() {
    if (this._isStoredCoverShown) this.hasStoredCoverFailed = true;
    else this.hasCoverFailed = true;
  }

  /** With null, goes back to the saved cover. */
  onCoverPicked(cover: CoverSuggestionType | null) {
    this.pickedCover = cover;
    this.form.controls.picture.setValue(cover?.url ?? this.manga?.pic ?? '');
  }

  /** The server has saved it already. Other changes in the form are kept. */
  onSavedCoverUsed(imagePath: string) {
    this.manga = { ...this.manga!, imagePath };
    this.hasStoredCoverFailed = false;
    this.onCoverPicked(null);
    this._forgetOpened(this.manga.id!);
  }

  addAltName(event: MatChipInputEvent) {
    const { altNames } = this.form.controls;
    const name = event.value.trim();
    if (name) altNames.setValue([...new Set([...altNames.value, name])]);
    event.chipInput.clear();
  }

  removeAltName(name: string) {
    const { altNames } = this.form.controls;
    altNames.setValue(altNames.value.filter((el) => el !== name));
  }

  addAuthor(event: MatChipInputEvent) {
    const { authors } = this.form.controls;
    const names = event.value
      .split(',')
      .map((name) => name.trim())
      .filter((name) => name);
    if (names.length > 0)
      authors.setValue(Array.from(new Set([...authors.value, ...names])));
    event.chipInput.clear();
  }

  removeAuthor(name: string) {
    const { authors } = this.form.controls;
    authors.setValue(authors.value.filter((el) => el !== name));
  }

  onPreview() {
    if (!this._validate(this.scrapper)) return;
    this._start('preview');
    this.failedImages.clear();
    this._request = this._scrapperHttpService
      .preview(this.formData)
      .subscribe((res) => {
        this.running = null;
        if (res?.status !== 'success') {
          this.preview = null;
          this._fail(res);
          return;
        }
        this.preview = res.data;
        this.isPreviewOutdated = false;
        this._scrollTo('.message.error, .preview');
      });
  }

  onLoadChapters() {
    if (!this._validate(this.scrapper)) return;
    this._start('chapters');
    this.chapters = null;
    this._request = this._scrapperHttpService
      .scrapManga(this.formData)
      .subscribe((res) => {
        this.running = null;
        if (res?.status !== 'success') {
          this._fail(res);
          return;
        }
        this.chapters = res.data.chapters;
        this.skippedChapters = res.data.skippedChapters || [];
        this._scrollTo('.chapters');
      });
  }

  onSubmit() {
    if (!this.canSubmit || !this._validateForSubmit()) return;
    this._start('submit');
    // Details may have been edited since the chapters were loaded
    const manga = this.formData;
    if (this.chapters) {
      manga.chapters = this.chapters;
      manga.chapterCount = this.chapters.length;
    }
    // The server keeps what it does not receive
    if (!this.haveSettingsChanged) delete manga.scrapManga;

    const request = this.isEdit
      ? this._saveAgeLimit(manga.id!).pipe(
          switchMap((res) =>
            res?.status !== 'success'
              ? of(res)
              : this._mangaHttpService.updateManga(manga)
          )
        )
      : this._mangaHttpService.postManga(manga);
    this._request = request.subscribe((res) => {
      if (res?.status !== 'success') {
        this.running = null;
        this._fail(res);
        return;
      }
      const saved = { id: manga.id ?? res.data.id, name: manga.name };
      this._forgetOpened(saved.id);
      if (this.isEdit) {
        // Saving can create new settings, whose ids are needed next time
        this._loadManga(saved.id, saved);
        return;
      }
      // A new manga needs an id before its age limit can be set
      this._request = this._saveAgeLimit(saved.id).subscribe((ageRes) => {
        this._reset();
        this._showSaved(saved);
        if (ageRes?.status !== 'success')
          this._snackbar.open(
            'The manga was added, but without its age limit. Edit it to try again.',
            'Close'
          );
      });
    });
  }

  /** Succeeds without a request when there is nothing to change. */
  private _saveAgeLimit(id: number): Observable<ServerResponse> {
    const isMatureOverride = this._isMatureOverride;
    if (isMatureOverride === (this.manga?.isMatureOverride ?? null))
      return of({ status: 'success' });
    return this._mangaHttpService.setMaturity(id, isMatureOverride).pipe(
      tap((res) => {
        if (res?.status !== 'success') return;
        // Saving the rest can still fail
        if (this.manga) this.manga = { ...this.manga, ...res.data };
        this._forgetOpened(id);
      })
    );
  }

  /** The manga page keeps the last manga, which would lack the changes. */
  private _forgetOpened(id: number) {
    if (this._mangaService.selectedManga$.value?.id === id)
      this._mangaService.selectedManga$.next(null);
  }

  onCancel() {
    this._request?.unsubscribe();
    this.running = null;
  }

  onReset() {
    useConfirmDialog(
      this._dialog,
      {
        title: this.isEdit ? 'Undo all changes?' : 'Reset the form?',
        desc: this.isEdit
          ? 'The form goes back to what was last saved.'
          : 'Everything entered here is removed. Export it first to keep it.',
      },
      () => this._reset()
    );
  }

  onImport(event: Event) {
    importJsonFile(event, (data: MangaType | null) => {
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        this._snackbar.open('This file is not a manga export', 'Close');
        return;
      }
      this._fill(data);
      this.saved = null;
      this._snackbar.open('Data imported', 'Close', { duration: 4000 });
    });
    // Lets the same file be picked again
    (event.target as HTMLInputElement).value = '';
  }

  onExport() {
    exportJsonFile(this.formData, 'manga-data');
  }

  get formData(): MangaType {
    const { name, altNames, picture, authors, tags, description } =
      this.form.getRawValue();
    return {
      id: this.manga?.id,
      name: name.trim(),
      // An empty list would keep the source from filling in unknown names
      altNames: altNames.length || this.manga?.altNames ? altNames : undefined,
      pic: picture.trim(),
      authors,
      tags,
      description: description.trim(),
      likes: [],
      lastUpdateDate: new Date(),
      addedDate: this.manga?.addedDate || new Date(),
      chapterCount: this.manga?.chapterCount || 0,
      viewCount: this.manga?.viewCount || 0,
      isMatureOverride: this._isMatureOverride,
      scrapManga: this._scrapManga,
    };
  }

  private get _isMatureOverride(): boolean | null {
    const ageLimit = this.form.controls.ageLimit.value;
    return ageLimit === 'auto' ? null : ageLimit === 'adults';
  }

  private get _scrapManga(): ScrapMangaType {
    const { beforeUrl, chapterNames, chapterUrls } = this.scrapper.controls;
    return {
      id: this.manga?.scrapManga?.id,
      beforeUrl: beforeUrl.value.trim(),
      htmlLocateList: [
        this._getLocate('chapterNames', trimAll(chapterNames.controls.urls)),
        this._getLocate('chapterUrls', trimAll(chapterUrls.controls.urls)),
        // The scrapper uses the links of the chapters instead of addresses
        this._getLocate('pages', []),
      ],
    };
  }

  private get _settings() {
    return JSON.stringify(this._scrapManga);
  }

  private _getLocate(entityName: LocateKey, urls: string[]): HtmlLocateType {
    const { positions, lookedType, lookedAttr } =
      this.scrapper.controls[entityName].controls;
    return {
      // Without its id, a saved locator would be stored a second time
      id: this.manga?.scrapManga?.htmlLocateList.find(
        (el) => el.entityName === entityName
      )?.id,
      entityName,
      positions: trimAll(positions),
      lookedType: lookedType.value.trim(),
      lookedAttr: lookedAttr.value.trim(),
      urls,
    };
  }

  private _loadManga(id: number, saved?: { id: number; name: string }) {
    this._request?.unsubscribe();
    if (!saved) this.manga = null;
    this.loadError = null;
    if (!Number.isInteger(id) || id < 1) {
      this.loadError = 'Manga not found';
      return;
    }
    this._request = this._mangaHttpService
      .getManga(id, { relations: { scrapManga: true } })
      .subscribe((res) => {
        this.running = null;
        if (res?.status !== 'success') {
          this.manga = null;
          this.loadError = res?.message || 'The server could not be reached.';
          return;
        }
        this.manga = res.data.manga;
        this.hasStoredCoverFailed = false;
        this.pickedCover = null;
        this._reset();
        if (saved) this._showSaved(saved);
      });
  }

  private _showSaved(saved: { id: number; name: string }) {
    this.saved = saved;
    this._scrollTo('.page-header');
  }

  /** Without an option, a selected tag would be lost on the next change. */
  private _addTags(tags: string[]) {
    this.availableTags = [...new Set([...this.availableTags, ...tags])].sort(
      (a, b) => a.localeCompare(b)
    );
  }

  private _fill(data: Partial<MangaType>) {
    this._addTags(data.tags || []);
    this.form.patchValue({
      name: data.name || '',
      altNames: data.altNames || [],
      picture: data.pic || '',
      authors: data.authors || [],
      tags: data.tags || [],
      description: data.description || '',
    });
    // Exports from before the age limit existed say nothing about it
    if (data.isMatureOverride !== undefined)
      this.form.controls.ageLimit.setValue(toAgeLimit(data.isMatureOverride));
    this.scrapper.controls.beforeUrl.setValue(data.scrapManga?.beforeUrl || '');

    const list = data.scrapManga?.htmlLocateList || [];
    (['chapterNames', 'chapterUrls', 'pages'] as const).forEach((key) => {
      const saved = list.find((el) => el.entityName === key);
      if (!saved) return;
      const { controls } = this.scrapper.controls[key];
      controls.lookedType.setValue(saved.lookedType || '');
      controls.lookedAttr.setValue(saved.lookedAttr || '');
      this._setArray(controls.positions, saved.positions, false);
      if ('urls' in controls) this._setArray(controls.urls, saved.urls, true);
    });
  }

  private _setArray(
    array: TextArray,
    values: string[] | undefined,
    isUrl: boolean
  ) {
    array.clear();
    (values?.length ? values : ['']).forEach((value) =>
      array.push(isUrl ? url(value) : text(value))
    );
  }

  /** Empties the form, or goes back to the saved manga when editing. */
  private _reset() {
    this._request?.unsubscribe();
    const { chapterNames, chapterUrls, pages } = this.scrapper.controls;
    [chapterNames, chapterUrls].forEach(({ controls }) => {
      this._setArray(controls.positions, [], false);
      this._setArray(controls.urls, [], true);
    });
    this._setArray(pages.controls.positions, [], false);
    this.form.reset();
    if (this.manga) {
      this._fill(this.manga);
      this._savedSettings = this._settings;
    }

    this.running = null;
    this.error = null;
    this.preview = null;
    this.chapters = null;
    this.skippedChapters = [];
    this.saved = null;
    if (!this.isEdit)
      this._sessionStoreService.removeItem(StoreItem.MANGA_FORM_DATA);
  }

  /** Results no longer match the settings, so they must not be saved. */
  private _onSettingsChange() {
    if (this.running === 'preview' || this.running === 'chapters')
      this.onCancel();
    this.isPreviewOutdated = !!this.preview;
    this.chapters = null;
    this.skippedChapters = [];
  }

  private _start(step: 'preview' | 'chapters' | 'submit') {
    this._request?.unsubscribe();
    this.running = step;
    this.error = null;
    this.saved = null;
  }

  private _fail(res: ServerResponse | null) {
    this.error = res?.message || 'The server could not be reached. Try again.';
  }

  /** Unchanged settings are not sent, so they may be missing. */
  private _validateForSubmit(): boolean {
    if (this.haveSettingsChanged) return this._validate(this.form);
    const { name, picture, description } = this.form.controls;
    return this._validate(name, picture, description);
  }

  private _validate(...controls: AbstractControl[]): boolean {
    if (controls.every((el) => el.valid)) return true;
    controls.forEach((el) => el.markAllAsTouched());
    this.error = 'Some fields are empty or incorrect. They are marked in red.';
    this._scrollTo('.mat-form-field.ng-invalid.ng-touched');
    return false;
  }

  /** Waits for the view to update, then shows the first match. */
  private _scrollTo(selector: string) {
    setTimeout(() =>
      this._host.nativeElement
        .querySelector(selector)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    );
  }
}
