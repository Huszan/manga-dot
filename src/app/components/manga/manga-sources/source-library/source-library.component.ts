import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  TemplateRef,
  ViewChild,
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { merge, Subscription } from 'rxjs';
import { SourceHttpService } from 'src/app/services/http/source-http.service';
import { CoverReplacementType } from 'src/app/types/cover-suggestion.type';
import { ServerResponse } from 'src/app/types/server-response.type';
import {
  BulkActionType,
  SourceSeriesType,
  SourceType,
  UpdateCheckType,
} from 'src/app/types/source.type';
import { useConfirmDialog } from 'src/app/utils/base';
import { getSmallCoverUrl } from 'src/app/utils/cover';

const REFRESH_DELAY = 4000;
const GIGABYTE = 1024 ** 3;
const MAX_LISTED_TITLES = 6;
const COVER_WIDTH = 40;

/** Something to do with one series, which the sources page takes care of. */
export interface LibraryAction {
  action:
    | 'download'
    | 'refetch'
    | 'seen'
    | 'check'
    | 'auto-download'
    | 'visibility'
    | 'verify'
    | 'delete-files'
    | 'delete';
  series: SourceSeriesType;
}

type Matches = (series: SourceSeriesType) => boolean;

/** Whether some chapter can get its missing pages from the source. */
const canRefetch: Matches = ({ incomplete }) =>
  incomplete.some((el) => el.status === 'downloaded');

const STATES: { value: string; label: string; matches: Matches }[] = [
  { value: '', label: 'All', matches: () => true },
  {
    value: 'missing',
    label: 'To download',
    matches: ({ chapters }) => chapters.missing > 0,
  },
  {
    value: 'new',
    label: 'New chapters',
    matches: ({ chapters }) => chapters.new > 0,
  },
  {
    value: 'check-failed',
    label: 'Check failed',
    matches: ({ lastError }) => !!lastError,
  },
  {
    value: 'incomplete',
    label: 'Missing pages',
    matches: ({ chapters }) => chapters.incomplete > 0,
  },
  {
    value: 'failed',
    label: 'Failed downloads',
    matches: ({ chapters }) => chapters.failed > 0,
  },
  {
    value: 'queued',
    label: 'In queue',
    matches: ({ chapters }) => chapters.queued > 0,
  },
  {
    value: 'small-cover',
    label: 'Small cover',
    matches: ({ isCoverSmall }) => isCoverSmall,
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
    value: 'empty',
    label: 'Nothing downloaded',
    matches: ({ chapters }) => chapters.downloaded === 0,
  },
];

const SORTS: {
  value: string;
  label: string;
  compare: (a: SourceSeriesType, b: SourceSeriesType) => number;
}[] = [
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

/** Series that need the same thing, with one button for all of them. */
interface LibraryTask {
  id: 'check' | 'download-new' | 'refetch' | 'covers';
  title: string;
  titles: string;
  button: string;
  isError: boolean;
  /** Shows only these series. */
  state: string;
  ids: number[];
}

const sum = (
  list: SourceSeriesType[],
  count: (series: SourceSeriesType) => number
) => list.reduce((total, el) => total + count(el), 0);

const countOf = (count: number, one: string, many = one + 's') =>
  `${count} ${count === 1 ? one : many}`;

/** The library of the sources page: finding series and changing many at once. */
@Component({
  selector: 'app-source-library',
  standalone: false,
  templateUrl: './source-library.component.html',
  styleUrls: ['./source-library.component.scss'],
})
export class SourceLibraryComponent implements OnInit, OnChanges, OnDestroy {
  @Input() library: SourceSeriesType[] = [];
  @Input() sources: SourceType[] = [];
  /** Ids of series that have a request running. */
  @Input() busy = new Set<string | number>();
  @Input() isCheckingFiles = false;

  @Output() rowAction = new EventEmitter<LibraryAction>();
  @Output() verifyAll = new EventEmitter<void>();
  /** Several series were changed, so the library has to be loaded again. */
  @Output() changed = new EventEmitter<void>();

  /** The page shows it outside the tabs, where it can stick to the screen. */
  @ViewChild('bar', { static: true }) selectionBar!: TemplateRef<any>;

  readonly sorts = SORTS;
  readonly canRefetch = canRefetch;

  search = new FormControl('', { nonNullable: true });
  source = new FormControl('', { nonNullable: true });
  visibility = new FormControl('', { nonNullable: true });
  sort = new FormControl('az', { nonNullable: true });
  state = '';

  // Worked out after a change, and not whenever Angular looks for one
  shown: SourceSeriesType[] = [];
  states: { value: string; label: string; count: number }[] = [];
  tasks: LibraryTask[] = [];
  /** Only ever holds series that are shown, so that none is changed unseen. */
  selected = new Set<number>();
  /** Chapters that the selected series lack. */
  selectedMissing = 0;

  isRunning = false;
  updateCheck: UpdateCheckType | null = null;
  isUpdateCheckHidden = false;
  coverReplacement: CoverReplacementType | null = null;
  isCoverReplacementHidden = false;
  failedCovers = new Set<string>();

  private _filterSub: Subscription | undefined;
  private _checkTimer: ReturnType<typeof setTimeout> | undefined;
  private _coverTimer: ReturnType<typeof setTimeout> | undefined;
  private _isDestroyed = false;

  constructor(
    private _http: SourceHttpService,
    private _dialog: MatDialog,
    private _snackbar: MatSnackBar
  ) {}

  ngOnInit() {
    this._filterSub = merge(
      this.search.valueChanges,
      this.source.valueChanges,
      this.visibility.valueChanges,
      this.sort.valueChanges
    ).subscribe(() => this._update());
    this._loadUpdateCheck();
    this._loadCoverReplacement();
  }

  ngOnChanges() {
    this._update();
  }

  ngOnDestroy() {
    this._isDestroyed = true;
    this._filterSub?.unsubscribe();
    clearTimeout(this._checkTimer);
    clearTimeout(this._coverTimer);
  }

  private _update() {
    const search = this.search.value.trim().toLowerCase();
    const source = this.source.value;
    const visibility = this.visibility.value;
    const found = this.library.filter(
      (el) =>
        el.title.toLowerCase().includes(search) &&
        (!source || el.sourceKey === source) &&
        (!visibility || el.isPrivate === (visibility === 'private'))
    );
    this.states = STATES.map(({ value, label, matches }) => ({
      value,
      label,
      count: found.filter(matches).length,
    })).filter((el) => el.count > 0 || !el.value || el.value === this.state);
    const state = STATES.find((el) => el.value === this.state)!;
    const sort = SORTS.find((el) => el.value === this.sort.value)!;
    this.shown = found.filter(state.matches).sort(sort.compare);
    this._select(
      this.shown.filter((el) => this.selected.has(el.id)).map((el) => el.id)
    );
    this._updateTasks();
  }

  private _updateTasks() {
    const unchecked = this.library.filter((el) => !!el.lastError);
    const withNew = this.library.filter((el) => el.chapters.new > 0);
    const incomplete = this.library.filter(canRefetch);
    const smallCovers = this.library.filter((el) => el.isCoverSmall);
    const newChapters = sum(withNew, (el) => el.chapters.new);
    const toTask = (
      list: SourceSeriesType[],
      task: Pick<LibraryTask, 'id' | 'title' | 'button' | 'state'>
    ): LibraryTask => ({
      ...task,
      titles: this._listTitles(list),
      isError: task.id === 'check',
      ids: list.map((el) => el.id),
    });
    this.tasks = [
      toTask(unchecked, {
        id: 'check',
        title: `The last check of ${unchecked.length} series failed`,
        button: 'Check again',
        state: 'check-failed',
      }),
      toTask(withNew, {
        id: 'download-new',
        title: `${countOf(newChapters, 'new chapter')} in ${
          withNew.length
        } series`,
        button: 'Download new',
        state: 'new',
      }),
      toTask(incomplete, {
        id: 'refetch',
        title: `${countOf(
          sum(
            incomplete,
            (el) =>
              el.incomplete.filter((item) => item.status === 'downloaded')
                .length
          ),
          'chapter'
        )} with missing pages`,
        button: 'Refetch pages',
        state: 'incomplete',
      }),
      toTask(smallCovers, {
        id: 'covers',
        title: `${smallCovers.length} series without a high-resolution cover`,
        button: 'Find larger covers',
        state: 'small-cover',
      }),
    ].filter((el) => el.ids.length > 0);
  }

  private _listTitles(list: SourceSeriesType[]) {
    const others = list.length - MAX_LISTED_TITLES;
    return (
      list
        .slice(0, MAX_LISTED_TITLES)
        .map((el) => el.title)
        .join(', ') + (others > 0 ? ` and ${others} more` : '')
    );
  }

  setState(state: string) {
    this.state = state;
    this._update();
  }

  /** Shows all series of a task, whatever was searched for. */
  showTask(task: LibraryTask) {
    this.search.setValue('', { emitEvent: false });
    this.source.setValue('', { emitEvent: false });
    this.visibility.setValue('', { emitEvent: false });
    this.setState(task.state);
  }

  get areAllSelected() {
    return this.shown.length > 0 && this.selected.size === this.shown.length;
  }

  toggle(series: SourceSeriesType) {
    const ids = new Set(this.selected);
    if (!ids.delete(series.id)) ids.add(series.id);
    this._select([...ids]);
  }

  toggleAll() {
    this._select(this.areAllSelected ? [] : this.shown.map((el) => el.id));
  }

  clearSelection() {
    this._select([]);
  }

  private _select(ids: number[]) {
    this.selected = new Set(ids);
    this.selectedMissing = sum(
      this.shown.filter((el) => this.selected.has(el.id)),
      (el) => el.chapters.missing
    );
  }

  trackById(_: number, item: { id: number | string }) {
    return item.id;
  }

  trackByMangaId(_: number, item: { mangaId: number }) {
    return item.mangaId;
  }

  trackByValue(_: number, item: { value: string }) {
    return item.value;
  }

  getCoverUrl(series: SourceSeriesType) {
    return getSmallCoverUrl(series.coverUrl!, COVER_WIDTH);
  }

  toGigabytes(bytes: number) {
    return (bytes / GIGABYTE).toFixed(2);
  }

  isCheckDue(series: SourceSeriesType) {
    return new Date(series.nextCheckAt).getTime() <= Date.now();
  }

  /** Added by an admin with scrapper settings, not by the downloader. */
  isHandMade(series: SourceSeriesType) {
    return series.sourceKey === 'locator';
  }

  runTask(task: LibraryTask) {
    if (task.id === 'check') this.checkForUpdates(task.ids);
    else if (task.id === 'covers') this.replaceCovers(task.ids);
    else this._run(task.id, task.ids);
  }

  /** Does this to the selected series. */
  runSelected(action: BulkActionType) {
    this._run(action, [...this.selected]);
  }

  checkSelected() {
    this.checkForUpdates([...this.selected]);
  }

  setAutoDownload(isOn: boolean) {
    this._runUndoable(
      isOn ? 'auto-download-on' : 'auto-download-off',
      isOn ? 'auto-download-off' : 'auto-download-on',
      (el) => el.isAutoDownload !== isOn
    );
  }

  makePrivate() {
    this._runUndoable('make-private', 'make-public', (el) => !el.isPrivate);
  }

  makePublic() {
    const count = this.shown.filter(
      (el) => this.selected.has(el.id) && el.isPrivate
    ).length;
    if (count === 0) return this._tellUnchanged();
    useConfirmDialog(
      this._dialog,
      {
        title: `Make ${count} series public?`,
        desc: 'Everyone can find them then. Mature ones can only be read by adults.',
      },
      () =>
        this._runUndoable('make-public', 'make-private', (el) => el.isPrivate)
    );
  }

  deleteFiles() {
    const ids = [...this.selected];
    useConfirmDialog(
      this._dialog,
      {
        title: `Delete the downloaded chapters of ${ids.length} series?`,
        desc:
          'The series stay in the library, so they can be downloaded again. ' +
          'Manga added by hand are left out: delete their files one by one.',
      },
      () => this._run('delete-files', ids)
    );
  }

  deleteUnusedCovers() {
    const ids = [...this.selected];
    useConfirmDialog(
      this._dialog,
      {
        title: `Remove the unused covers of ${ids.length} series?`,
        desc:
          'Only the cover in use is kept for each. The others are deleted from ' +
          'the server, so you cannot go back to them.',
      },
      () => this._run('delete-unused-covers', ids)
    );
  }

  /** Changes only the selected series that `needs` it, so undoing is exact. */
  private _runUndoable(
    action: BulkActionType,
    opposite: BulkActionType,
    needs: Matches
  ) {
    const ids = this.shown
      .filter((el) => this.selected.has(el.id) && needs(el))
      .map((el) => el.id);
    if (ids.length === 0) return this._tellUnchanged();
    this._run(action, ids, () => this._run(opposite, ids));
  }

  private _tellUnchanged() {
    this._snackbar.open('The selected series are like that already', 'Close', {
      duration: 4000,
    });
  }

  private _run(action: BulkActionType, ids: number[], undo?: () => void) {
    if (this.isRunning) return;
    this.isRunning = true;
    this._http.runBulkAction(action, ids).subscribe((res) => {
      this.isRunning = false;
      if (this._isDestroyed) return;
      const isDone = res?.status === 'success';
      if (isDone) this.clearSelection();
      // Also after a failure, which can come after some of the series
      this.changed.emit();
      const snackbar = this._notify(res, isDone && undo ? 'Undo' : 'Close');
      if (isDone && undo) {
        snackbar.onAction().subscribe(() => {
          if (!this._isDestroyed) undo();
        });
      }
    });
  }

  get isCheckingUpdates() {
    return !!this.updateCheck && !this.updateCheck.finishedAt;
  }

  checkForUpdates(ids: number[]) {
    if (this.isRunning) return;
    this.isRunning = true;
    this._http.startUpdateCheck(ids).subscribe((res) => {
      this.isRunning = false;
      if (this._isDestroyed) return;
      this._notify(res);
      if (res?.status === 'success') this.clearSelection();
      this._loadUpdateCheck();
    });
  }

  stopUpdateCheck() {
    this._http.stopUpdateCheck().subscribe((res) => {
      if (!this._isDestroyed) this._notify(res);
    });
  }

  private _loadUpdateCheck() {
    clearTimeout(this._checkTimer);
    const before = this.updateCheck;
    const wasRunning = this.isCheckingUpdates;
    this._http.getUpdateCheck().subscribe((res) => {
      if (this._isDestroyed) return;
      if (res?.status === 'success') {
        this.updateCheck = res.data;
        const isAnother = res.data?.startedAt !== before?.startedAt;
        if (isAnother) this.isUpdateCheckHidden = false;
        // The first answer after opening the page is no news
        const hasEnded = wasRunning || (isAnother && !!before);
        if (hasEnded && !this.isCheckingUpdates) this.changed.emit();
      }
      // Also after a failed request, because the check may still be running
      clearTimeout(this._checkTimer);
      if (!this.isCheckingUpdates) return;
      this._checkTimer = setTimeout(
        () => this._loadUpdateCheck(),
        REFRESH_DELAY
      );
    });
  }

  get isReplacingCovers() {
    return !!this.coverReplacement && !this.coverReplacement.finishedAt;
  }

  replaceSelectedCovers() {
    const ids = this.shown
      .filter((el) => this.selected.has(el.id) && el.isCoverSmall)
      .map((el) => el.id);
    if (ids.length === 0) {
      this._snackbar.open(
        'The selected series have large covers already',
        'Close',
        { duration: 4000 }
      );
      return;
    }
    this.replaceCovers(ids);
  }

  replaceCovers(ids: number[]) {
    useConfirmDialog(
      this._dialog,
      {
        title: `Find larger covers for ${ids.length} series?`,
        desc:
          'The best suggestion for each replaces its cover, without asking ' +
          'again. It can be the cover of another volume or edition. You can ' +
          'choose another one on the edit page afterwards.',
      },
      () => this._startCoverReplacement(ids)
    );
  }

  private _startCoverReplacement(ids: number[]) {
    if (this.isRunning) return;
    this.isRunning = true;
    this._http.startCoverReplacement(ids).subscribe((res) => {
      this.isRunning = false;
      if (this._isDestroyed) return;
      this._notify(res);
      if (res?.status === 'success') this.clearSelection();
      this._loadCoverReplacement();
    });
  }

  stopCoverReplacement() {
    this._http.stopCoverReplacement().subscribe((res) => {
      if (!this._isDestroyed) this._notify(res);
    });
  }

  private _loadCoverReplacement() {
    clearTimeout(this._coverTimer);
    const before = this.coverReplacement;
    const wasRunning = this.isReplacingCovers;
    this._http.getCoverReplacement().subscribe((res) => {
      if (this._isDestroyed) return;
      if (res?.status === 'success') {
        this.coverReplacement = res.data;
        const isAnother = res.data?.startedAt !== before?.startedAt;
        if (isAnother) this.isCoverReplacementHidden = false;
        // The first answer after opening the page is no news
        const hasEnded = wasRunning || (isAnother && !!before);
        if (hasEnded && !this.isReplacingCovers) this.changed.emit();
      }
      // Also after a failed request, because it may still be running
      clearTimeout(this._coverTimer);
      if (!this.isReplacingCovers) return;
      this._coverTimer = setTimeout(
        () => this._loadCoverReplacement(),
        REFRESH_DELAY
      );
    });
  }

  private _notify(res: ServerResponse | null, button = 'Close') {
    return this._snackbar.open(res?.message || 'Something went wrong', button, {
      duration: 6000,
    });
  }
}
