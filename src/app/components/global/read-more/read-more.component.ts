import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-read-more',
  standalone: false,
  templateUrl: './read-more.component.html',
  styleUrls: ['./read-more.component.scss'],
})
export class ReadMoreComponent {
  @Input() text: string = '';
  @Input() maxLength: number = 100; // Default length

  isExpanded: boolean = false;

  get isTrimmable(): boolean {
    return this.text.length > this.maxLength;
  }

  get trimmedText(): string {
    if (!this.isTrimmable) return this.text;
    const trimmed = this.text.substring(0, this.maxLength);
    // Without the last word, which can be cut in half
    return trimmed.replace(/\s+\S*$/, '') + '…';
  }

  toggleReadMore(): void {
    this.isExpanded = !this.isExpanded;
  }
}
