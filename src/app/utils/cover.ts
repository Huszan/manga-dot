/** The widths that the backend has copies in, see its `cover-files.ts`. */
const COPY_WIDTHS = [80, 160, 320, 640];

/**
 * Address of a smaller copy of a cover from our backend, for showing it `width`
 * CSS pixels wide. Some browsers make large covers jagged when they shrink them.
 */
export function getSmallCoverUrl(url: string, width: number): string {
  const needed = width * window.devicePixelRatio;
  const copy =
    COPY_WIDTHS.find((el) => el >= needed) ??
    COPY_WIDTHS[COPY_WIDTHS.length - 1];
  return `${url}?width=${copy}`;
}
