import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { ChapterType } from '../../../types/chapter.type';
import { MangaType } from '../../../types/manga.type';
import { ActivatedRoute, Router } from '@angular/router';
import { MangaService } from '../../../services/data/manga.service';
import { FakeArray } from '../../../utils/fakeArray';
import { AuthService } from '../../../services/data/auth.service';
import { UserType } from '../../../types/user.type';
import { Subscription } from 'rxjs';
import { LikeType } from '../../../types/like.type';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MangaHttpService } from '../../../services/http/manga-http.service';
import { ReadProgressService } from 'src/app/services/data/read-progress.service';
import { ReadProgressType } from 'src/app/types/read-progress.type';
import { MatDialog } from '@angular/material/dialog';
import { useConfirmDialog } from 'src/app/utils/base';
import { canReadMature } from 'src/app/utils/age';
import { AgeRestriction } from 'src/app/types/server-response.type';

@Component({
  selector: 'app-manga-display',
  standalone: false,
  templateUrl: './manga-display.component.html',
  styleUrls: ['./manga-display.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MangaDisplayComponent implements OnInit, OnDestroy {
  manga: MangaType | null = null;
  user: UserType | null = null;
  readProgress: ReadProgressType | null = null;
  loadError: string | null = null;
  restriction: AgeRestriction | null = null;
  /** The chapters while an admin changes their order, else null. */
  arrangedChapters: ChapterType[] | null = null;
  isSavingOrder = false;
  readonly maxAltNamesLength = 200;

  private _userSub!: Subscription;
  private _mangaSub!: Subscription;
  private _progressSub!: Subscription;
  private _loadErrorSub!: Subscription;
  private _ageSubs = new Subscription();

  fakeArray = FakeArray;

  constructor(
    public dialog: MatDialog,
    private route: ActivatedRoute,
    private router: Router,
    private mangaService: MangaService,
    private mangaHttp: MangaHttpService,
    private _cdr: ChangeDetectorRef,
    private _auth: AuthService,
    private _snackbar: MatSnackBar,
    private _readProgressService: ReadProgressService
  ) {}

  ngOnInit() {
    this._initializeManga();
    this._initializeLoadError();
    this._initializeRestriction();
    this._initializeUser();
    this._initializeProgress();
  }

  get mangaId(): number {
    return Number(this.route.snapshot.paramMap.get('id'));
  }

  /** In one line of text. Names can contain commas. */
  get altNames(): string {
    return (this.manga?.altNames || []).join(' • ');
  }

  get imageUrl(): string {
    return this.manga!.imagePath ? this.manga!.imagePath : this.manga!.pic;
  }

  private _initializeManga() {
    if (
      this.mangaService.selectedManga$.value?.id !== this.mangaId ||
      !this.mangaService.selectedManga$.value.chapters
    ) {
      this.mangaService.requestChapters(this.mangaId);
    }
    this._mangaSub = this.mangaService.selectedManga$.subscribe((manga) => {
      this.manga = manga;
      this._cdr.detectChanges();
    });
  }

  private _initializeLoadError() {
    this._loadErrorSub = this.mangaService.loadError$.subscribe((error) => {
      this.loadError = error;
      this._cdr.detectChanges();
    });
  }

  private _initializeRestriction() {
    this._ageSubs.add(
      this.mangaService.restriction$.subscribe((restriction) => {
        this.restriction = restriction;
        this._cdr.detectChanges();
      })
    );
    this._ageSubs.add(
      this.mangaService.accessChange$.subscribe(() =>
        this.mangaService.requestChapters(this.mangaId)
      )
    );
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

  private _initializeUser() {
    this._userSub = this._auth.currentUser$.subscribe((user) => {
      this.user = user;
      this._cdr.detectChanges();
    });
  }

  private _initializeProgress() {
    this._progressSub = this._readProgressService.readProgressList$.subscribe(
      (list) => {
        this.checkProgress(list);
        this._cdr.detectChanges();
      }
    );
  }

  checkProgress(list: ReadProgressType[] | null) {
    if (!list) return;
    const progress = list?.filter((el) => el.mangaId === this.mangaId)[0];
    if (progress) {
      this.readProgress = progress;
    }
  }

  get isLikedByUser() {
    if (this.user === null) {
      return false;
    }
    for (let like of this.manga?.likes || []) {
      if (like.userId === this.user?.id) {
        return true;
      }
    }
    return false;
  }

  onLike() {
    if (!this.user) {
      this._snackbar.open('You need to be logged in', 'Close', {
        duration: 4000,
      });
      return;
    }
    const like: LikeType = {
      mangaId: this.manga?.id!,
      userId: this.user?.id!,
    };
    this.mangaHttp.likeManga(like).subscribe((res) => {
      if (res.status === 'success') {
        this.mangaService.updateLikes();
      } else if (res.message) {
        this._snackbar.open(res.message, 'Close', { duration: 4000 });
      }
    });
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
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
    });
  }

  trackChapter = (_: number, chapter: ChapterType) => chapter.id;

  onOrderEdit() {
    this.arrangedChapters = [...this.manga!.chapters!];
  }

  onChapterDrop(event: CdkDragDrop<ChapterType[]>) {
    moveItemInArray(
      this.arrangedChapters!,
      event.previousIndex,
      event.currentIndex
    );
  }

  onOrderSave() {
    this._setOrder(this.arrangedChapters!.map((el) => el.id!));
  }

  onOrderReset() {
    useConfirmDialog(
      this.dialog,
      {
        title: 'Reset the order of the chapters?',
        desc: 'The order that was set by hand will be lost.',
      },
      () => this._setOrder(null)
    );
  }

  private _setOrder(chapterIds: number[] | null) {
    const id = this.manga!.id!;
    this.isSavingOrder = true;
    this.mangaHttp.setChapterOrder(id, chapterIds).subscribe((res) => {
      this.isSavingOrder = false;
      if (res?.status === 'success') {
        this.arrangedChapters = null;
        this.mangaService.reloadChapters(id);
        // Progress is a position in the list, which has changed
        this._readProgressService.getProgress();
      }
      this._cdr.markForCheck();
      this._snackbar.open(
        res?.message || 'Something went wrong. Try again later.',
        'Close',
        { duration: 4000 }
      );
    });
  }

  onDelete() {
    useConfirmDialog(
      this.dialog,
      {
        title: 'Are you sure you want to delete this manga?',
        desc: 'This action is permament and cannot be reversed!',
      },
      () => this.deleteManga()
    );
  }

  private deleteManga() {
    if (!this.user || this.user.accountType !== 'admin') return;
    this.mangaHttp.removeManga(this.manga).subscribe((res) => {
      if (res.status === 'success') {
        this.router.navigate(['/']).then(() => {
          this._snackbar.open(
            res.message ? res.message : 'Successfuly removed manga',
            'Close',
            { duration: 4000 }
          );
        });
      } else if (res.message) {
        this._snackbar.open(
          res.message
            ? res.message
            : 'Something went wrong during removing manga',
          'Close',
          { duration: 4000 }
        );
      }
    });
  }

  ngOnDestroy() {
    this._userSub.unsubscribe();
    this._mangaSub.unsubscribe();
    this._progressSub.unsubscribe();
    this._loadErrorSub.unsubscribe();
    this._ageSubs.unsubscribe();
  }
}
