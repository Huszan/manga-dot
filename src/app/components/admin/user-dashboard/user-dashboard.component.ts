import { Location } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { ActivatedRoute } from '@angular/router';
import { debounceTime, Subject, Subscription, switchMap } from 'rxjs';
import { UserAdminHttpService } from 'src/app/services/http/user-admin-http.service';
import {
  UserListItemType,
  UserListQuery,
  UserOverviewType,
  UserTotalsType,
} from 'src/app/types/user-admin.type';
import { toTimeAgo } from 'src/app/utils/time';
import { DayValue } from '../day-chart/day-chart.component';
import {
  ACCOUNT_TYPES,
  UserDetailComponent,
  UserDetailData,
} from '../user-detail/user-detail.component';

/** In the order of the page. The address holds the name of the open one. */
const TABS = ['overview', 'users'];
const USERS_TAB = 1;
const LOAD_ERROR = 'The data could not be loaded. Try again later.';

interface Tile {
  label: string;
  value: number;
  /** Compared with the period before, or null when that is not known. */
  change: number | null;
}

@Component({
  selector: 'app-user-dashboard',
  standalone: false,
  templateUrl: './user-dashboard.component.html',
  styleUrls: ['./user-dashboard.component.scss'],
})
export class UserDashboardComponent implements OnInit, OnDestroy {
  readonly periods = [7, 30, 90];
  readonly accountTypes = ACCOUNT_TYPES;
  readonly pageSize = 20;
  readonly toTimeAgo = toTimeAgo;

  tabIndex = Math.max(
    TABS.indexOf(this._route.snapshot.queryParamMap.get('tab') || ''),
    0
  );

  period = 30;
  overview: UserOverviewType | null = null;
  overviewError: string | null = null;
  isOverviewLoading = false;
  tiles: Tile[] = [];
  activeDays: DayValue[] = [];
  chapterDays: DayValue[] = [];

  filters = this._formBuilder.nonNullable.group({
    search: '',
    status: '' as UserListQuery['status'],
    accountType: '',
    sort: 'active' as UserListQuery['sort'],
  });
  page = 0;
  /** Null until loaded. */
  users: UserListItemType[] | null = null;
  count = 0;
  listError: string | null = null;
  isListLoading = false;

  private _overviewRequests = new Subject<void>();
  private _listRequests = new Subject<void>();
  private _subscriptions = new Subscription();

  /** Whether part of the period is from before activity was recorded. */
  get isPeriodIncomplete() {
    const since = this.overview?.recordedSince;
    return !since || since > this.overview!.days[0].day;
  }

  get isFiltered() {
    const { search, status, accountType } = this.filters.getRawValue();
    return !!(search.trim() || status || accountType);
  }

  constructor(
    private _http: UserAdminHttpService,
    private _formBuilder: FormBuilder,
    private _dialog: MatDialog,
    private _route: ActivatedRoute,
    private _location: Location
  ) {}

  ngOnInit() {
    // switchMap drops the answers to requests that are no longer needed
    this._subscriptions.add(
      this._overviewRequests
        .pipe(switchMap(() => this._http.getOverview(this.period)))
        .subscribe((res) => {
          this.isOverviewLoading = false;
          const isLoaded = res?.status === 'success';
          this.overviewError = isLoaded ? null : res?.message || LOAD_ERROR;
          if (isLoaded) this._showOverview(res.data);
        })
    );
    this._subscriptions.add(
      this._listRequests
        .pipe(
          switchMap(() =>
            this._http.getList({
              ...this.filters.getRawValue(),
              page: this.page,
              pageSize: this.pageSize,
            })
          )
        )
        .subscribe((res) => {
          this.isListLoading = false;
          const isLoaded = res?.status === 'success';
          this.listError = isLoaded ? null : res?.message || LOAD_ERROR;
          if (!isLoaded) return;
          this.users = res.data.list;
          this.count = res.data.count;
          // The last user of the last page was deleted
          if (this.users!.length === 0 && this.page > 0) {
            this.page = Math.max(Math.ceil(this.count / this.pageSize) - 1, 0);
            this._loadList();
          }
        })
    );
    this._subscriptions.add(
      this.filters.valueChanges.pipe(debounceTime(250)).subscribe(() => {
        this.page = 0;
        this._loadList();
      })
    );
    this._loadOverview();
    this._loadList();
  }

  ngOnDestroy() {
    this._subscriptions.unsubscribe();
  }

  // Without the router, which would scroll to the top
  onTabChange(index: number) {
    this.tabIndex = index;
    this._location.replaceState(
      this._location.path().split('?')[0],
      index > 0 ? `tab=${TABS[index]}` : ''
    );
  }

  onPeriod(period: number) {
    this.period = period;
    this._loadOverview();
  }

  onPage(event: PageEvent) {
    this.page = event.pageIndex;
    this._loadList();
  }

  /** Opens the list with only the users of this status. */
  showStatus(status: UserListQuery['status']) {
    this.filters.reset({ status });
    this.onTabChange(USERS_TAB);
  }

  resetFilters() {
    this.filters.reset({ sort: this.filters.value.sort });
  }

  openUser(id: number) {
    const dialogRef = this._dialog.open<UserDetailComponent, UserDetailData>(
      UserDetailComponent,
      { data: { id }, width: '640px', maxWidth: '95vw', autoFocus: 'dialog' }
    );
    dialogRef.beforeClosed().subscribe(() => {
      if (!dialogRef.componentInstance.isChanged) return;
      this._loadOverview();
      this._loadList();
    });
  }

  trackById(_index: number, user: UserListItemType) {
    return user.id;
  }

  private _loadOverview() {
    this.isOverviewLoading = true;
    this._overviewRequests.next();
  }

  private _loadList() {
    this.isListLoading = true;
    this._listRequests.next();
  }

  private _showOverview(overview: UserOverviewType) {
    const { current, previous, days } = overview;
    const toTile = (label: string, key: keyof UserTotalsType): Tile => ({
      label,
      value: current[key],
      change: previous ? current[key] - previous[key] : null,
    });
    this.overview = overview;
    this.tiles = [
      toTile('Active users', 'activeUsers'),
      toTile('Chapters read', 'chaptersRead'),
      toTile('New accounts', 'newUsers'),
    ];
    this.activeDays = days.map((el) => ({
      day: el.day,
      value: el.activeUsers,
    }));
    this.chapterDays = days.map((el) => ({
      day: el.day,
      value: el.chaptersRead,
    }));
  }
}
