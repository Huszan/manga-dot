import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** Shown instead of content that does not exist or could not be loaded. */
@Component({
    selector: 'app-content-message',
    templateUrl: './content-message.component.html',
    styleUrls: ['./content-message.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    standalone: false
})
export class ContentMessageComponent {
  @Input() message!: string;
}
