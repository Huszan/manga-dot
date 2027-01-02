import { MangaType } from './manga.type';

export interface FavoriteType {
  manga: MangaType;
  /** When the user added it, not when the manga was added. */
  addedDate: Date;
}
