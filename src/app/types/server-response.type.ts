import { Status } from './status.type';

/** Why the user may not read a mature manga. */
export type AgeRestriction =
  | 'login_required'
  | 'birth_date_missing'
  | 'too_young';

export type ServerResponse = {
  status: Status;
  message?: string;
  data?: any;
  /** Only in a 403 for a mature manga. */
  reason?: AgeRestriction;
  /** The comment was not saved. It can be sent again for review. */
  needsReview?: boolean;
  /** The message is about this field of a form. */
  field?: 'name';
};
