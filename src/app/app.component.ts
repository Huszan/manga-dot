import { Component, OnInit } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { combineLatest, filter, map, startWith } from 'rxjs';
import { ServerStatusService } from './services/server-status.service';
import { ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  standalone: false,
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent implements OnInit {
  title = 'mangadot';
  isMaintenance$ = this._serverStatus.isMaintenance$;
  isServerDown$ = this._serverStatus.isDown$;

  private _isLoginPage$ = this._router.events.pipe(
    filter((event) => event instanceof NavigationEnd),
    startWith(null),
    map(() => this._router.url.split('?')[0] === '/login')
  );

  // Admins must be able to log in during maintenance to turn it off
  isPageHidden$ = combineLatest([
    this.isServerDown$,
    this.isMaintenance$,
    this._isLoginPage$,
  ]).pipe(
    map(
      ([isDown, isMaintenance, isLoginPage]) =>
        isDown && !(isMaintenance && isLoginPage)
    )
  );

  constructor(
    private _serverStatus: ServerStatusService,
    private _router: Router,
    private _theme: ThemeService
  ) {}

  ngOnInit() {
    this._theme.init();
    // Some pages make no requests, so they would not notice that it is down
    this._serverStatus.check().subscribe();
  }
}
