export type SourceChapterStatus =
  | 'available'
  | 'queued'
  | 'downloading'
  | 'downloaded'
  | 'failed'
  | 'outdated';

export const CONTENT_RATINGS = [
  'safe',
  'suggestive',
  'erotica',
  'pornographic',
];

export interface SourceType {
  key: string;
  name: string;
  hasRatings: boolean;
}

export interface SourcesInfoType {
  sources: SourceType[];
  storedBytes: number;
  maxStoredBytes: number;
}

export interface SourceChapterCounts {
  total: number;
  downloaded: number;
  missing: number;
  queued: number;
  failed: number;
}

export interface SourceChapterType {
  externalId: string;
  title: string;
  group: string | null;
  status: SourceChapterStatus;
  error: string | null;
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

export interface SourceSeriesType {
  id: number;
  sourceKey: string;
  sourceName: string;
  externalId: string;
  mangaId: number | null;
  title: string;
  coverUrl: string | null;
  contentRating: string | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  chapters: SourceChapterCounts;
  queue: SourceChapterType[];
}
