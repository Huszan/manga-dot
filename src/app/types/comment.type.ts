import { AvatarType } from './avatar.type';

export type CommentStatusType = 'visible' | 'pending' | 'refused' | 'removed';

export const COMMENT_REPORT_REASONS = [
  'hate',
  'harassment',
  'sexual',
  'spoiler',
  'spam',
  'other',
] as const;
export type CommentReportReason = (typeof COMMENT_REPORT_REASONS)[number];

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
  /** Plain text, which can have line breaks. Empty without an author, and when refused or removed. */
  text: string;
  createdAt: string;
  /** Null when the text was never changed. */
  editedAt: string | null;
  /** Null when the comment is deleted or hidden, but has replies. */
  author: CommentAuthorType | null;
  /**
   * Others only get `visible` ones. Its author is told when it waits for a moderator,
   * and when one refused or removed it.
   */
  status: CommentStatusType;
  /** Whether this user may remove it as a moderator. */
  canRemove: boolean;
  /** Whether this user may ban its author as a moderator. */
  canBan: boolean;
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

/** Only for moderators. */
export interface ModeratedReportType {
  reason: CommentReportReason;
  note: string | null;
  reporterName: string;
  createdAt: string;
}

/** A comment or reply as moderators see it, always with its text. */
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
  status: CommentStatusType;
  /** The words it was held for, or null when it was not held or was approved. */
  heldFor: string | null;
  /** Those that nobody has reviewed yet, oldest first. */
  reports: ModeratedReportType[];
  /** Who approved, kept, refused or removed it. Null when nobody did. */
  review: {
    /** Null when the account was deleted. */
    moderatorName: string | null;
    reviewedAt: string;
  } | null;
  canRemove: boolean;
  /** Whether this moderator may ban its author, who is not banned yet. */
  canBan: boolean;
}

export interface ModeratedCommentListType {
  comments: ModeratedCommentType[];
  /** Whether there are others after these. */
  hasMore: boolean;
}

/** What is left to do for a moderator. */
export interface ModerationCountType {
  /** Held by the filter. */
  waiting: number;
  /** Comments and not reports. */
  reported: number;
}
