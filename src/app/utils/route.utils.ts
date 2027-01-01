import { HttpHeaders } from '@angular/common/http';
import { AuthService } from '../services/data/auth.service';

/** For requests that work without a login but show admins more. */
export const generateOptionalHeaders = (
  _authService: AuthService
): HttpHeaders =>
  _authService.currentUser$.value?.authToken
    ? generateGenericHeaders(_authService)
    : new HttpHeaders();

export const generateGenericHeaders = (
  _authService: AuthService
): HttpHeaders => {
  let headers = new HttpHeaders();
  const authToken = _authService.currentUser$.value?.authToken;
  return headers.set('Authorization', `Bearer ${authToken}`);
};
