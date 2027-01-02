import { AvatarType } from './avatar.type';
import { LikeType } from './like.type';

export interface UserType {
  id?: number;
  name: string;
  email: string;
  password: string;
  isVerified: boolean;
  accountType: string;
  authToken?: string;
  likes: LikeType[];
  /** YYYY-MM-DD, or null when it was never entered. */
  dateOfBirth?: string | null;
  /** Null shows the first letter of the name instead. */
  avatar?: AvatarType | null;
  /** Others see it instead of the name. Null without one. */
  displayName?: string | null;
}
