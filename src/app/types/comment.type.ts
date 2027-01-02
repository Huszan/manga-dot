import { AvatarType } from './avatar.type';

/** All that others may know about a user. */
export interface CommentAuthorType {
  id: number;
  /** The display name, or the username without one. */
  name: string;
  avatar: AvatarType | null;
}

/** Never says who the others are. */
export interface CommentLikesType {
  likeCount: number;
  /** Whether this user likes it. */
  isLiked: boolean;
}

export interface CommentType extends CommentLikesType {
  id: number;
  mangaId: number;
  /** The comment this is a reply to, or null. It is never a reply itself. */
  parentId: number | null;
  /** Plain text, which can have line breaks. Empty without an author and when removed. */
  text: string;
  createdAt: string;
  /** Null when the text was never changed. */
  editedAt: string | null;
  /** Null when the comment is deleted or hidden, but has replies. */
  author: CommentAuthorType | null;
  /** Whether a moderator removed it. Only its author is told. */
  isRemoved: boolean;
  /** Whether this user may remove it as a moderator. */
  canRemove: boolean;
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

/** A comment or reply as moderators see it, with its text also when removed. */
export interface ModeratedCommentType {
  id: number;
  mangaId: number;
  mangaName: string;
  /** Null for comments on the whole manga. */
  chapterName: string | null;
  /** Position of the chapter in its manga, or null when it was deleted. */
  chapterIndex: number | null;
  parentId: number | null;
  text: string;
  createdAt: string;
  editedAt: string | null;
  author: CommentAuthorType;
  /** Nobody else sees the comments of blocked users. */
  isAuthorBlocked: boolean;
  /** Null when it was not removed. */
  removal: {
    /** Null when the account was deleted. */
    moderatorName: string | null;
    removedAt: string;
  } | null;
  canRemove: boolean;
}

export interface ModeratedCommentListType {
  /** Newest first. */
  comments: ModeratedCommentType[];
  /** Whether there are older ones. */
  hasMore: boolean;
}
