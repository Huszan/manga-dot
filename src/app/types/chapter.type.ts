import { PageType } from './page.type';

export interface ChapterType {
  id?: number;
  name: string;
  mangaId: number;
  pages: PageType[];
  credit?: string;
  /** Only in the list of chapters. */
  commentCount?: number;
}
