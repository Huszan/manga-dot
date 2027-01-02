/** Width divided by height of each page. Unknown until its image loads. */
export type PageRatios = (number | undefined)[];

/** Images of a strip are much taller than a page of a book. */
const MAX_STRIP_RATIO = 0.5;
const PAGES_TO_COMPARE = 3;

/** Two pages in one image, which are shown without another one. */
const isSpread = (ratios: PageRatios, page: number) => (ratios[page] ?? 0) > 1;

/** The page, with the next one when they belong next to each other. */
export function pairFrom(
  page: number,
  ratios: PageRatios,
  count: number,
  isFirstAlone: boolean
): number[] {
  const isAlone =
    (page === 0 && isFirstAlone) ||
    page + 1 >= count ||
    isSpread(ratios, page) ||
    isSpread(ratios, page + 1);
  return isAlone ? [page] : [page, page + 1];
}

/** The pair that has this page when reading from the start. */
export function pairWith(
  page: number,
  ratios: PageRatios,
  count: number,
  isFirstAlone: boolean
): number[] {
  let pair = pairFrom(0, ratios, count, isFirstAlone);
  while (!pair.includes(page) && pair[pair.length - 1] < count - 1)
    pair = pairFrom(pair[pair.length - 1] + 1, ratios, count, isFirstAlone);
  return pair;
}

/** Whether the pages are a strip, or null when too few are known to tell. */
export function isStrip(
  ratios: PageRatios,
  isLoading: boolean
): boolean | null {
  const known = ratios.filter((ratio) => ratio !== undefined) as number[];
  if (known.some((ratio) => ratio < MAX_STRIP_RATIO)) return true;
  if (isLoading && known.length < PAGES_TO_COMPARE) return null;
  return known.length ? false : null;
}
