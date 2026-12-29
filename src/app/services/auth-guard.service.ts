import { Injectable } from '@angular/core';
import { AuthService } from './data/auth.service';
import { ActivatedRouteSnapshot, Router, UrlTree } from '@angular/router';
import { map, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AuthGuard {
  constructor(private auth: AuthService, private router: Router) {}

  // Blocked users are redirected. Returning false would cancel the navigation
  // and leave the page empty when it is the first one opened.
  canActivate(
    route: ActivatedRouteSnapshot
  ): Observable<boolean | UrlTree> | UrlTree {
    const authByToken = this.auth.authByToken();
    if (!authByToken) return this.router.parseUrl('/login');

    return authByToken.pipe(
      map((res) => {
        const user = res?.data;
        if (!user) return this.router.parseUrl('/login');

        const requiredRoles: string[] | undefined = route.data['roles'];
        if (!requiredRoles || requiredRoles.includes(user.accountType))
          return true;
        return this.router.parseUrl('/');
      })
    );
  }
}
