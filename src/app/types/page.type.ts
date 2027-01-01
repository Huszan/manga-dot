export interface PageType {
  id?: number;
  url: string;
  chapterId?: number;
  /** Set when there is no image. `url` is empty then. */
  isMissing?: boolean;
}
