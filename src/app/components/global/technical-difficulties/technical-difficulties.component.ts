import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { finalize, interval, Subscription } from 'rxjs';
import { ServerStatusService } from 'src/app/services/server-status.service';

const RETRY_INTERVAL = 15000;

@Component({
    selector: 'app-technical-difficulties',
    templateUrl: './technical-difficulties.component.html',
    styleUrls: ['./technical-difficulties.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false
})
export class TechnicalDifficultiesComponent implements OnInit, OnDestroy {
  isChecking = false;

  private _retrySub!: Subscription;

  constructor(
    private _serverStatus: ServerStatusService,
    private _cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this._retrySub = interval(RETRY_INTERVAL).subscribe(() => this.retry());
  }

  // The service hides this page when the server is back
  retry() {
    if (this.isChecking) return;
    this.isChecking = true;
    this._cdr.markForCheck();
    this._serverStatus
      .check()
      .pipe(
        finalize(() => {
          this.isChecking = false;
          this._cdr.markForCheck();
        })
      )
      .subscribe();
  }

  ngOnDestroy() {
    this._retrySub.unsubscribe();
  }
}
