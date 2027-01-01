import { Location } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl, FormRecord, Validators } from '@angular/forms';
import { MatLegacyDialog as MatDialog } from '@angular/material/legacy-dialog';
import { LegacyPageEvent as PageEvent } from '@angular/material/legacy-paginator';
import { MatLegacySnackBar as MatSnackBar } from '@angular/material/legacy-snack-bar';
import { ActivatedRoute } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { SourceHttpService } from 'src/app/services/http/source-http.service';
import { SourceNewsService } from 'src/app/services/data/source-news.service';
import { ServerResponse } from 'src/app/types/server-response.type';
import {
  FileCheckType,
  FileProblemType,
  QueueDownloadType,
  SourceChapterType,
  SourceDownloadProgress,
  SourceFilterType,
  SourceListOptionsType,
  SourceSeriesDetailType,
  SourceSeriesListItemType,
  SourceSeriesType,
  SourcesInfoType,
  SourceType,
  UnrecoverableChaptersType,
} from 'src/app/types/source.type';
import { useConfirmDialog } from 'src/app/utils/base';

const REFRESH_DELAY = 4000;
const GIGABYTE = 1024 ** 3;
const MAX_LISTED_CHAPTERS = 5;
const LINKS_NOTICE =
  'They are read from the site again, which can take a few minutes. ' +
  'If some are not found, you are asked before those chapters are removed.';
const NO_VALUES: string[] = [];
/** In the order of the page. The address holds the name of the open one. */
const TABS = ['browse', 'library', 'queue'];

type LibraryChoice<T> = { value: string; label: string } & T;

const LIBRARY_SORTS: LibraryChoice<{
  compare: (a: SourceSeriesType, b: SourceSeriesType) => number;
}>[] = [
  {
    value: 'az',
    label: 'Title A-Z',
    compare: (a, b) => a.title.localeCompare(b.title),
  },
  {
    value: 'za',
    label: 'Title Z-A',
    compare: (a, b) => b.title.localeCompare(a.title),
  },
  {
    value: 'size',
    label: 'Largest first',
    compare: (a, b) => b.storedBytes - a.storedBytes,
  },
  {
    value: 'missing',
    label: 'Most chapters to download',
    compare: (a, b) => b.chapters.missing - a.chapters.missing,
  },
  {
    value: 'downloaded',
    label: 'Most chapters downloaded',
    compare: (a, b) => b.chapters.downloaded - a.chapters.downloaded,
  },
  {
    value: 'checked',
    label: 'Checked longest ago',
    compare: (a, b) =>
      new Date(a.lastCheckedAt || 0).getTime() -
      new Date(b.lastCheckedAt || 0).getTime(),
  },
];

const LIBRARY_STATES: LibraryChoice<{
  matches: (series: SourceSeriesType) => boolean;
}>[] = [
  {
    value: 'new',
    label: 'New chapters',
    matches: ({ chapters }) => chapters.new > 0,
  },
  {
    value: 'missing',
    label: 'Chapters to download',
    matches: ({ chapters }) => chapters.missing > 0,
  },
  {
    value: 'complete',
    label: 'Fully downloaded',
    matches: ({ chapters }) =>
      chapters.total > 0 &&
      chapters.downloaded === chapters.total &&
      chapters.missing +
        chapters.queued +
        chapters.failed +
        chapters.incomplete ===
        0,
  },
  {
    value: 'queued',
    label: 'In queue',
    matches: ({ chapters }) => chapters.queued > 0,
  },
  {
    value: 'failed',
    label: 'With errors',
    matches: ({ chapters, lastError }) => chapters.failed > 0 || !!lastError,
  },
  {
    value: 'incomplete',
    label: 'With missing pages',
    matches: ({ chapters }) => chapters.incomplete > 0,
  },
  {
    value: 'empty',
    label: 'Nothing downloaded',
    matches: ({ chapters }) => chapters.downloaded === 0,
  },
];

const LIBRARY_VISIBILITIES: LibraryChoice<{
  matches: (series: SourceSeriesType) => boolean;
}>[] = [
  { value: 'public', label: 'Public', matches: (el) => !el.isPrivate },
  { value: 'private', label: 'Private', matches: (el) => el.isPrivate },
];

/** A chosen filter value, shown while the filters are closed. */
interface ActiveFilter {
  id: string;
  label: string;
  remove: () => void;
}

/** A chapter in the queue, with the series it belongs to. */
interface QueuedChapter {
  series: SourceSeriesType;
  chapter: SourceChapterType;
}

/** A series in the queue or with failed downloads. */
interface QueuedSeries {
  series: SourceSeriesType;
  chapters: SourceChapterType[];
  waiting: number;
  /** Goes first when it is this series' turn. Null while all have to wait. */
  next: SourceChapterType | null;
  /** Why nothing of it can be downloaded now. */
  waitReason: string | null;
}

const isLater = (date: string | null) =>
  !!date && new Date(date).getTime() > Date.now();

const toTime = (date: string) =>
  new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

@Component({
  selector: 'app-manga-sources',
  templateUrl: './manga-sources.component.html',
  styleUrls: ['./manga-sources.component.scss'],
})
export class MangaSourcesComponent implements OnInit, OnDestroy {
  readonly librarySorts = LIBRARY_SORTS;
  readonly libraryStates = LIBRARY_STATES;
  readonly libraryVisibilities = LIBRARY_VISIBILITIES;

  tabIndex = Math.max(
    TABS.indexOf(this._route.snapshot.queryParamMap.get('tab') || ''),
    0
  );

  info: SourcesInfoType | null = null;
  unavailableMessage: string | null = null;

  sourceKey = new FormControl('', { nonNullable: true });
  search = new FormControl('', { nonNullable: true });
  sort = new FormControl('', { nonNullable: true });
  /** Null until loaded. */
  listOptions: SourceListOptionsType | null = null;
  /** Chosen values by filter key. */
  filterValues: { [key: string]: string[] } = {};
  areFiltersOpen = false;

  storageLimit = new FormControl<number | null>(null);
  isEditingLimit = false;
  isSavingLimit = false;

  /** By source key. */
  imagesAtOnce = new FormRecord<FormControl<number | null>>({});
  isEditingImages = false;
  isSavingImages = false;

  list: SourceSeriesListItemType[] | null = null;
  listError: string | null = null;
  count = 0;
  page = 0;
  pageSize = 20;
  isLoadingList = false;

  detail: SourceSeriesDetailType | null = null;
  openedId: string | null = null;
  selectedChapters = new Set<string>();

  library: SourceSeriesType[] = [];
  librarySearch = new FormControl('', { nonNullable: true });
  librarySource = new FormControl('', { nonNullable: true });
  libraryState = new FormControl('', { nonNullable: true });
  libraryVisibility = new FormControl('', { nonNullable: true });
  librarySort = new FormControl('az', { nonNullable: true });
  areLibraryFiltersOpen = false;

  /** Series with waiting chapters, in the order they are downloaded. */
  queue: QueuedSeries[] = [];
  failed: QueuedSeries[] = [];
  /** Series with chapters that lack pages, which are its `chapters`. */
  incomplete: QueuedSeries[] = [];
  active: (QueuedChapter & { progress: SourceDownloadProgress | null }) | null =
    null;
  /** What is downloaded after the active chapter. */
  next: QueuedChapter | null = null;
  /** Series the user opened or closed in the queue, by id. */
  private _openChoices = new Map<number, boolean>();
  /** Series that is open unless the user closed it. */
  private _defaultOpenId: number | null = null;

  /** The running or last check of the downloaded files. */
  fileCheck: FileCheckType | null = null;
  isFileCheckHidden = false;

  /** Ids of series and chapters that have a request running. */
  busy = new Set<string | number>();

  private _refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private _fileCheckTimer: ReturnType<typeof setTimeout> | undefined;
  private _listSub: Subscription | undefined;
  private _detailSub: Subscription | undefined;
  private _optionsSub: Subscription | undefined;
  /** Query of the list that was loaded last, without its page. */
  private _loadedQuery = '';
  private _isDestroyed = false;

  constructor(
    private _http: SourceHttpService,
    private _mangaHttp: MangaHttpService,
    private _sourceNews: SourceNewsService,
    private _route: ActivatedRoute,
    private _location: Location,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar
  ) {}

  ngOnInit() {
    this._http.getSources().subscribe((res) => {
      if (res?.status !== 'success') {
        this.unavailableMessage =
          res?.message ||
          'Sources are not enabled on this server, or it cannot be reached.';
        return;
      }
      this.info = res.data;
      this.sourceKey.setValue(this.info!.sources[0].key);
      this._loadListOptions();
      this.loadList();
      this.refreshLibrary();
      this._loadFileCheck();
    });
  }

  // Without the router, which would scroll to the top
  onTabChange(index: number) {
    this.tabIndex = index;
    this._location.replaceState(
      this._location.path().split('?')[0],
      index > 0 ? `tab=${TABS[index]}` : ''
    );
  }

  ngOnDestroy() {
    this._isDestroyed = true;
    clearTimeout(this._refreshTimer);
    clearTimeout(this._fileCheckTimer);
    this._listSub?.unsubscribe();
    this._detailSub?.unsubscribe();
    this._optionsSub?.unsubscribe();
  }

  /** Whether the source would ignore the sort order and filters now. */
  get areFiltersIgnored() {
    return (
      !!this.listOptions &&
      !this.listOptions.canCombineWithSearch &&
      this.search.value.trim() !== ''
    );
  }

  get activeFilters(): ActiveFilter[] {
    const active: ActiveFilter[] = [];
    this.listOptions?.filters.forEach((filter) => {
      const values = this.filterValues[filter.key] || NO_VALUES;
      values.forEach((value) => {
        const option = filter.options.find((el) => el.value === value);
        active.push({
          id: `${filter.key}:${value}`,
          label: `${filter.label}: ${option?.label || value}`,
          remove: () => {
            this.setFilter(
              filter,
              values.filter((el) => el !== value)
            );
            this.applyFilters();
          },
        });
      });
    });
    return active;
  }

  get activeLibraryFilters(): ActiveFilter[] {
    const source = this.info?.sources.find(
      (el) => el.key === this.librarySource.value
    );
    const state = this._findChoice(LIBRARY_STATES, this.libraryState);
    const visibility = this._findChoice(
      LIBRARY_VISIBILITIES,
      this.libraryVisibility
    );
    return [
      { label: source?.name, control: this.librarySource },
      { label: state?.label, control: this.libraryState },
      { label: visibility?.label, control: this.libraryVisibility },
    ]
      .filter((el) => !!el.label)
      .map(({ label, control }) => ({
        id: label!,
        label: label!,
        remove: () => control.setValue(''),
      }));
  }

  // Arrow functions, because a template gets these without `this`
  clearLibraryFilters = () =>
    this.activeLibraryFilters.forEach((el) => el.remove());

  trackById(_: number, item: { id: string }) {
    return item.id;
  }

  private _findChoice<T>(
    choices: LibraryChoice<T>[],
    control: FormControl<string>
  ) {
    return choices.find((el) => el.value === control.value);
  }

  get shownLibrary() {
    const search = this.librarySearch.value.trim().toLowerCase();
    const source = this.librarySource.value;
    const state = this._findChoice(LIBRARY_STATES, this.libraryState);
    const visibility = this._findChoice(
      LIBRARY_VISIBILITIES,
      this.libraryVisibility
    );
    const sort = this._findChoice(LIBRARY_SORTS, this.librarySort)!;
    return this.library
      .filter(
        (series) =>
          series.title.toLowerCase().includes(search) &&
          (!source || series.sourceKey === source) &&
          (!state || state.matches(series)) &&
          (!visibility || visibility.matches(series))
      )
      .sort(sort.compare);
  }

  /** Most that fits on the server's disk, in GB. */
  get maxStorageLimit() {
    if (!this.info) return 0;
    const bytes = this.info.storedBytes + this.info.freeBytes;
    return Math.floor((bytes / GIGABYTE) * 10) / 10;
  }

  get queueLength() {
    return this.library.reduce((sum, el) => sum + el.chapters.queued, 0);
  }

  get newChapters() {
    return this.library.reduce((sum, el) => sum + el.chapters.new, 0);
  }

  get isStorageFull() {
    return !!this.info && this.info.storedBytes >= this.info.maxStoredBytes;
  }

  /** Set while downloads wait for space on the server's disk. */
  get diskMessage() {
    switch (this.info?.waitReason) {
      case 'low-disk-space':
        return 'The disk is almost full: downloads wait until 1 GB is free.';
      case 'disk-full':
        return 'The disk is full: downloads are tried again in a few minutes.';
      default:
        return null;
    }
  }

  toGigabytes(bytes: number) {
    return (bytes / GIGABYTE).toFixed(2);
  }

  trackByKey(_: number, item: SourceType) {
    return item.key;
  }

  trackByExternalId(_: number, item: { externalId: string }) {
    return item.externalId;
  }

  trackBySeriesId(_: number, item: QueuedSeries) {
    return item.series.id;
  }

  isOpen(id: number) {
    return this._openChoices.get(id) ?? id === this._defaultOpenId;
  }

  onOpenChange(id: number, isOpen: boolean) {
    // Also called when a panel follows isOpen(), which is not a choice
    if (isOpen !== this.isOpen(id)) this._openChoices.set(id, isOpen);
  }

  /** Why a queued chapter is not downloaded yet, if not for its turn. */
  getWaitReason(series: SourceSeriesType, chapter: SourceChapterType) {
    if (isLater(series.pausedUntil))
      return `Source paused until ${toTime(series.pausedUntil!)}`;
    if (isLater(chapter.nextAttemptAt))
      return `Retrying at ${toTime(chapter.nextAttemptAt!)}`;
    return null;
  }

  isCheckDue(series: SourceSeriesType) {
    return !isLater(series.nextCheckAt);
  }

  onSearch() {
    this.page = 0;
    // Loading them can fail along with the list
    if (!this.listOptions) this._loadListOptions();
    this.loadList();
  }

  onSourceChange() {
    this.listOptions = null;
    this.sort.setValue('');
    this.filterValues = {};
    this.onSearch();
  }

  setFilter(filter: SourceFilterType, value: string | string[]) {
    const values = ([] as string[]).concat(value || []);
    if (values.length > 0) this.filterValues[filter.key] = values;
    else delete this.filterValues[filter.key];
    // With several values, wait until the list of options is closed
    if (!filter.isMultiple) this.applyFilters();
  }

  getFilterValue(filter: SourceFilterType) {
    const values = this.filterValues[filter.key] || NO_VALUES;
    return filter.isMultiple ? values : values[0] || '';
  }

  applyFilters() {
    if (JSON.stringify(this._getQuery()) !== this._loadedQuery) this.onSearch();
  }

  clearFilters = () => {
    this.filterValues = {};
    this.applyFilters();
  };

  editStorageLimit() {
    this.storageLimit.setValue(
      Math.round((this.info!.maxStoredBytes / GIGABYTE) * 10) / 10
    );
    this.isEditingLimit = true;
  }

  saveStorageLimit() {
    this.isSavingLimit = true;
    this._http
      .setStorageLimit(Math.round((this.storageLimit.value || 0) * GIGABYTE))
      .subscribe((res) => {
        this.isSavingLimit = false;
        if (this._isDestroyed) return;
        this._notify(res);
        if (res?.status !== 'success') return;
        this.isEditingLimit = false;
        this._refreshInfo();
      });
  }

  editImagesAtOnce() {
    this.info!.sources.forEach((source) =>
      this.imagesAtOnce.setControl(
        source.key,
        new FormControl(source.imagesAtOnce, [
          Validators.required,
          Validators.min(1),
          Validators.max(this.info!.maxImagesAtOnce),
          Validators.pattern(/^\d+$/),
        ])
      )
    );
    this.isEditingImages = true;
  }

  saveImagesAtOnce() {
    if (this.imagesAtOnce.invalid || this.isSavingImages) return;
    this.isSavingImages = true;
    this._http
      .setImagesAtOnce(
        this.imagesAtOnce.getRawValue() as { [sourceKey: string]: number }
      )
      .subscribe((res) => {
        this.isSavingImages = false;
        if (this._isDestroyed) return;
        this._notify(res);
        if (res?.status !== 'success') return;
        this.isEditingImages = false;
        this._refreshInfo();
      });
  }

  onPage(event: PageEvent) {
    this.page = event.pageIndex;
    this.loadList();
  }

  loadList() {
    this._listSub?.unsubscribe();
    this.closeDetail();
    this.isLoadingList = true;
    this.listError = null;
    const query = this._getQuery();
    this._loadedQuery = JSON.stringify(query);
    this._listSub = this._http
      .getSeriesList(this.sourceKey.value, { ...query, page: this.page })
      .subscribe((res) => {
        this.isLoadingList = false;
        if (res?.status !== 'success') {
          this.list = null;
          this.listError = res?.message || 'The list could not be loaded';
          return;
        }
        this.list = res.data.list;
        this.count = res.data.count;
        this.pageSize = res.data.pageSize;
      });
  }

  private _getQuery() {
    const query: { [key: string]: string } = { search: this.search.value };
    if (this.areFiltersIgnored) return query;
    if (this.sort.value) query['sort'] = this.sort.value;
    Object.keys(this.filterValues)
      .sort()
      .forEach((key) => (query[key] = this.filterValues[key].join(',')));
    return query;
  }

  private _loadListOptions() {
    this._optionsSub?.unsubscribe();
    // When this fails, the list fails too and shows the reason
    this._optionsSub = this._http
      .getListOptions(this.sourceKey.value)
      .subscribe((res) => {
        if (res?.status === 'success') this.listOptions = res.data;
      });
  }

  toggleDetail(item: SourceSeriesListItemType) {
    if (this.openedId === item.externalId) {
      this.closeDetail();
      return;
    }
    this.closeDetail();
    this.openedId = item.externalId;
    this._loadDetail();
  }

  closeDetail() {
    this._detailSub?.unsubscribe();
    this.detail = null;
    this.openedId = null;
    this.selectedChapters.clear();
  }

  private _loadDetail() {
    this._detailSub?.unsubscribe();
    this._detailSub = this._http
      .getSeries(this.sourceKey.value, this.openedId!)
      .subscribe((res) => {
        if (res?.status !== 'success') {
          this._notify(res);
          this.closeDetail();
          return;
        }
        this.detail = res.data;
      });
  }

  canDownload(chapter: SourceChapterType) {
    return ['available', 'failed', 'outdated'].includes(chapter.status);
  }

  toggleChapter(chapter: SourceChapterType) {
    if (!this.selectedChapters.delete(chapter.externalId))
      this.selectedChapters.add(chapter.externalId);
  }

  /** Asks before the download replaces pages that an admin uploaded. */
  download(sourceKey: string, externalId: string, chapterIds?: string[]) {
    this._run(
      externalId,
      this._http.download(sourceKey, externalId, chapterIds),
      (res) => {
        if (res?.status !== 'success') return false;
        const { queued, withManualPages }: QueueDownloadType = res.data;
        if (!withManualPages?.length) return false;

        const count = withManualPages.length;
        useConfirmDialog(
          this._dialog,
          {
            title: `Replace the uploaded pages of ${count} chapter${
              count === 1 ? '' : 's'
            }?`,
            desc:
              `Chapters added to the queue: ${queued}. Left out, because they ` +
              `have pages uploaded by an admin: ${this._listTitles(
                withManualPages.map((el) => el.title)
              )}. If you continue, they are downloaded too, and the uploaded ` +
              'pages are deleted.',
          },
          () =>
            this._run(
              externalId,
              this._http.download(
                sourceKey,
                externalId,
                withManualPages.map((el) => el.externalId),
                true
              )
            )
        );
        return true;
      }
    );
  }

  refetchMissingPages(series: SourceSeriesType, chapterIds?: string[]) {
    this._run(
      series.externalId,
      this._http.refetchMissingPages(series.id, chapterIds)
    );
  }

  /** Whether some chapter can get its missing pages from the source. */
  canRefetch(chapters: SourceChapterType[]) {
    return chapters.some((el) => el.status === 'downloaded');
  }

  uploadPage(
    series: SourceSeriesType,
    chapter: SourceChapterType,
    page: number,
    input: HTMLInputElement
  ) {
    const [image] = this._takeFiles(input);
    if (!image) return;
    this._run(
      series.externalId,
      this._http.uploadPage(chapter.id!, page, image)
    );
  }

  /** Uploads images as all pages of a failed chapter, ordered by file name. */
  uploadChapter(
    series: SourceSeriesType,
    chapter: SourceChapterType,
    input: HTMLInputElement
  ) {
    const images = this._takeFiles(input).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    );
    if (images.length === 0) return;
    useConfirmDialog(
      this._dialog,
      {
        title: `Upload ${images.length} page${
          images.length === 1 ? '' : 's'
        } as ${chapter.title}?`,
        desc:
          'They become all pages of the chapter, in the order of their file ' +
          `names. First: ${images[0].name}. ` +
          `Last: ${images[images.length - 1].name}. ` +
          'If an older version of the chapter is here, it is replaced.',
      },
      () =>
        this._run(
          series.externalId,
          this._http.uploadChapter(chapter.id!, images)
        )
    );
  }

  /** Chosen files. Empties the input, so that the same ones can be chosen again. */
  private _takeFiles(input: HTMLInputElement): File[] {
    const files = Array.from(input.files || []);
    input.value = '';
    return files;
  }

  private _listTitles(titles: string[]) {
    const others = titles.length - MAX_LISTED_CHAPTERS;
    return (
      titles.slice(0, MAX_LISTED_CHAPTERS).join(', ') +
      (others > 0 ? ` and ${others} more` : '')
    );
  }

  downloadSelected() {
    this.download(
      this.sourceKey.value,
      this.openedId!,
      Array.from(this.selectedChapters)
    );
    this.selectedChapters.clear();
  }

  retryFailed(item: QueuedSeries) {
    this.download(
      item.series.sourceKey,
      item.series.externalId,
      item.chapters.map((el) => el.externalId)
    );
  }

  removeFromQueue(series: SourceSeriesType, chapterIds?: string[]) {
    this._run(
      series.externalId,
      this._http.removeFromQueue(series.id, chapterIds)
    );
  }

  moveToTop(series: SourceSeriesType) {
    this._run(series.externalId, this._http.moveToTop(series.id));
  }

  checkForUpdates(series: SourceSeriesType) {
    this._run(series.externalId, this._http.checkForUpdates(series.id));
  }

  markSeen(series: SourceSeriesType) {
    this._run(series.externalId, this._http.markSeen(series.id));
  }

  setAutoDownload(series: SourceSeriesType, isAutoDownload: boolean) {
    this._run(
      series.externalId,
      this._http.setAutoDownload(series.id, isAutoDownload)
    );
  }

  get isCheckingFiles() {
    return !!this.fileCheck && !this.fileCheck.finishedAt;
  }

  /** Checks the files of a series, or of the whole library. */
  checkFiles(series?: SourceSeriesType) {
    this._http.startFileCheck(series?.id).subscribe((res) => {
      if (this._isDestroyed) return;
      this._notify(res);
      this._loadFileCheck();
    });
  }

  stopFileCheck() {
    this._http.stopFileCheck().subscribe((res) => {
      if (!this._isDestroyed) this._notify(res);
    });
  }

  private _loadFileCheck() {
    clearTimeout(this._fileCheckTimer);
    const wasRunning = this.isCheckingFiles;
    this._http.getFileCheck().subscribe((res) => {
      if (this._isDestroyed) return;
      if (res?.status === 'success') {
        const isAnother = res.data?.startedAt !== this.fileCheck?.startedAt;
        if (isAnother) this.isFileCheckHidden = false;
        this.fileCheck = res.data;
        // Pages may be marked as missing now
        if ((wasRunning || isAnother) && !this.isCheckingFiles) this.refreshLibrary();
      }
      // Also after a failed request, because the check may still be running
      clearTimeout(this._fileCheckTimer);
      if (!this.isCheckingFiles) return;
      this._fileCheckTimer = setTimeout(
        () => this._loadFileCheck(),
        REFRESH_DELAY
      );
    });
  }

  getFileCheckTarget(check: FileCheckType) {
    if (check.seriesId === null) return 'the whole library';
    return this._getTitle((el) => el.id === check.seriesId);
  }

  getProblemTitle(problem: FileProblemType) {
    return this._getTitle((el) => el.mangaId === problem.mangaId);
  }

  describeProblem(problem: FileProblemType) {
    if (problem.kind === 'unreadable')
      return 'The file could not be read. Check the disk and try again.';
    if (problem.isMarked)
      return `${
        problem.kind === 'missing' ? 'File missing' : 'File damaged'
      }: marked as a missing page`;
    return 'Damaged, but kept because an admin uploaded it';
  }

  private _getTitle(matches: (series: SourceSeriesType) => boolean) {
    return this.library.find(matches)?.title || 'a deleted series';
  }

  /** Changes it at once. Undoing it is offered instead of asking first. */
  setVisibility(series: SourceSeriesType, isPrivate: boolean, canUndo = true) {
    this.busy.add(series.externalId);
    this._mangaHttp
      .setVisibility(series.mangaId!, isPrivate)
      .subscribe((res) => {
        this.busy.delete(series.externalId);
        if (this._isDestroyed) return;
        this.refreshLibrary();
        if (res?.status !== 'success') {
          this._notify(res);
          return;
        }
        if (isPrivate) {
          this._confirmVisibility(series, true, false, canUndo);
          return;
        }
        // The library does not say whether a manga is mature
        this._mangaHttp.getManga(series.mangaId!).subscribe((mangaRes) => {
          const isMature = !!mangaRes?.data?.manga?.isMature;
          this._confirmVisibility(series, false, isMature, canUndo);
        });
      });
  }

  private _confirmVisibility(
    series: SourceSeriesType,
    isPrivate: boolean,
    isMature: boolean,
    canUndo: boolean
  ) {
    if (this._isDestroyed) return;
    let message = `${series.title} is ${isPrivate ? 'private' : 'public'}`;
    if (isMature) message += '. It is mature, so only adults can read it.';
    const snackbar = this._snackbar.open(message, canUndo ? 'Undo' : 'Close', {
      duration: 6000,
    });
    if (!canUndo) return;
    snackbar.onAction().subscribe(() => {
      if (!this._isDestroyed) this.setVisibility(series, !isPrivate, false);
    });
  }

  /** Added by an admin with scrapper settings, not by the downloader. */
  isHandMade(series: SourceSeriesType) {
    return series.sourceKey === 'locator';
  }

  deleteFiles(series: SourceSeriesType) {
    const isHandMade = this.isHandMade(series);
    useConfirmDialog(
      this._dialog,
      {
        title: `Delete the downloaded ${
          isHandMade ? 'files' : 'chapters'
        } of ${series.title}?`,
        desc: isHandMade
          ? `The chapters get their original page links back. ${LINKS_NOTICE}`
          : 'The series stays in the library, so they can be downloaded again.',
      },
      () =>
        this._runDeletion(series, (maxRemoved) =>
          this._http.deleteFiles(series.id, maxRemoved)
        )
    );
  }

  /** Unlinks a manga added by hand, which itself stays. */
  deleteSeries(series: SourceSeriesType) {
    useConfirmDialog(
      this._dialog,
      this.isHandMade(series)
        ? {
            title: `Unlink ${series.title}?`,
            desc:
              'The manga, its scraper settings, likes and visibility stay. ' +
              'Its downloaded files are deleted and it leaves this library. ' +
              `The chapters get their original page links back. ${LINKS_NOTICE}`,
          }
        : {
            title: `Delete ${series.title} completely?`,
            desc: 'This removes the manga, its chapters, likes and reading progress.',
          },
      () =>
        this._runDeletion(series, (maxRemoved) =>
          this._http.deleteSeries(series.id, maxRemoved)
        )
    );
  }

  /** Asks again when the server says that chapters would be lost. */
  private _runDeletion(
    series: SourceSeriesType,
    request: (maxRemoved: number) => Observable<ServerResponse>,
    maxRemoved = 0
  ) {
    this._run(series.externalId, request(maxRemoved), (res) => {
      const lost: UnrecoverableChaptersType | undefined = res?.data;
      if (res?.status === 'success' || !lost?.chapters) return false;

      const count = lost.chapters.length;
      useConfirmDialog(
        this._dialog,
        {
          title: `Remove ${count} chapter${count === 1 ? '' : 's'} of ${
            series.title
          }?`,
          desc:
            'Nothing was changed yet. The original page links could not be ' +
            `found for: ${this._listTitles(lost.chapters)}. ` +
            'If you continue, these chapters are removed for good. If the ' +
            'site is only down for now, cancel and try again later. ' +
            `Reason: ${lost.reason}`,
        },
        () => this._runDeletion(series, request, count)
      );
      return true;
    });
  }

  refreshLibrary() {
    clearTimeout(this._refreshTimer);
    this._http.getLibrary().subscribe((res) => {
      if (this._isDestroyed) return;
      if (res?.status === 'success') {
        const hadQueue = this.queueLength > 0;
        this.library = res.data;
        this._updateQueue();
        this._updateLocalCounts();
        this._sourceNews.count$.next(this.newChapters);
        if (hadQueue && this.queueLength === 0) this._refreshInfo();
        // Shows when the storage gets full
        else if (hadQueue) this._loadInfo();
      }
      clearTimeout(this._refreshTimer);
      if (this.queueLength > 0) {
        this._refreshTimer = setTimeout(
          () => this.refreshLibrary(),
          REFRESH_DELAY
        );
      }
    });
  }

  /** Follows the order of the server: see its `readNextQueued`. */
  private _updateQueue() {
    const getTime = (el: SourceSeriesType) =>
      el.queuedAt ? new Date(el.queuedAt).getTime() : 0;
    const toItem = (
      series: SourceSeriesType,
      chapters: SourceChapterType[]
    ): QueuedSeries => {
      const waiting = chapters.filter((el) => el.status === 'queued');
      const next = waiting.find((el) => !this.getWaitReason(series, el));
      // Without a next one, the first to be tried again says how long it takes
      const soonest = [...waiting].sort(
        (a, b) =>
          new Date(a.nextAttemptAt || 0).getTime() -
          new Date(b.nextAttemptAt || 0).getTime()
      )[0];
      return {
        series,
        chapters,
        waiting: waiting.length,
        next: next || null,
        waitReason:
          next || !soonest ? null : this.getWaitReason(series, soonest),
      };
    };

    this.queue = this.library
      .filter((series) => series.chapters.queued > 0)
      .sort((a, b) => getTime(a) - getTime(b) || a.id - b.id)
      .map((series) =>
        toItem(
          series,
          series.queue.filter((el) => el.status !== 'failed')
        )
      );
    this.failed = this.library
      .filter((series) => series.chapters.failed > 0)
      .map((series) =>
        toItem(
          series,
          series.queue.filter((el) => el.status === 'failed')
        )
      );

    this.incomplete = this.library
      .filter((series) => series.incomplete.length > 0)
      .map((series) => toItem(series, series.incomplete));

    this.active = null;
    this.next = null;
    for (const { series, chapters, next } of this.queue) {
      const chapter = chapters.find((el) => el.status === 'downloading');
      if (chapter) {
        const isCurrent = series.progress?.externalId === chapter.externalId;
        this.active = {
          series,
          chapter,
          progress: isCurrent ? series.progress : null,
        };
      }
      if (!this.next && next) this.next = { series, chapter: next };
    }

    // Between two chapters nothing is active: keep the same series open
    if (this.active) this._defaultOpenId = this.active.series.id;
    else if (!this.queue.some((el) => el.series.id === this._defaultOpenId))
      this._defaultOpenId = this.queue[0]?.series.id ?? null;
  }

  private _loadInfo() {
    this._http.getSources().subscribe((res) => {
      if (res?.status === 'success') this.info = res.data;
    });
  }

  private _refreshInfo() {
    this._loadInfo();
    if (this.openedId) this._loadDetail();
  }

  /** Shows the state of the library in the list without loading it again. */
  private _updateLocalCounts() {
    this.list?.forEach((item) => {
      const series = this.library.find(
        (el) =>
          el.sourceKey === this.sourceKey.value &&
          el.externalId === item.externalId
      );
      item.local = series
        ? { id: series.id, mangaId: series.mangaId, chapters: series.chapters }
        : null;
    });
  }

  /** `handle` returns true when it dealt with the response itself. */
  private _run(
    id: string,
    request: Observable<ServerResponse>,
    handle?: (res: ServerResponse | null) => boolean
  ) {
    this.busy.add(id);
    request.subscribe((res) => {
      this.busy.delete(id);
      if (this._isDestroyed) return;
      if (!handle?.(res)) this._notify(res);
      this._refreshInfo();
      this.refreshLibrary();
    });
  }

  private _notify(res: ServerResponse | null) {
    this._snackbar.open(res?.message || 'Something went wrong', 'Close', {
      duration: 4000,
    });
  }
}
