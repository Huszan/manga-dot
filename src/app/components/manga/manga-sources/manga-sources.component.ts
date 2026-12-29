import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, Subscription } from 'rxjs';
import { SourceHttpService } from 'src/app/services/http/source-http.service';
import { ServerResponse } from 'src/app/types/server-response.type';
import {
  CONTENT_RATINGS,
  SourceChapterType,
  SourceSeriesDetailType,
  SourceSeriesListItemType,
  SourceSeriesType,
  SourcesInfoType,
} from 'src/app/types/source.type';
import { useConfirmDialog } from 'src/app/utils/base';

const REFRESH_DELAY = 4000;

@Component({
  selector: 'app-manga-sources',
  templateUrl: './manga-sources.component.html',
  styleUrls: ['./manga-sources.component.scss'],
})
export class MangaSourcesComponent implements OnInit, OnDestroy {
  readonly allRatings = CONTENT_RATINGS;

  info: SourcesInfoType | null = null;
  unavailableMessage: string | null = null;

  sourceKey = new FormControl('', { nonNullable: true });
  search = new FormControl('', { nonNullable: true });
  ratings = new FormControl<string[]>([], { nonNullable: true });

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
  /** Ids of series and chapters that have a request running. */
  busy = new Set<string | number>();

  private _refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private _listSub: Subscription | undefined;
  private _detailSub: Subscription | undefined;
  private _isDestroyed = false;

  constructor(
    private _http: SourceHttpService,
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
      this.loadList();
      this.refreshLibrary();
    });
  }

  ngOnDestroy() {
    this._isDestroyed = true;
    clearTimeout(this._refreshTimer);
    this._listSub?.unsubscribe();
    this._detailSub?.unsubscribe();
  }

  get hasRatings() {
    return !!this.info?.sources.find((el) => el.key === this.sourceKey.value)
      ?.hasRatings;
  }

  get queued() {
    return this.library.filter((series) => series.queue.length > 0);
  }

  get queueLength() {
    return this.library.reduce((sum, el) => sum + el.chapters.queued, 0);
  }

  get isStorageFull() {
    return !!this.info && this.info.storedBytes >= this.info.maxStoredBytes;
  }

  toGigabytes(bytes: number) {
    return (bytes / 1024 ** 3).toFixed(2);
  }

  trackByExternalId(_: number, item: { externalId: string }) {
    return item.externalId;
  }

  onSearch() {
    this.page = 0;
    this.loadList();
  }

  onSourceChange() {
    this.ratings.setValue([]);
    this.onSearch();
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
    this._listSub = this._http
      .getSeriesList(this.sourceKey.value, {
        search: this.search.value,
        page: this.page,
        rating: this.ratings.value.join(','),
      })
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

  download(sourceKey: string, externalId: string, chapterIds?: string[]) {
    this._run(
      externalId,
      this._http.download(sourceKey, externalId, chapterIds)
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

  checkForUpdates(series: SourceSeriesType) {
    this._run(series.externalId, this._http.checkForUpdates(series.id));
  }

  deleteFiles(series: SourceSeriesType) {
    useConfirmDialog(
      this._dialog,
      {
        title: `Delete the downloaded chapters of ${series.title}?`,
        desc: 'The series stays in the library, so they can be downloaded again.',
      },
      () => this._run(series.externalId, this._http.deleteFiles(series.id))
    );
  }

  deleteSeries(series: SourceSeriesType) {
    useConfirmDialog(
      this._dialog,
      {
        title: `Delete ${series.title} completely?`,
        desc: 'This removes the manga, its chapters, likes and reading progress.',
      },
      () => this._run(series.externalId, this._http.deleteSeries(series.id))
    );
  }

  refreshLibrary() {
    clearTimeout(this._refreshTimer);
    this._http.getLibrary().subscribe((res) => {
      if (this._isDestroyed) return;
      if (res?.status === 'success') {
        const hadQueue = this.queueLength > 0;
        this.library = res.data;
        this._updateLocalCounts();
        if (hadQueue && this.queueLength === 0) this._refreshInfo();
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

  private _refreshInfo() {
    this._http.getSources().subscribe((res) => {
      if (res?.status === 'success') this.info = res.data;
    });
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

  private _run(id: string, request: Observable<ServerResponse>) {
    this.busy.add(id);
    request.subscribe((res) => {
      this.busy.delete(id);
      if (this._isDestroyed) return;
      this._notify(res);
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
