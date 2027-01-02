import { Component, NgZone } from '@angular/core';
import { Params } from '@angular/router';

interface FooterLink {
  label: string;
  path: string;
  queryParams?: Params;
}

// `sort` is a position in `SortOptions`, and the subjects must be in
// `availableSubjects` of the contact form
const REQUEST_LINK: FooterLink = {
  label: 'Request a manga',
  path: '/contact',
  queryParams: { subject: 'New manga request' },
};
const CONTACT_LINK: FooterLink = { label: 'Contact', path: '/contact' };

const LINK_ROWS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Browse',
    links: [
      { label: 'Most popular', path: '/manga/browse' },
      {
        label: 'Recently updated',
        path: '/manga/browse',
        queryParams: { sort: 4 },
      },
      { label: 'New titles', path: '/manga/browse', queryParams: { sort: 2 } },
      { label: 'Best rated', path: '/manga/browse', queryParams: { sort: 5 } },
    ],
  },
  {
    title: 'Help',
    links: [
      {
        label: 'Report a missing chapter',
        path: '/contact',
        queryParams: { subject: 'Report missing chapters/pages' },
      },
      REQUEST_LINK,
      {
        label: 'Suggest a feature',
        path: '/contact',
        queryParams: { subject: 'Feature request' },
      },
      CONTACT_LINK,
    ],
  },
];

const SHORT_LINKS: FooterLink[] = [
  { label: 'Home', path: '/' },
  { label: 'Browse', path: '/manga/browse' },
  REQUEST_LINK,
  CONTACT_LINK,
];

const SCROLL_TIME = 600;

@Component({
  selector: 'app-footer',
  standalone: false,
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.scss'],
})
export class FooterComponent {
  linkRows = LINK_ROWS;
  shortLinks = SHORT_LINKS;
  year = new Date().getFullYear();

  /** Plays the animation of the arrow. */
  isLaunched = false;

  constructor(private _zone: NgZone) {}

  scrollToTop() {
    const isReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.isLaunched = !isReduced;
    if (isReduced) window.scrollTo(0, 0);
    else this._zone.runOutsideAngular(() => this._animateScroll());
  }

  /**
   * The smooth scrolling of the browser would stop halfway in the reader, which
   * corrects the position when the images of pages load.
   */
  private _animateScroll() {
    const from = window.scrollY;
    const start = performance.now();
    const stop = new AbortController();
    for (const event of ['wheel', 'touchstart', 'keydown', 'pointerdown'])
      window.addEventListener(event, () => stop.abort(), {
        signal: stop.signal,
        passive: true,
      });

    const step = (now: number) => {
      if (stop.signal.aborted) return;
      const progress = Math.min(1, Math.max(0, (now - start) / SCROLL_TIME));
      // Slows down towards the top
      window.scrollTo(0, from * (1 - progress) ** 3);
      if (progress < 1) requestAnimationFrame(step);
      else stop.abort();
    };
    requestAnimationFrame(step);
  }
}
