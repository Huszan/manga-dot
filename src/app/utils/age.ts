import { AbstractControl, ValidatorFn, Validators } from '@angular/forms';
import { UserType } from '../types/user.type';

const ADULT_AGE = 18;

/** The earliest date of birth that the backend accepts. */
export const MIN_DATE_OF_BIRTH = '1900-01-01';

// Dates are YYYY-MM-DD in UTC, as in the backend, and can be compared as text
const toDateText = (date: Date) => date.toISOString().slice(0, 10);

/** The latest date of birth that the backend accepts, which is yesterday. */
export const getMaxDateOfBirth = () =>
  toDateText(new Date(Date.now() - 24 * 60 * 60 * 1000));

/** For the text of a date input, which is empty unless it is a real date. */
export const dateOfBirthValidators: ValidatorFn[] = [
  Validators.required,
  ({ value }: AbstractControl<string>) =>
    !value || (value >= MIN_DATE_OF_BIRTH && value <= getMaxDateOfBirth())
      ? null
      : { dateOfBirth: true },
];

function isAdult(dateOfBirth: string): boolean {
  const today = toDateText(new Date());
  const latest = `${Number(today.slice(0, 4)) - ADULT_AGE}${today.slice(4)}`;
  return dateOfBirth <= latest;
}

/** Only for what is shown. The backend decides who gets the content. */
export function canReadMature(user: UserType | null): boolean {
  if (!user) return false;
  if (user.accountType === 'admin') return true;
  return !!user.dateOfBirth && isAdult(user.dateOfBirth);
}
