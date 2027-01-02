import { LikeType } from './like.type';
import { ChapterType } from './chapter.type';
import { ScrapMangaType } from './scrap-manga.type';

export interface MangaType {
  id?: number;
  name: string;
  /** Other names, also found by the search. Missing when not known yet. */
  altNames?: string[];
  pic: string;
  imagePath?: string;
  authors: string[];
  tags: string[];
  chapters?: ChapterType[];
  /** Whether an admin arranged the chapters. Known once they are loaded. */
  hasManualOrder?: boolean;
  scrapManga?: ScrapMangaType;
  likes: LikeType[];
  lastUpdateDate: Date;
  addedDate: Date;
  description: string;
  chapterCount: number;
  viewCount: number;
  isPrivate?: boolean;
  contentRating?: string;
  /** Whether only adults may read it. */
  isMature?: boolean;
  /** What an admin chose, or null when `isMature` is worked out. */
  isMatureOverride?: boolean | null;
  source?: { name: string; url: string | null };
}
