import { NgModule } from '@angular/core';
import { ExtraOptions, RouterModule, Routes } from '@angular/router';
import { MangaDisplayComponent } from './components/manga/manga-display/manga-display.component';
import { MangaChapterComponent } from './components/manga/manga-chapter/manga-chapter.component';
import { MangaFormComponent } from './components/manga/manga-form/manga-form.component';
import { LoginFormComponent } from './components/auth/login-form/login-form.component';
import { RegisterFormComponent } from './components/auth/register-form/register-form.component';
import { ActivateAccountComponent } from './components/auth/activate-account/activate-account.component';
import { ResetPasswordFormComponent } from './components/auth/reset-password-form/reset-password-form.component';
import { HomeViewComponent } from './components/views/home-view/home-view.component';
import { MangaBrowseComponent } from './components/manga/manga-browse/manga-browse.component';
import { AuthGuard } from './services/auth-guard.service';
import { AuthService } from './services/data/auth.service';
import { UserType } from './types/user.type';
import { BehaviorSubject } from 'rxjs';
import { ContactFormComponent } from './components/views/contact-form/contact-form.component';
import { MangaSourcesComponent } from './components/manga/manga-sources/manga-sources.component';
import { CommentModerationComponent } from './components/admin/comment-moderation/comment-moderation.component';
import { UserDashboardComponent } from './components/admin/user-dashboard/user-dashboard.component';

const routes: Routes = [
  {
    title: 'Manga dot | Home',
    path: '',
    data: { icon: 'home', sidebarDisplay: 'Home' },
    component: HomeViewComponent,
  },
  {
    title: 'Manga dot | Browse',
    path: 'manga/browse',
    data: { icon: 'manage_search', sidebarDisplay: 'Browse' },
    component: MangaBrowseComponent,
  },
  {
    title: 'Manga dot | Add manga',
    path: 'manga/add',
    canActivate: [AuthGuard],
    data: {
      roles: ['admin'],
      icon: 'add',
      sidebarDisplay: 'Add manga',
      sidebarGroup: 'manage',
    },
    component: MangaFormComponent,
  },
  {
    title: 'Manga dot | Sources',
    path: 'manga/sources',
    canActivate: [AuthGuard],
    data: {
      roles: ['admin'],
      icon: 'cloud_download',
      sidebarDisplay: 'Sources',
      sidebarGroup: 'manage',
    },
    component: MangaSourcesComponent,
  },
  {
    title: 'Manga dot | Users',
    path: 'admin/users',
    canActivate: [AuthGuard],
    data: {
      roles: ['admin'],
      icon: 'group',
      sidebarDisplay: 'Users',
      sidebarGroup: 'manage',
    },
    component: UserDashboardComponent,
  },
  {
    title: 'Manga dot | Moderation',
    path: 'moderation',
    canActivate: [AuthGuard],
    data: {
      roles: ['admin', 'mod'],
      icon: 'shield',
      sidebarDisplay: 'Moderation',
      sidebarGroup: 'manage',
    },
    component: CommentModerationComponent,
  },
  {
    title: 'Manga dot | Edit manga',
    path: 'manga/:id/edit',
    canActivate: [AuthGuard],
    data: { roles: ['admin'] },
    component: MangaFormComponent,
  },
  {
    title: 'Manga dot | Contact',
    path: 'contact',
    data: {
      icon: 'email',
      sidebarDisplay: 'Contact',
      sidebarGroup: 'bottom',
    },
    component: ContactFormComponent,
  },
  {
    // Without a title here, because the page sets it to the name of the manga
    path: 'manga/:id',
    component: MangaDisplayComponent,
  },
  {
    // Sets its title too
    path: 'manga/:id/:chapter',
    component: MangaChapterComponent,
  },
  {
    title: 'Manga dot | Login',
    path: 'login',
    component: LoginFormComponent,
  },
  {
    title: 'Manga dot | Register',
    path: 'register',
    component: RegisterFormComponent,
  },
  {
    path: 'activate',
    component: ActivateAccountComponent,
  },
  {
    title: 'Manga dot | Reset password',
    path: 'resetPassword',
    component: ResetPasswordFormComponent,
  },
  { title: 'Manga dot | Redirect', path: '**', redirectTo: '' },
];

const routerOptions: ExtraOptions = {
  scrollPositionRestoration: 'enabled',
  anchorScrolling: 'enabled',
};

@NgModule({
  imports: [RouterModule.forRoot(routes, routerOptions)],
  exports: [RouterModule],
})
export class AppRoutingModule {
  availableRoutes = new BehaviorSubject<Routes>([]);

  get homeRoute() {
    return this.availableRoutes.value[0];
  }

  constructor(private auth: AuthService) {
    this._collectAvailableRoutes();
    auth.currentUser$.subscribe((user) => {
      this._collectAvailableRoutes(user ? user : undefined);
    });
  }

  private _collectAvailableRoutes(user?: UserType) {
    let currentAvailable: Routes = [];
    routes.forEach((el) => {
      if (el.data && el.data['sidebarDisplay']) {
        if (el.data && el.data['roles']) {
          if (el.data['roles'].includes(user?.accountType)) {
            currentAvailable.push(el);
          } else {
            return;
          }
        } else {
          currentAvailable.push(el);
        }
      }
    });
    this.availableRoutes.next(currentAvailable);
  }

  public getTitleDisplay(title: string): string {
    return title.replace('Manga dot | ', '');
  }
}
