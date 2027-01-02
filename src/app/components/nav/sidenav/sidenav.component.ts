import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { AppRoutingModule } from '../../../app-routing.module';
import {
  IsActiveMatchOptions,
  Params,
  Route,
  Router,
  Routes,
} from '@angular/router';
import { AuthService } from '../../../services/data/auth.service';
import { ReadProgressService } from '../../../services/data/read-progress.service';
import { ReadProgressType } from '../../../types/read-progress.type';
import { UserType } from '../../../types/user.type';
import { map, Subscription } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDrawer } from '@angular/material/sidenav';
import { MatDialog } from '@angular/material/dialog';
import { ModerationNewsService } from '../../../services/data/moderation-news.service';
import { SourceNewsService } from '../../../services/data/source-news.service';
import { ServerStatusService } from '../../../services/server-status.service';
import { Theme, ThemeService } from '../../../services/theme.service';
import { DateOfBirthFormComponent } from '../../auth/date-of-birth-form/date-of-birth-form.component';
import { AvatarPickerComponent } from '../../auth/avatar-picker/avatar-picker.component';
import { useConfirmDialog } from '../../../utils/base';

@Component({
  selector: 'app-sidenav',
  standalone: false,
  templateUrl: './sidenav.component.html',
  styleUrls: ['./sidenav.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidenavComponent implements OnInit, OnDestroy {
  @Input() drawer!: MatDrawer;
  mainRoutes: Routes = [];
  manageRoutes: Routes = [];
  bottomRoutes: Routes = [];
  user: UserType | null = null;
  /** The manga that was read last, or empty. */
  continueReading: ReadProgressType[] = [];
  loginParams: Params = {};

  // The filters of the browse page are in its address
  readonly activeOptions: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'ignored',
    fragment: 'ignored',
    matrixParams: 'ignored',
  };

  isMaintenance$ = this._serverStatus.isMaintenance$;
  newChapters$ = this._sourceNews.count$;
  moderationCount$ = this._moderationNews.count$.pipe(
    map(({ waiting, reported }) => waiting + reported)
  );
  theme$ = this._theme.theme$;

  readonly themes: { value: Theme; label: string; icon: string }[] = [
    { value: 'system', label: 'System', icon: 'contrast' },
    { value: 'light', label: 'Light', icon: 'light_mode' },
    { value: 'dark', label: 'Dark', icon: 'dark_mode' },
  ];

  private _subscriptions: Subscription[] = [];

  constructor(
    private _routingModule: AppRoutingModule,
    private _router: Router,
    private _userManager: AuthService,
    private _cdr: ChangeDetectorRef,
    private _snackbar: MatSnackBar,
    private _dialog: MatDialog,
    private _serverStatus: ServerStatusService,
    private _sourceNews: SourceNewsService,
    private _moderationNews: ModerationNewsService,
    private _readProgress: ReadProgressService,
    private _theme: ThemeService
  ) {}

  get roleName(): string {
    if (this.user?.accountType === 'admin') return 'Admin';
    return this.user?.accountType === 'mod' ? 'Moderator' : '';
  }

  ngOnInit() {
    this._subscriptions.push(
      this._userManager.currentUser$.subscribe((user) => {
        this.user = user;
        this._cdr.markForCheck();
      }),
      this._routingModule.availableRoutes.subscribe((routes) => {
        const inGroup = (group?: string) =>
          routes.filter((route: Route) => route.data!['sidebarGroup'] === group);
        this.mainRoutes = inGroup();
        this.manageRoutes = inGroup('manage');
        this.bottomRoutes = inGroup('bottom');
        this._cdr.markForCheck();
      }),
      this._readProgress.readProgressList$.subscribe((list) => {
        this.continueReading = (list ?? [])
          .filter((progress) => progress.manga)
          .slice(0, 1);
        this._cdr.markForCheck();
      }),
      this.drawer.openedStart.subscribe(() => {
        this.loginParams = this._getLoginParams();
        this._sourceNews.refresh();
        this._moderationNews.refresh();
        this._cdr.markForCheck();
      })
    );
  }

  trackByManga(_: number, progress: ReadProgressType) {
    return progress.mangaId;
  }

  onAvatarClick() {
    this.drawer.close();
    this._dialog.open(AvatarPickerComponent, {
      width: '680px',
      maxWidth: '95vw',
      maxHeight: '100dvh',
      autoFocus: 'dialog',
    });
  }

  onDateOfBirthClick() {
    this.drawer.close();
    this._dialog.open(DateOfBirthFormComponent);
  }

  onThemeChange(theme: Theme) {
    this._theme.set(theme);
  }

  onLogoutClick() {
    this._userManager.logout()?.subscribe((res) => {
      this.drawer.close();
      this._snackbar.open(
        res.message ? res.message : 'Something went wrong. Try again later.',
        'Close',
        { duration: 8000 }
      );
    });
  }

  onMaintenanceClick() {
    if (this.isMaintenance$.value) {
      this._setMaintenance(false);
      return;
    }
    useConfirmDialog(
      this._dialog,
      {
        title: 'Turn on maintenance mode?',
        desc: 'Everyone except admins will see the technical difficulties page.',
      },
      () => this._setMaintenance(true)
    );
  }

  private _setMaintenance(isOn: boolean) {
    this._serverStatus.setMaintenance(isOn).subscribe((res) => {
      this.drawer.close();
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
    });
  }

  /** Logging in leads back to the manga. */
  private _getLoginParams(): Params {
    const url = this._router.url;
    if (url.startsWith('/login')) return this._router.parseUrl(url).queryParams;
    return url.startsWith('/manga/') ? { returnUrl: url } : {};
  }

  ngOnDestroy() {
    this._subscriptions.forEach((el) => el.unsubscribe());
  }
}
