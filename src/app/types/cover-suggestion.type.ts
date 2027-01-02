/** A cover of a manga that is saved here, in use or kept from before. */
export interface SavedCoverType {
  /** Names it in requests that use or remove it. */
  key: string;
  url: string;
  /** Null when the file could not be read. */
  width: number | null;
  height: number | null;
  bytes: number;
  addedAt: string;
  isCurrent: boolean;
}

/** A cover found on another site, that an admin can use for a manga. */
export interface CoverSuggestionType {
  /** To save as `pic`. Browsers may not be able to show it. */
  url: string;
  /** A smaller version that browsers can show. */
  previewUrl: string;
  /** Name of the series, or of the book, at the site. */
  title: string;
  volume: string | null;
  /** Language of the edition, when the site tells. */
  language: string | null;
  site: string;
  width: number;
  height: number;
  bytes: number;
}

export interface CoverSuggestionsType {
  covers: CoverSuggestionType[];
  /** Sites that could not be searched. */
  failedSites: string[];
}

export interface ReplacedCoverType {
  mangaId: number;
  title: string;
  site: string;
}

export interface UnchangedCoverType {
  mangaId: number;
  title: string;
  /** What went wrong, or null when no large cover was found. */
  reason: string | null;
}

/** Replacing the covers of several series, running or finished. */
export interface CoverReplacementType {
  startedAt: string;
  /** Null while it is running. */
  finishedAt: string | null;
  /** An admin stopped it before the end. */
  isStopped: boolean;
  /** Why it ended early, if it failed. */
  error: string | null;
  total: number;
  checked: number;
  /** Of the checked ones. They are also in `unchanged`. */
  failed: number;
  /** Set while MangaDex asks us to wait. */
  waitingUntil: string | null;
  replaced: ReplacedCoverType[];
  unchanged: UnchangedCoverType[];
}
