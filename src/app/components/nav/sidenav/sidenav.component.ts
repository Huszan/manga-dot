import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { AppRoutingModule } from '../../../app-routing.module';
import { Route, Router, Routes } from '@angular/router';
import { AuthService } from '../../../services/data/auth.service';
import { UserType } from '../../../types/user.type';
import { Subscription } from 'rxjs';
import { MatLegacySnackBar as MatSnackBar } from '@angular/material/legacy-snack-bar';
import { MatDrawer } from '@angular/material/sidenav';
import { MatLegacyDialog as MatDialog } from '@angular/material/legacy-dialog';
import { SourceNewsService } from '../../../services/data/source-news.service';
import { ServerStatusService } from '../../../services/server-status.service';
import { DateOfBirthFormComponent } from '../../auth/date-of-birth-form/date-of-birth-form.component';
import { useConfirmDialog } from '../../../utils/base';

@Component({
  selector: 'app-sidenav',
  templateUrl: './sidenav.component.html',
  styleUrls: ['./sidenav.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidenavComponent implements OnInit, OnDestroy {
  @Input() drawer!: MatDrawer;
  routes: Routes = this._routingModule.availableRoutes.value;
  user: UserType | null = null;

  isMaintenance$ = this._serverStatus.isMaintenance$;
  newChapters$ = this._sourceNews.count$;

  userSub!: Subscription;
  routesSub!: Subscription;
  private _drawerSub!: Subscription;

  constructor(
    private _routingModule: AppRoutingModule,
    private _router: Router,
    private _userManager: AuthService,
    private _cdr: ChangeDetectorRef,
    private _snackbar: MatSnackBar,
    private _dialog: MatDialog,
    private _serverStatus: ServerStatusService,
    private _sourceNews: SourceNewsService
  ) {}

  ngOnInit() {
    this.userSub = this.subscribeToUser();
    this.routesSub = this.subscribeToRoutes();
    this._drawerSub = this.drawer.openedStart.subscribe(() =>
      this._sourceNews.refresh()
    );
  }

  private subscribeToRoutes() {
    return this._routingModule.availableRoutes.subscribe((val) => {
      this.routes = val;
      this._cdr.detectChanges();
    });
  }

  private subscribeToUser() {
    return this._userManager.currentUser$.subscribe((user) => {
      this.user = user;
      this._cdr.detectChanges();
    });
  }

  onLoginClick() {
    this.drawer.close();
    const url = this._router.url;
    if (url.startsWith('/login')) return;
    // Logging in leads back to the manga
    const queryParams = url.startsWith('/manga/') ? { returnUrl: url } : {};
    this._router.navigate(['/login'], { queryParams });
  }

  onDateOfBirthClick() {
    this.drawer.close();
    this._dialog.open(DateOfBirthFormComponent);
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

  onRouteClick(route?: Route) {
    if (route) {
      this._router.navigate([route.path]);
    }
    this.drawer.close();
  }

  ngOnDestroy() {
    this.userSub.unsubscribe();
    this.routesSub.unsubscribe();
    this._drawerSub.unsubscribe();
  }
}
