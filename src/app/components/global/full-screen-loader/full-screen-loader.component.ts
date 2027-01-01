import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-full-screen-loader',
  standalone: false,
  templateUrl: './full-screen-loader.component.html',
  styleUrls: ['./full-screen-loader.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FullScreenLoaderComponent {
  @Input() displayText: string | undefined;
}
