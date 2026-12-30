import { MangaType } from './manga.type';

export interface ReadProgressType {
  id?: number;
  userId: number;
  mangaId: number;
  manga?: MangaType;
  lastReadChapter: number;
  /** Only sent. The position above can be out of date. */
  lastReadChapterId?: number;
  lastReadPage: number;
}
