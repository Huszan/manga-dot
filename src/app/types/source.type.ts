export type SourceChapterStatus =
  | 'available'
  | 'queued'
  | 'downloading'
  | 'downloaded'
  | 'failed'
  | 'outdated';

export interface SourceType {
  key: string;
  name: string;
}

export interface SourceOptionType {
  value: string;
  label: string;
}

export interface SourceFilterType {
  /** Name of the query parameter that takes the chosen values. */
  key: string;
  label: string;
  isMultiple: boolean;
  options: SourceOptionType[];
}

/** How the series list of a source can be sorted and filtered. */
export interface SourceListOptionsType {
  sorts: SourceOptionType[];
  filters: SourceFilterType[];
  /** False when the source ignores both while searching by title. */
  canCombineWithSearch: boolean;
}

export interface SourcesInfoType {
  sources: SourceType[];
  storedBytes: number;
  maxStoredBytes: number;
  /** Space left on the server's disk. */
  freeBytes: number;
  /** Why the whole download queue waits, or null when it does not. */
  waitReason: 'low-disk-space' | 'disk-full' | 'storage-limit' | null;
}

export interface SourceChapterCounts {
  total: number;
  downloaded: number;
  missing: number;
  queued: number;
  failed: number;
  /** Here, but without some of their pages. */
  incomplete: number;
}

export interface SourceChapterType {
  /** Null when nothing is saved about the chapter on the server. */
  id: number | null;
  externalId: string;
  title: string;
  group: string | null;
  status: SourceChapterStatus;
  error: string | null;
  /** When a queued chapter may be tried again after a failure. */
  nextAttemptAt: string | null;
  /** Numbers of the pages that the saved chapter lacks. The first is 1. */
  missingPages: number[];
}

/** How far the chapter that is being downloaded is. */
export interface SourceDownloadProgress {
  /** Of the chapter. */
  externalId: string;
  donePages: number;
  totalPages: number;
}

export interface SourceSeriesListItemType {
  externalId: string;
  title: string;
  coverUrl: string | null;
  contentRating: string | null;
  status: string | null;
  local: {
    id: number;
    mangaId: number | null;
    chapters: SourceChapterCounts;
  } | null;
}

export interface SourceSeriesDetailType extends SourceSeriesListItemType {
  description: string;
  authors: string[];
  tags: string[];
  url: string | null;
  chapters: SourceChapterType[];
}

/** Result of queueing chapters. */
export interface QueueDownloadType {
  queued: number;
  /** Left out, because the download would replace pages an admin uploaded. */
  withManualPages: { externalId: string; title: string }[];
}

/** Chapters that deleting the files of a hand-made manga would remove. */
export interface UnrecoverableChaptersType {
  /** Titles, in reading order. */
  chapters: string[];
  /** Why the original links of the first one were not found. */
  reason: string;
}

export interface SourceSeriesType {
  id: number;
  sourceKey: string;
  sourceName: string;
  externalId: string;
  mangaId: number | null;
  title: string;
  coverUrl: string | null;
  isPrivate: boolean;
  contentRating: string | null;
  /** Publication status at the source, in lowercase. */
  status: string | null;
  /** The last check that worked. */
  lastCheckedAt: string | null;
  /** In the past when a check is due: they start once an hour. */
  nextCheckAt: string;
  lastError: string | null;
  /** Size of the downloaded pages. */
  storedBytes: number;
  chapters: SourceChapterCounts;
  /** Place in the download queue: the earliest goes first, then by `id`. */
  queuedAt: string | null;
  /** Set while the source asks us to wait. */
  pausedUntil: string | null;
  /** Set while the pages of a chapter are being downloaded. */
  progress: SourceDownloadProgress | null;
  /** Chapters that are queued, downloading or failed, in download order. */
  queue: SourceChapterType[];
  /** Chapters that lack pages and are not in the queue, in reading order. */
  incomplete: SourceChapterType[];
}
