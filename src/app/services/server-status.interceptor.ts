import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { ServerStatusService } from './server-status.service';

/** Reports requests that failed because the backend is not available. */
@Injectable()
export class ServerStatusInterceptor implements HttpInterceptor {
  constructor(private _serverStatus: ServerStatusService) {}

  intercept(
    req: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    return next.handle(req).pipe(
      tap({
        error: (err: HttpErrorResponse) => {
          if (!req.url.startsWith(environment.apiUrl)) return;
          if (err.status !== 0 && err.status !== 503) return;
          // After other requests, such as saving a form, the page must stay as
          // it is, so that nothing the user entered is lost.
          const isLoadingPage =
            req.method === 'GET' || req.url.endsWith('login/token');
          this._serverStatus.reportFailure(err, isLoadingPage);
        },
      })
    );
  }
}
