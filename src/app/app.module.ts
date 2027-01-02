import { APP_INITIALIZER, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { GenreTileComponent } from './components/manga/genre-tile/genre-tile.component';
import { MangaBrowseComponent } from './components/manga/manga-browse/manga-browse.component';
import { MangaService } from './services/data/manga.service';
import { MangaHttpService } from './services/http/manga-http.service';
import {
  HTTP_INTERCEPTORS,
  provideHttpClient,
  withInterceptorsFromDi,
} from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { NavbarComponent } from './components/nav/navbar/navbar.component';
import { SidenavComponent } from './components/nav/sidenav/sidenav.component';
import { MangaDisplayComponent } from './components/manga/manga-display/manga-display.component';
import { MangaChapterListComponent } from './components/manga/manga-chapter-list/manga-chapter-list.component';
import { MangaCommentsComponent } from './components/manga/manga-comments/manga-comments.component';
import { CommentReportComponent } from './components/manga/manga-comments/comment-report/comment-report.component';
import { CommentFormComponent } from './components/manga/manga-comments/comment-form/comment-form.component';
import { MangaFavoritesComponent } from './components/manga/manga-favorites/manga-favorites.component';
import { FavoriteButtonComponent } from './components/manga/favorite-button/favorite-button.component';
import { LikeButtonComponent } from './components/manga/like-button/like-button.component';
import { MangaChapterComponent } from './components/manga/manga-chapter/manga-chapter.component';
import { ReaderEndComponent } from './components/manga/reader-end/reader-end.component';
import { ReaderPositionComponent } from './components/manga/reader-position/reader-position.component';
import { ReaderSettingsComponent } from './components/manga/reader-settings/reader-settings.component';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { SavedCoversComponent } from './components/manga/saved-covers/saved-covers.component';
import { CoverSuggestionsComponent } from './components/manga/cover-suggestions/cover-suggestions.component';
import { MangaFormComponent } from './components/manga/manga-form/manga-form.component';
import { ReactiveFormsModule } from '@angular/forms';
import { FullScreenLoaderComponent } from './components/global/full-screen-loader/full-screen-loader.component';
import { LoginFormComponent } from './components/auth/login-form/login-form.component';
import { RegisterFormComponent } from './components/auth/register-form/register-form.component';
import { ActivateAccountComponent } from './components/auth/activate-account/activate-account.component';
import { ResendActivateFormComponent } from './components/auth/resend-activate-form/resend-activate-form.component';
import { MatDialogModule } from '@angular/material/dialog';
import { ForgotPasswordDialogComponent } from './components/auth/forgot-password-dialog/forgot-password-dialog.component';
import { ResetPasswordFormComponent } from './components/auth/reset-password-form/reset-password-form.component';
import { HomeViewComponent } from './components/views/home-view/home-view.component';
import { HomeSpotlightComponent } from './components/views/home-spotlight/home-spotlight.component';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { AuthGuard } from './services/auth-guard.service';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { NgxSkeletonLoaderModule } from 'ngx-skeleton-loader';
import { MangaSearchBarComponent } from './components/manga/manga-search-bar/manga-search-bar.component';
import { ContactFormComponent } from './components/views/contact-form/contact-form.component';
import { FooterComponent } from './components/nav/footer/footer.component';
import { MangaCarouselComponent } from './components/manga/manga-carousel/manga-carousel.component';
import { MangaCarouselTileComponent } from './components/manga/manga-carousel-tile/manga-carousel-tile.component';
import { InViewDirective } from './directives/in-view.directive';
import { ReadMoreComponent } from './components/global/read-more/read-more.component';
import { AuthService } from './services/data/auth.service';
import { ConfirmDialogComponent } from './components/global/confirm-dialog/confirm-dialog.component';
import { MangaSourcesComponent } from './components/manga/manga-sources/manga-sources.component';
import { SourceLibraryComponent } from './components/manga/manga-sources/source-library/source-library.component';
import { ImageContainerComponent } from './components/global/image-container/image-container.component';
import { ContentMessageComponent } from './components/global/content-message/content-message.component';
import { TechnicalDifficultiesComponent } from './components/global/technical-difficulties/technical-difficulties.component';
import { AgeRestrictionComponent } from './components/manga/age-restriction/age-restriction.component';
import { AvatarPickerComponent } from './components/auth/avatar-picker/avatar-picker.component';
import { UserAvatarComponent } from './components/global/user-avatar/user-avatar.component';
import { DateOfBirthFormComponent } from './components/auth/date-of-birth-form/date-of-birth-form.component';
import { BannedUsersComponent } from './components/admin/banned-users/banned-users.component';
import { CommentModerationComponent } from './components/admin/comment-moderation/comment-moderation.component';
import { UserDashboardComponent } from './components/admin/user-dashboard/user-dashboard.component';
import { UserDetailComponent } from './components/admin/user-detail/user-detail.component';
import { UserStatusComponent } from './components/admin/user-status/user-status.component';
import { DayChartComponent } from './components/admin/day-chart/day-chart.component';
import { ServerStatusInterceptor } from './services/server-status.interceptor';

function initializeApp(authService: AuthService) {
  return () => authService.initialize();
}

@NgModule({
  declarations: [
    AppComponent,
    MangaBrowseComponent,
    GenreTileComponent,
    NavbarComponent,
    SidenavComponent,
    MangaDisplayComponent,
    MangaChapterListComponent,
    MangaCommentsComponent,
    CommentFormComponent,
    CommentReportComponent,
    LikeButtonComponent,
    FavoriteButtonComponent,
    MangaChapterComponent,
    ReaderEndComponent,
    ReaderPositionComponent,
    ReaderSettingsComponent,
    CoverSuggestionsComponent,
    SavedCoversComponent,
    MangaFormComponent,
    MangaSourcesComponent,
    SourceLibraryComponent,
    FullScreenLoaderComponent,
    LoginFormComponent,
    RegisterFormComponent,
    ActivateAccountComponent,
    ResendActivateFormComponent,
    ForgotPasswordDialogComponent,
    ResetPasswordFormComponent,
    HomeViewComponent,
    HomeSpotlightComponent,
    MangaSearchBarComponent,
    ContactFormComponent,
    FooterComponent,
    MangaCarouselComponent,
    MangaCarouselTileComponent,
    MangaFavoritesComponent,
    InViewDirective,
    ReadMoreComponent,
    ConfirmDialogComponent,
    ImageContainerComponent,
    ContentMessageComponent,
    TechnicalDifficultiesComponent,
    AgeRestrictionComponent,
    DateOfBirthFormComponent,
    AvatarPickerComponent,
    UserAvatarComponent,
    CommentModerationComponent,
    BannedUsersComponent,
    UserDashboardComponent,
    UserDetailComponent,
    UserStatusComponent,
    DayChartComponent,
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    BrowserAnimationsModule,
    MatSlideToggleModule,
    MatToolbarModule,
    MatButtonToggleModule,
    MatAutocompleteModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatSidenavModule,
    MatCardModule,
    DragDropModule,
    MatInputModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatSelectModule,
    MatCheckboxModule,
    MatExpansionModule,
    MatPaginatorModule,
    MatTabsModule,
    MatChipsModule,
    NgxSkeletonLoaderModule,
  ],
  providers: [
    provideHttpClient(withInterceptorsFromDi()),
    MangaService,
    MangaHttpService,
    AuthGuard,
    AuthService,
    {
      provide: APP_INITIALIZER,
      useFactory: initializeApp,
      deps: [AuthService],
      multi: true,
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: ServerStatusInterceptor,
      multi: true,
    },
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}
