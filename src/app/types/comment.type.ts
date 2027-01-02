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
  /** The comment this is a reply to, or null. It is never a reply itself. */
  parentId: number | null;
  /** Plain text, which can have line breaks. Empty without an author. */
  text: string;
  createdAt: string;
  /** Null when the text was never changed. */
  editedAt: string | null;
  /** Null when the comment is deleted or hidden, but has replies. */
  author: CommentAuthorType | null;
}

export interface ReplyListType {
  /** Oldest first. */
  replies: CommentType[];
  /** Whether there are newer ones. */
  hasMoreReplies: boolean;
}

/** A comment with its first replies. */
export type CommentThreadType = CommentType & ReplyListType;

export interface CommentListType {
  /** Newest first. */
  comments: CommentThreadType[];
  /** All comments and replies on the manga or the chapter, not only these. */
  count: number;
  /** Whether there are older ones. */
  hasMore: boolean;
}
