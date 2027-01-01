export interface LocatePreviewType {
  /** Everything the locator found. Empty when `error` is set. */
  items: string[];
  error?: string;
}

/** Result of trying scrapper settings on the chapter list and one chapter. */
export interface ScrapperPreviewType {
  chapterNames: LocatePreviewType;
  chapterUrls: LocatePreviewType;
  /** `null` when there was no chapter to try. */
  pages: (LocatePreviewType & { chapterUrl: string }) | null;
}
