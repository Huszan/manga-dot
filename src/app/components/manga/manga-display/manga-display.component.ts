import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription, switchMap } from 'rxjs';
import { AuthService } from 'src/app/services/data/auth.service';
import { FavoriteService } from 'src/app/services/data/favorite.service';
import { MangaService } from 'src/app/services/data/manga.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { SimilarMangaService } from 'src/app/services/data/similar-manga.service';
import { MangaHttpService } from 'src/app/services/http/manga-http.service';
import { LikeType } from 'src/app/types/like.type';
import { MangaType } from 'src/app/types/manga.type';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { AgeRestriction } from 'src/app/types/server-response.type';
import { UserType } from 'src/app/types/user.type';
import { canReadMature } from 'src/app/utils/age';
import { useConfirmDialog } from 'src/app/utils/base';
import { MangaCarouselItem } from '../manga-carousel/manga-carousel.component';

const GENERIC_ERROR = 'Something went wrong. Try again later.';
const ALT_NAMES_SHOWN = 6;
/** Longer names do not fit in the button. */
const MAX_BUTTON_NAME = 24;

@Component({
  selector: 'app-manga-display',
  standalone: false,
  templateUrl: './manga-display.component.html',
  styleUrls: ['./manga-display.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaDisplayComponent implements OnInit, OnDestroy {
  mangaId!: number;
  manga: MangaType | null = null;
  user: UserType | null = null;
  readProgress: ReadProgressType | null = null;
  loadError: string | null = null;
  restriction: AgeRestriction | null = null;

  /** Undefined while loading, and empty when there are none. */
  similar?: MangaCarouselItem[];

  areAllNamesShown = false;

  private _similarRequest$ = new Subject<MangaType>();
  private _similarId?: number;
  private _isLiking = false;
  private _isSavingFavorite = false;
  private _subs = new Subscription();

  constructor(
    public dialog: MatDialog,
    private route: ActivatedRoute,
    private router: Router,
    private mangaService: MangaService,
    private mangaHttp: MangaHttpService,
    private _similarManga: SimilarMangaService,
    private _cdr: ChangeDetectorRef,
    private _auth: AuthService,
    private _snackbar: MatSnackBar,
    private _title: Title,
    private _readProgressService: ReadProgressService,
    private _favoriteService: FavoriteService
  ) {}

  ngOnInit() {
    this._subs.add(
      this._similarRequest$
        .pipe(switchMap((manga) => this._similarManga.getSimilar(manga)))
        .subscribe((list) => {
          this.similar = list.map((manga) => ({ manga }));
          this._cdr.markForCheck();
        })
    );
    this._subs.add(
      this._auth.currentUser$.subscribe((user) => {
        this.user = user;
        this._update();
      })
    );
    // Other manga can be opened from this page, which then stays the same
    this._subs.add(
      this.route.paramMap.subscribe((params) =>
        this._open(Number(params.get('id')))
      )
    );
    this._subs.add(
      this.mangaService.selectedManga$.subscribe((manga) => {
        // The next manga is set before its page is opened
        if (manga && manga.id !== this.mangaId) return;
        this.manga = manga;
        this._update();
      })
    );
    this._subs.add(
      this.mangaService.loadError$.subscribe((error) => {
        this.loadError = error;
        this._cdr.markForCheck();
      })
    );
    this._subs.add(
      this.mangaService.restriction$.subscribe((restriction) => {
        this.restriction = restriction;
        this._cdr.markForCheck();
      })
    );
    this._subs.add(
      this.mangaService.accessChange$.subscribe(() =>
        this.mangaService.requestChapters(this.mangaId)
      )
    );
    this._subs.add(
      this._readProgressService.readProgressList$.subscribe(() =>
        this._update()
      )
    );
    this._subs.add(
      this._favoriteService.favorites$.subscribe(() => this._cdr.markForCheck())
    );
  }

  private _open(mangaId: number) {
    this.mangaId = mangaId;
    this.similar = undefined;
    this._similarId = undefined;
    this.areAllNamesShown = false;

    const selected = this.mangaService.selectedManga$.value;
    this.manga = selected?.id === mangaId ? selected : null;
    if (!this.manga?.chapters) this.mangaService.requestChapters(mangaId);
    this._update();
  }

  /** Call it after the manga, the user or the progress changed. */
  private _update() {
    this.readProgress =
      this._readProgressService.readProgressList$.value?.find(
        (el) => el.mangaId === this.mangaId
      ) ?? null;

    const manga = this.canShowManga ? this.manga : null;
    this._title.setTitle(manga ? `Manga dot | ${manga.name}` : 'Manga dot');
    if (manga && this._similarId !== manga.id) {
      this._similarId = manga.id;
      this._similarRequest$.next(manga);
    }
    this._cdr.markForCheck();
  }

  /**
   * A manga from a list is shown before the backend checked the user's age. A
   * mature one has to wait for its answer.
   */
  get canShowManga(): boolean {
    if (!this.manga) return false;
    return (
      !this.manga.isMature || !!this.manga.chapters || canReadMature(this.user)
    );
  }

  get isAdmin(): boolean {
    return this.user?.accountType === 'admin';
  }

  get altNames(): string[] {
    const names = this.manga?.altNames ?? [];
    return this.areAllNamesShown ? names : names.slice(0, ALT_NAMES_SHOWN);
  }

  /** The name of the chapter to continue, without its title. */
  get continueLabel(): string {
    const chapter = this.manga?.chapters?.[this.readProgress!.lastReadChapter];
    const name = chapter?.name.split(':')[0].trim();
    return `Continue ${
      name && name.length <= MAX_BUTTON_NAME ? name : 'reading'
    }`;
  }

  get isLikedByUser(): boolean {
    return !!this.manga?.likes.some((like) => like.userId === this.user?.id);
  }

  onLike() {
    if (!this.user) {
      this._showMessage('You need to be logged in');
      return;
    }
    // A second click would take the like back
    if (this._isLiking) return;
    this._isLiking = true;
    const mangaId = this.manga!.id!;
    const like: LikeType = { mangaId, userId: this.user.id! };
    this.mangaHttp.likeManga(like).subscribe(async (res) => {
      if (res?.status === 'success')
        await this.mangaService.updateLikes(mangaId);
      else this._showMessage(res?.message);
      this._isLiking = false;
    });
  }

  get isFavorite(): boolean {
    return this._favoriteService.isFavorite(this.mangaId);
  }

  async onFavorite() {
    if (!this.user) {
      this.router.navigate(['/login'], {
        queryParams: { returnUrl: this.router.url },
      });
      this._showMessage('Log in to keep favorites');
      return;
    }
    if (this._isSavingFavorite) return;
    this._isSavingFavorite = true;
    const isSaved = await this._favoriteService.setFavorite(
      this.manga!,
      !this.isFavorite
    );
    this._isSavingFavorite = false;
    if (!isSaved) this._showMessage();
  }

  onProgressReset() {
    const id = this.readProgress?.id;
    if (!id) return;
    useConfirmDialog(
      this.dialog,
      {
        title: 'Reset your reading progress?',
        desc: `All chapters will be shown as unread. This action can't be reversed.`,
      },
      () =>
        this._readProgressService
          .removeProgress(id)
          .then((isRemoved) =>
            this._showMessage(isRemoved ? 'Reading progress reset' : undefined)
          )
    );
  }

  private _showMessage(message = GENERIC_ERROR) {
    this._snackbar.open(message, 'Close', { duration: 4000 });
  }

  onVisibilityClick() {
    if (this.manga!.isPrivate) {
      useConfirmDialog(
        this.dialog,
        {
          title: this.manga!.isMature
            ? 'Make this mature manga public?'
            : 'Make this manga public?',
          desc: this.manga!.isMature
            ? 'It is mature. Everyone will see it in lists with a blurred cover, but only adults will be able to read it.'
            : 'Everyone will be able to see and read it.',
        },
        () => this._setVisibility(false)
      );
    } else {
      this._setVisibility(true);
    }
  }

  private _setVisibility(isPrivate: boolean) {
    const id = this.manga!.id!;
    this.mangaHttp.setVisibility(id, isPrivate).subscribe((res) => {
      const manga = this.mangaService.selectedManga$.value;
      if (res?.status === 'success' && manga?.id === id)
        this.mangaService.selectedManga$.next({ ...manga, isPrivate });
      this._showMessage(res?.message);
    });
  }

  onDelete() {
    useConfirmDialog(
      this.dialog,
      {
        title: 'Are you sure you want to delete this manga?',
        desc: 'This action is permanent and cannot be reversed!',
      },
      () => this.deleteManga()
    );
  }

  private deleteManga() {
    if (!this.isAdmin) return;
    this.mangaHttp.removeManga(this.manga).subscribe((res) => {
      if (res?.status !== 'success') {
        this._showMessage(res?.message);
        return;
      }
      this.router
        .navigate(['/'])
        .then(() => this._showMessage(res.message || 'Manga removed'));
    });
  }

  ngOnDestroy() {
    this._subs.unsubscribe();
  }
}
