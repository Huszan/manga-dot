import { APP_INITIALIZER, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

import { MatLegacySlideToggleModule as MatSlideToggleModule } from '@angular/material/legacy-slide-toggle';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatLegacyAutocompleteModule as MatAutocompleteModule } from '@angular/material/legacy-autocomplete';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatLegacyButtonModule as MatButtonModule } from '@angular/material/legacy-button';
import { MatIconModule } from '@angular/material/icon';
import { MatLegacyMenuModule as MatMenuModule } from '@angular/material/legacy-menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MangaBrowseComponent } from './components/manga/manga-browse/manga-browse.component';
import { MangaService } from './services/data/manga.service';
import { MangaHttpService } from './services/http/manga-http.service';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { MatLegacyCardModule as MatCardModule } from '@angular/material/legacy-card';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatLegacyListModule as MatListModule } from '@angular/material/legacy-list';
import { MatLegacyInputModule as MatInputModule } from '@angular/material/legacy-input';
import { MatLegacyProgressBarModule as MatProgressBarModule } from '@angular/material/legacy-progress-bar';
import { MatLegacyProgressSpinnerModule as MatProgressSpinnerModule } from '@angular/material/legacy-progress-spinner';
import { NavbarComponent } from './components/nav/navbar/navbar.component';
import { SidenavComponent } from './components/nav/sidenav/sidenav.component';
import { MangaDisplayComponent } from './components/manga/manga-display/manga-display.component';
import { MangaChapterComponent } from './components/manga/manga-chapter/manga-chapter.component';
import { MatLegacySnackBarModule as MatSnackBarModule } from '@angular/material/legacy-snack-bar';
import { MangaFormComponent } from './components/manga/manga-form/manga-form.component';
import { ReactiveFormsModule } from '@angular/forms';
import { FullScreenLoaderComponent } from './components/global/full-screen-loader/full-screen-loader.component';
import { MatLegacySliderModule as MatSliderModule } from '@angular/material/legacy-slider';
import { LoginFormComponent } from './components/auth/login-form/login-form.component';
import { RegisterFormComponent } from './components/auth/register-form/register-form.component';
import { ActivateAccountComponent } from './components/auth/activate-account/activate-account.component';
import { ResendActivateFormComponent } from './components/auth/resend-activate-form/resend-activate-form.component';
import { MatLegacyDialogModule as MatDialogModule } from '@angular/material/legacy-dialog';
import { ForgotPasswordDialogComponent } from './components/auth/forgot-password-dialog/forgot-password-dialog.component';
import { ResetPasswordFormComponent } from './components/auth/reset-password-form/reset-password-form.component';
import { HomeViewComponent } from './components/views/home-view/home-view.component';
import { MatLegacySelectModule as MatSelectModule } from '@angular/material/legacy-select';
import { MatLegacyCheckboxModule as MatCheckboxModule } from '@angular/material/legacy-checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { AuthGuard } from './services/auth-guard.service';
import { MangaCoverListComponent } from './components/manga/manga-cover-list/manga-cover-list.component';
import { MangaCoverTileComponent } from './components/manga/manga-cover-tile/manga-cover-tile.component';
import { MatLegacyPaginatorModule as MatPaginatorModule } from '@angular/material/legacy-paginator';
import { MatLegacyTabsModule as MatTabsModule } from '@angular/material/legacy-tabs';
import { MatLegacyChipsModule as MatChipsModule } from '@angular/material/legacy-chips';
import { NgxSkeletonLoaderModule } from 'ngx-skeleton-loader';
import { MangaSearchBarComponent } from './components/manga/manga-search-bar/manga-search-bar.component';
import { ContactFormComponent } from './components/views/contact-form/contact-form.component';
import { FooterComponent } from './components/nav/footer/footer.component';
import { MangaCarouselComponent } from './components/manga/manga-carousel/manga-carousel.component';
import { InViewDirective } from './directives/in-view.directive';
import { ReadMoreComponent } from './components/global/read-more/read-more.component';
import { MangaCoverTileProgressComponent } from './components/manga/manga-cover-tile-progress/manga-cover-tile-progress.component';
import { AuthService } from './services/data/auth.service';
import { ConfirmDialogComponent } from './components/global/confirm-dialog/confirm-dialog.component';
import { MangaCoverTileActionBarComponent } from './components/manga/manga-cover-tile-action-bar/manga-cover-tile-action-bar.component';
import { MangaCoverTileProgressBarComponent } from './components/manga/manga-cover-tile-progress-bar/manga-cover-tile-progress-bar.component';
import { ExpendableContentDirective } from './directives/expendable-content.directive';
import { MangaSourcesComponent } from './components/manga/manga-sources/manga-sources.component';
import { ImageContainerComponent } from './components/global/image-container/image-container.component';
import { HorizontalScrollDirective } from './directives/horizontal-scroll.directive';
import { ContentMessageComponent } from './components/global/content-message/content-message.component';
import { TechnicalDifficultiesComponent } from './components/global/technical-difficulties/technical-difficulties.component';
import { AgeRestrictionComponent } from './components/manga/age-restriction/age-restriction.component';
import { DateOfBirthFormComponent } from './components/auth/date-of-birth-form/date-of-birth-form.component';
import { ServerStatusInterceptor } from './services/server-status.interceptor';

function initializeApp(authService: AuthService) {
  return () => authService.initialize();
}

@NgModule({
  declarations: [
    AppComponent,
    MangaBrowseComponent,
    NavbarComponent,
    SidenavComponent,
    MangaDisplayComponent,
    MangaChapterComponent,
    MangaFormComponent,
    MangaSourcesComponent,
    FullScreenLoaderComponent,
    LoginFormComponent,
    RegisterFormComponent,
    ActivateAccountComponent,
    ResendActivateFormComponent,
    ForgotPasswordDialogComponent,
    ResetPasswordFormComponent,
    HomeViewComponent,
    MangaCoverListComponent,
    MangaCoverTileComponent,
    MangaSearchBarComponent,
    ContactFormComponent,
    FooterComponent,
    MangaCarouselComponent,
    InViewDirective,
    ReadMoreComponent,
    MangaCoverTileProgressComponent,
    ConfirmDialogComponent,
    MangaCoverTileActionBarComponent,
    MangaCoverTileProgressBarComponent,
    ExpendableContentDirective,
    ImageContainerComponent,
    HorizontalScrollDirective,
    ContentMessageComponent,
    TechnicalDifficultiesComponent,
    AgeRestrictionComponent,
    DateOfBirthFormComponent,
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
    HttpClientModule,
    MatCardModule,
    DragDropModule,
    MatListModule,
    MatInputModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    ReactiveFormsModule,
    MatSliderModule,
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
