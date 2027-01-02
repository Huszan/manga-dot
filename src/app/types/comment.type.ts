import { AvatarType } from './avatar.type';

/** All that others may know about a user. */
export interface CommentAuthorType {
  id: number;
  /** The display name, or the username without one. */
  name: string;
  avatar: AvatarType | null;
}

export interface CommentType {
  id: number;
  mangaId: number;
  /** Plain text, which can have line breaks. */
  text: string;
  createdAt: string;
  /** Null when the text was never changed. */
  editedAt: string | null;
  author: CommentAuthorType;
}

export interface CommentListType {
  /** Newest first. */
  comments: CommentType[];
  /** All comments on the manga or the chapter, not only these. */
  count: number;
  /** Whether there are older ones. */
  hasMore: boolean;
}
