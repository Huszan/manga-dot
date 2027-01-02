import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Observable } from 'rxjs';
import { AvatarType } from '../../types/avatar.type';
import { UserType } from '../../types/user.type';
import { ServerResponse } from 'src/app/types/server-response.type';

export enum AccountType {
  User = 'user',
  Administrator = 'admin',
  Moderator = 'mod',
}

export interface AuthLogoutConfig {
  logoutFromAllDevices?: boolean;
}

enum ROUTE {
  LOGIN = 'login',
  TOKEN_LOGIN = 'login/token',
  LOGOUT = 'logout',
  REGISTER = 'register',
  ACTIVATE = 'activate',
  RESEND = 'resendActivation',
  FORGOT_PASSWORD = 'forgotPassword',
  RESET_PASSWORD = 'resetPassword',
  DATE_OF_BIRTH = 'user/date-of-birth',
  AVATAR = 'user/avatar',
  AVATAR_FACES = 'avatars',
}

@Injectable({
  providedIn: 'root',
})
export class AuthHttpService {
  private readonly _domain;

  constructor(private http: HttpClient) {
    this._domain = environment.apiUrl;
  }

  private _routeUrl(route: ROUTE): URL {
    return new URL(this._domain + route);
  }

  register(user: UserType): Observable<ServerResponse> {
    return this.http.post(this._routeUrl(ROUTE.REGISTER).toString(), {
      user: user,
      activateUrl: document.URL.replace('register', 'activate'),
    }) as Observable<ServerResponse>;
  }

  login(email: string, password: string): Observable<ServerResponse> {
    return this.http.post(this._routeUrl(ROUTE.LOGIN).toString(), {
      email: email,
      password: password,
    }) as Observable<ServerResponse>;
  }

  loginToken(authToken: string): Observable<ServerResponse> {
    return this.http.post(this._routeUrl(ROUTE.TOKEN_LOGIN).toString(), {
      token: authToken,
    }) as Observable<ServerResponse>;
  }

  // The token is an argument because AuthService depends on this service, so
  // injecting it here would be circular.
  logout(
    id: number,
    config?: AuthLogoutConfig,
    authToken?: string
  ): Observable<ServerResponse> {
    let headers = new HttpHeaders();
    if (config?.logoutFromAllDevices && authToken) {
      headers = headers.set('Authorization', `Bearer ${authToken}`);
    }
    return this.http.post(
      this._routeUrl(ROUTE.LOGOUT).toString(),
      {
        id: id,
        config: config,
      },
      { headers }
    ) as Observable<ServerResponse>;
  }

  activate(code: string): Observable<ServerResponse> {
    return this.http.post(this._routeUrl(ROUTE.ACTIVATE).toString(), {
      code: code,
    }) as Observable<ServerResponse>;
  }

  resend(email: string, activateUrl: string): Observable<ServerResponse> {
    return this.http.post(this._routeUrl(ROUTE.RESEND).toString(), {
      email: email,
      activateUrl: activateUrl,
    }) as Observable<ServerResponse>;
  }

  forgotPassword(email: string): Observable<ServerResponse> {
    return this.http.post(this._routeUrl(ROUTE.FORGOT_PASSWORD).toString(), {
      email: email,
    }) as Observable<ServerResponse>;
  }

  resetPassword(
    token: string,
    newPassword: string
  ): Observable<ServerResponse> {
    return this.http.post(this._routeUrl(ROUTE.RESET_PASSWORD).toString(), {
      token: token,
      newPassword: newPassword,
    }) as Observable<ServerResponse>;
  }

  setDateOfBirth(
    dateOfBirth: string,
    authToken?: string
  ): Observable<ServerResponse> {
    return this.http.put(
      this._routeUrl(ROUTE.DATE_OF_BIRTH).toString(),
      { dateOfBirth },
      {
        headers: new HttpHeaders().set('Authorization', `Bearer ${authToken}`),
      }
    ) as Observable<ServerResponse>;
  }

  getAvatarFaces(): Observable<ServerResponse> {
    return this.http.get(
      this._routeUrl(ROUTE.AVATAR_FACES).toString()
    ) as Observable<ServerResponse>;
  }

  setAvatar(
    avatar: AvatarType | null,
    authToken?: string
  ): Observable<ServerResponse> {
    return this.http.put(
      this._routeUrl(ROUTE.AVATAR).toString(),
      { avatar },
      {
        headers: new HttpHeaders().set('Authorization', `Bearer ${authToken}`),
      }
    ) as Observable<ServerResponse>;
  }
}
