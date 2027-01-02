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
