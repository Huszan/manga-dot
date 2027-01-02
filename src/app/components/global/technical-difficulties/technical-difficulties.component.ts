import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { finalize, interval, Subscription } from 'rxjs';
import { ServerStatusService } from 'src/app/services/server-status.service';

const RETRY_SECONDS = 15;

const MESSAGES = {
  offline: {
    title: 'You seem to be offline',
    text: 'Check your internet connection. This page will open again on its own.',
  },
  maintenance: {
    title: 'Back soon',
    text: "We're working on the site. This page will open again on its own.",
  },
  down: {
    title: "We'll be right back",
    text: "Something broke on our side, and we're fixing it. This page will open again on its own.",
  },
};

@Component({
  selector: 'app-technical-difficulties',
  standalone: false,
  templateUrl: './technical-difficulties.component.html',
  styleUrls: ['./technical-difficulties.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TechnicalDifficultiesComponent implements OnInit, OnDestroy {
  message = MESSAGES.down;
  isChecking = false;
  /** Shown after a click on the button, until the next check. */
  isStillDown = false;
  secondsLeft = RETRY_SECONDS;

  private _nextCheckAt = 0;
  private _subs = new Subscription();

  constructor(
    private _serverStatus: ServerStatusService,
    private _cdr: ChangeDetectorRef
  ) {}

  get progress(): number {
    return this.isChecking ? 1 : 1 - this.secondsLeft / RETRY_SECONDS;
  }

  ngOnInit() {
    this._restartCountdown();
    this._subs.add(interval(1000).subscribe(() => this._tick()));
    this._subs.add(
      this._serverStatus.isMaintenance$.subscribe(() => this.updateMessage())
    );
  }

  @HostListener('window:online')
  onOnline() {
    this.updateMessage();
    this.retry();
  }

  @HostListener('window:offline')
  updateMessage() {
    this.message = !navigator.onLine
      ? MESSAGES.offline
      : this._serverStatus.isMaintenance$.value
      ? MESSAGES.maintenance
      : MESSAGES.down;
    this._cdr.markForCheck();
  }

  // The service hides this page when the server is back
  retry(isManual = false) {
    if (this.isChecking) return;
    this.isChecking = true;
    this.isStillDown = false;
    this._cdr.markForCheck();
    this._serverStatus
      .check()
      .pipe(
        finalize(() => {
          this.isChecking = false;
          this._restartCountdown();
          this._cdr.markForCheck();
        })
      )
      .subscribe((isAvailable) => (this.isStillDown = isManual && !isAvailable));
  }

  ngOnDestroy() {
    this._subs.unsubscribe();
  }

  // Compares times, because browsers slow down timers in background tabs
  private _tick() {
    if (this.isChecking) return;
    const left = Math.ceil((this._nextCheckAt - Date.now()) / 1000);
    this.secondsLeft = Math.max(left, 0);
    if (left <= 0) this.retry();
    this._cdr.markForCheck();
  }

  private _restartCountdown() {
    this.secondsLeft = RETRY_SECONDS;
    this._nextCheckAt = Date.now() + RETRY_SECONDS * 1000;
  }
}
