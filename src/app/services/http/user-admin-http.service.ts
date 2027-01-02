import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ServerResponse } from 'src/app/types/server-response.type';
import { UserListQuery } from 'src/app/types/user-admin.type';
import { generateGenericHeaders } from 'src/app/utils/route.utils';
import { AuthService } from '../data/auth.service';

/** Activity and management of all users. Only for admins. */
@Injectable({
  providedIn: 'root',
})
export class UserAdminHttpService {
  constructor(private _http: HttpClient, private _authService: AuthService) {}

  /** The last `days` days: 7, 30 or 90. */
  getOverview(days: number) {
    return this._request('GET', '/overview', { params: { days } });
  }

  getList(query: UserListQuery) {
    return this._request('GET', '', { params: query });
  }

  get(id: number) {
    return this._request('GET', `/${id}`);
  }

  setAccountType(id: number, accountType: string) {
    return this._request('PUT', `/${id}/account-type`, {
      body: { accountType },
    });
  }

  setBlocked(id: number, isBlocked: boolean) {
    return this._request('PUT', `/${id}/blocked`, { body: { isBlocked } });
  }

  activate(id: number) {
    return this._request('POST', `/${id}/activate`);
  }

  delete(id: number) {
    return this._request('DELETE', `/${id}`);
  }

  private _request(
    method: string,
    path: string,
    options: { params?: any; body?: any } = {}
  ): Observable<ServerResponse> {
    return this._http
      .request<ServerResponse>(
        method,
        `${environment.apiUrl}admin/users${path}`,
        { ...options, headers: generateGenericHeaders(this._authService) }
      )
      .pipe(catchError((err) => of(err.error as ServerResponse)));
  }
}
