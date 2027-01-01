import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { Router } from '@angular/router';
import { AgeRestriction } from '../../../types/server-response.type';

/** Shown instead of a mature manga that the user may not read. */
@Component({
    selector: 'app-age-restriction',
    templateUrl: './age-restriction.component.html',
    styleUrls: ['./age-restriction.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false
})
export class AgeRestrictionComponent {
  @Input() reason!: AgeRestriction;

  constructor(private _router: Router) {}

  onLogin() {
    this._router.navigate(['/login'], {
      queryParams: { returnUrl: this._router.url },
    });
  }
}
