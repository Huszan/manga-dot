import { environment } from '../../environments/environment';

/** Backgrounds to choose from. Any other colour works too. */
export const AVATAR_COLORS: { value: string; label: string }[] = [
  { value: '#cf2a1e', label: 'Red' },
  { value: '#b25600', label: 'Orange' },
  { value: '#ffd400', label: 'Yellow' },
  { value: '#3f8f2f', label: 'Green' },
  { value: '#08776a', label: 'Teal' },
  { value: '#58b7e8', label: 'Sky blue' },
  { value: '#0c60d2', label: 'Blue' },
  { value: '#6d3fd1', label: 'Purple' },
  { value: '#cf1f6a', label: 'Pink' },
  { value: '#f5b5c8', label: 'Light pink' },
  { value: '#f2f1f2', label: 'White' },
  { value: '#332a3d', label: 'Dark' },
];

/**
 * The values are saved, and the backend only accepts those in its avatars.ts.
 * user-avatar.component.scss draws them.
 */
export const AVATAR_PATTERNS: { value: string; label: string }[] = [
  { value: 'none', label: 'Plain' },
  { value: 'dots', label: 'Dots' },
  { value: 'halftone', label: 'Halftone' },
  { value: 'stripes', label: 'Stripes' },
  { value: 'checks', label: 'Checks' },
  { value: 'rays', label: 'Rays' },
];

/** Address of a face that is shown `width` CSS pixels wide. */
export function getFaceUrl(face: string, width: number): string {
  const size = width <= 80 ? '-small' : '';
  return `${environment.apiUrl}public/avatars/${face}${size}.webp`;
}

/** Whether dark text and patterns are easier to see on the colour. */
export function isLightColor(color: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}
