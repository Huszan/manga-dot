/** A user as admins see them. Never has the date of birth. */
export interface UserListItemType {
  id: number;
  name: string;
  email: string;
  accountType: string;
  isVerified: boolean;
  isBlocked: boolean;
  /** ISO date, or null for accounts from before it was saved. */
  createdAt: string | null;
  /** ISO date, or null when nothing is known. */
  lastActiveAt: string | null;
  /** Manga with reading progress. */
  mangaCount: number;
  likeCount: number;
}

export interface UserDayType {
  /** YYYY-MM-DD in UTC. */
  day: string;
  activeUsers: number;
  newUsers: number;
  chaptersRead: number;
}

/** The chapter a user read last in one manga. */
export interface UserReadingType {
  userId: number;
  userName: string;
  mangaId: number;
  mangaName: string;
  /** Null when the chapter is not known or was deleted. */
  chapterName: string | null;
  readAt: string | null;
}

export type UserTotalsType = Omit<UserDayType, 'day'>;

export interface UserOverviewType {
  /** First day with recorded activity, or null. */
  recordedSince: string | null;
  users: { total: number; unverified: number; blocked: number };
  current: UserTotalsType;
  /** The period before, or null when it was not recorded completely. */
  previous: UserTotalsType | null;
  /** Every day of the period, oldest first. */
  days: UserDayType[];
  recentReading: UserReadingType[];
}

export interface UserDetailType {
  user: UserListItemType;
  days: { day: string; chaptersRead: number }[];
  recentReading: UserReadingType[];
}

/** What the list of users can be limited to and sorted by. */
export interface UserListQuery {
  search: string;
  status: '' | 'active' | 'unverified' | 'blocked';
  accountType: string;
  sort: 'active' | 'newest' | 'oldest' | 'name';
  page: number;
  pageSize: number;
}
