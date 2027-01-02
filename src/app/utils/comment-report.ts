import { CommentReportReason } from '../types/comment.type';

/** In the order in which users see them. */
export const REPORT_REASONS: { value: CommentReportReason; label: string }[] = [
  { value: 'hate', label: 'Hate or discrimination' },
  { value: 'harassment', label: 'Harassment or threats' },
  { value: 'sexual', label: 'Sexual content' },
  { value: 'spoiler', label: 'Spoiler' },
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'other', label: 'Something else' },
];

export const getReportReasonLabel = (reason: CommentReportReason): string =>
  REPORT_REASONS.find((el) => el.value === reason)?.label ?? reason;
