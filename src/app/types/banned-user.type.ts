import { AvatarType } from './avatar.type';

/** A banned user as moderators see them, without the email address. */
export interface BannedUserType {
  id: number;
  /** The display name, or the username without one. */
  name: string;
  avatar: AvatarType | null;
  /** Null when it was not recorded, or that account was deleted. */
  bannedBy: string | null;
  /** ISO date, or null when it was not recorded. */
  bannedAt: string | null;
  /** Whether this moderator or admin may lift the ban. */
  canLift: boolean;
}

export interface BannedUserListType {
  /** The last one that was banned first. */
  users: BannedUserType[];
  /** Whether there are others after these. */
  hasMore: boolean;
}
