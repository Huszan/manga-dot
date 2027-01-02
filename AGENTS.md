# Agent guide

Angular 21 app (Material, RxJS, NgModules, no standalone components) for browsing
and reading manga. Its API is the separate `personal-website-backend` repo,
usually checked out at `../personal-website-backend`. Endpoints are described
there in `docs/api.md`.

## Safety

- **Never deploy without being asked.** The live site is released together with
  the API, by `scripts/deploy.js` in `personal-website-backend`. See its
  `docs/deployment.md`.
- `src/environments/` decides which API is used:

  | File                        | Used by                           | API              |
  | --------------------------- | --------------------------------- | ---------------- |
  | `environment.ts`            | `npm run serve`, `npm test`       | `localhost:3000` |
  | `environment.dev.mobile.ts` | `npm run serve-mobile`           | A LAN address    |
  | `environment.prod.ts`       | `npm run build`, releases         | **Production**   |

  Only `environment.ts` is in git. Without the others, a fresh clone cannot run
  the commands that use them. Do not delete or commit them.
- Do not serve the production configuration to try out changes: likes, progress
  and forms would reach the production API.
- The GitHub repo is public. Report security problems to the user directly, not
  in committed files, commit messages or issues.

## Working in both repos

This section is the same in `personal-website-backend` and `manga-dot`. Change it
in both.

- The repos are checked out next to each other. Only the `AGENTS.md` of the
  current one is loaded, so read the other one before working there.
- Start a task from the newest `release-*` branch, in a `feat/`, `bug/` or
  `chore/` branch with the same name in each repo it changes. Its pull request goes
  into the release branch. Do not commit to a release branch, or merge into
  `main` (backend) or `master` (manga-dot), unless the user asks.
- Both repos are released together, with the same version. Raise the major version
  when the previous frontend does not work with the new backend, the minor one for
  new features, and the patch for fixes only.
- When a change affects both, check which side must be deployed first and tell the
  user. Neither may break the version of the other that is live, unless the user
  agreed to a new major version. Open tabs then fail until they are reloaded.
- API types exist twice: `src/types` in the backend and `src/app/types` in
  manga-dot. Change them together, and `docs/api.md` in the backend with them.
- When behaviour changes, update what describes it: `docs/` in the backend,
  `AGENTS.md` in manga-dot. Remove fixed entries from the known issues.
- Commits have a short imperative subject. Never mention Claude or other AI tools
  in commits, pull requests, issues or files as their author: no co-author line
  and no "Generated with".
- The skills `create-issue`, `work-issue` and `release` cover both repos. They are
  in `.claude/skills` of the backend, which is not in git. The same folder in
  manga-dot is a link to it, so edit them only once. If the link is missing or
  broken, for example after moving the repos, create it again in PowerShell from
  manga-dot:

  ```powershell
  New-Item -ItemType Junction -Path .claude\skills -Target (Resolve-Path ..\personal-website-backend\.claude\skills)
  ```

## Commands

- Run locally: `npm run serve`, with the backend running locally (see its
  `AGENTS.md`). There is no `start` script, although the README mentions one.
  Serving goes through `scripts/serve.js`, which stops the dev server above 4 GB
  of memory (Windows only) and logs growth to `tmp/serve-memory.log`. The cause
  of the growth is unknown, so check that log if the server stops.
- Quick type check (seconds): `npx tsc -p tsconfig.app.json --noEmit`. It does
  not check templates.
- Full check, including templates: a production build outside `dist`.

  ```sh
  npx ng build --configuration production --base-href / --output-path <temp folder>
  ```

  The files are then in `<temp folder>/browser`. Without `--output-path` they are
  directly in `dist/manga-dot`, which the deploy script in the backend copies.
  Warnings about the size budgets and `lz-string` are normal. In Git Bash, prefix
  it with `MSYS_NO_PATHCONV=1`, or `/` is turned into a Windows path.
- `npm test` currently runs no tests: the suite does not compile, because the
  spec in `src/app/directives` calls a constructor without arguments. Do
  not report tests as passing. Most specs are generated stubs.
- `overrides` in `package.json` gives the Angular build tools newer major
  versions of some packages than they ask for. After changing them, check `npm ci`, a
  production build and `npm run serve`. Remove each one when Angular asks for that
  version itself. With `tar` 8, `ng add` and `ng update` only work for packages
  from the npm registry, not for git addresses or files.
- There is no linter or formatter in the project. Match the existing style:
  2 spaces, single quotes, 80 columns.

## Structure

- `services/http`: one service per API area; the only place that uses
  `HttpClient`.
- `services/data`: shared state in `BehaviorSubject`s (`currentUser$`,
  `selectedManga$`, `readProgressList$`, `favorites$`), built on the HTTP services.
- `services/store.service.ts` wraps `localStorage`; `session-store.service.ts`
  wraps `sessionStorage` with compression.
- `components/<area>`: declared in `app.module.ts`, routed in
  `app-routing.module.ts`. A route with `sidebarDisplay` in its `data` appears
  in the side menu, `nav/sidenav`, in the group named by `sidebarGroup` (`manage`
  or `bottom`), or else with the main links.
- `components/manga/manga-browse`: the address holds the search, tags, order and
  number of pages shown, and every change goes through it. Orders are positions
  in `SortOptions`, so only add to the end of that. Tags are names; `OLD_TAGS`
  is only for links from before. The
  search field is the one in the header, `manga-search-bar`. On other pages it
  suggests the most popular results in a dropdown instead.
- Tags come from `GET /manga/tags`. Their names, groups and what the sources
  call them are in the backend's `src/modules/tags.ts`. Show only those with a
  `count`, except in the form for manga.
- `components/manga/cover-suggestions` offers larger covers on the edit page. Show
  the `previewUrl` of a suggestion: MangaDex sends other sites a placeholder
  instead of the image at `url`.
- `components/manga/saved-covers`, also there, shows the covers that the backend keeps
  for the manga. Using or removing one is saved at once, unlike the rest of the form.
  The cover in use can differ from the one at `pic`, so show `imagePath`.
- `app-image-container` loads a small copy of the cover when it gets a `[width]`, the
  width on the screen in CSS pixels. Pass it for everything small: some browsers
  make large covers jagged when they shrink them. `utils/cover.ts` picks the copy, from
  the widths in the backend's `cover-files.ts`. Only add it to addresses from our backend.
- `components/manga/manga-sources`: the page for sources. Its library tab is
  `source-library`, a table that changes many series with one request
  (`source-series/bulk`). Never send one request per series: the backend allows 100
  per minute. Checking many, and replacing small covers, runs in the background there. The bar for the selected
  series is shown outside the tabs, which would keep it from sticking to the screen.
- `manga-carousel-tile` draws a manga as a 3D book, with its spine on the right
  like in Japan. More chapters make it thicker. It tilts towards the mouse and shows a
  paper band with the tags and buttons. Nothing but its buttons and the still link
  below it takes clicks, so that it does not move away from the mouse.
- `components/views/home-spotlight`, the top of the home page, moves on to the next
  title when the 20 second animation of the bar at its bottom ends. That stops while the
  mouse or keyboard focus is on the title, and a click anywhere in it ends the
  rotation until the page is opened again. With reduced motion, it never moves on by itself.
- `genre-tile` draws the genre tiles of both the home and the browse page. Their
  genres, colours and covers come from `services/data/genre.service.ts`.
- `components/manga/manga-display`: the page of one manga. It stays when another
  one is opened from it, so it follows the `id` in the address. It sets the title
  of the tab itself. `manga-chapter-list` shows the chapters and lets admins
  change their order. `like-button` is animated only after a click that adds a
  like. Comments show the same one with `isCompact`.
- Favorites are private, unlike likes. `services/data/favorite.service.ts` shows a change
  at once and takes it back when it fails. `favorite-button` is animated only after a
  click that adds one, like `like-button`. `components/manga/manga-favorites` is the
  section with all of them, made for the future user page, so nothing shows it yet. Until
  then, they are only in a row of the home page.
- `components/manga/manga-comments` shows the comments on one manga, or on one chapter
  at the end of the reader, and has to be created again for another one. It loads them itself, so a failure does not affect the
  page around it. `comment-form` is for new comments, replies and editing. Show the text
  only as text, never as HTML: the backend does not escape it. Replies have one level,
  and the same template as comments. A comment without an `author` is deleted or hidden,
  and is only there for its replies. One with a `status` other than `visible` waits for a
  moderator, or was refused or removed by one, which only its author is told. Only visible
  ones are counted.
- The backend refuses comments with slurs, and asks for a review of suspicious ones with
  `needsReview`. `comment-form` shows this as its `problem`, and can send the text again with
  `forReview`. Do not check words here.
- `comment-report`, next to it, is the dialog for reporting a comment. The labels of the reasons
  are in `utils/comment-report.ts`, and the reasons are those of the backend.
- `components/manga/manga-chapter`: the reader, with `reader-settings`,
  `reader-position` and `reader-end`. It stays when another chapter is opened
  from it. The heights of pages are not known before their images load, so
  `onImageLoad` corrects the scroll position. Pages that fail keep their place and
  do not count as read. Every request for pages adds a view and gives new image
  links, so do not repeat it without a reason.
- `reader-end` shows the comments on a chapter, and requests them only when they are
  opened. Until they are closed, clicks there do not turn pages, and the end stays
  when the layout changes: both would lose a comment that is being written.
- The reader shows a strip, or one or two pages (`layout`). All modes use the same
  elements, and pages that are not shown are hidden, so changing the mode loads
  nothing again. The automatic mode shows a strip for the `Webtoon` tag, and
  otherwise looks at the first images. `utils/page-pairs.ts` decides which two
  pages belong together. To test the other modes, use a manga without that tag.
- `services/data/reader-settings.service.ts` keeps the settings of the reader in
  `localStorage`. Those of the pages can be for one manga, those of the screen are
  always for all.
- Brightness and warmth are one `.tint` that is multiplied with the whole reader.
  Filters on the pages would be slow in long strips.
- `ReadProgressService.updateProgress` waits 3 seconds before it saves. Call
  `saveNow` when the user leaves.
- Only the furthest position is saved as progress, as a position in the chapters
  and not a chapter number. Reading an earlier chapter again does not change it.
- `services/data/similar-manga.service.ts` picks the manga in "More like this" by
  shared genres and themes.
- `services/theme.service.ts` keeps the theme (system, light or dark), chosen in
  the side menu, in `localStorage`. It sets `theme-alternate` on the root element
  for the dark one. A script in `index.html` does the same before the app loads,
  so change both together.
- Every page supports both themes. Use the variables at `html` in `styles.scss`
  (`--page-*`, `--error-*` and so on) instead of fixed colours, except on
  `--accent-color`, which is the same in both. The header and footer are always
  dark. Material ignores the backgrounds of `$altTheme`, so set those with its
  `*-overrides` mixins.
- `nav/footer` draws the symbol of the logo itself, because its dot is the button
  for going back to the top. Small screens get a shorter list of links.
- The logo is `assets/logo.svg`, for dark backgrounds like the header, and
  `logo-on-light.svg`. Its letters are outlines, so that it needs no font. The same
  symbol is in the footer, `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` and on the book
  of the mascot (`manga_dot_anime_girl`), so change them together.
- `src/robots.txt` asks crawlers to leave out chapters, which cost the most to serve. Do not
  disallow the rest of `/api/`: search engines need it to show the pages of manga.
- The mascot is `manga_dot_anime_girl`: `.webp` on the pages, and `.png` as the source
  for other formats. The skill `mascot`, in the same folder as the others, draws her
  in new poses and adds the logo. Its `SKILL.md` says what has to stay the same.
- `register-form` shows why the backend refused a name at its field, which the answer names
  as `field`. Do not check words here.
- `app-user-avatar` shows the avatar a user built, or the first letter of the name when
  there is none or its face does not load. Its stylesheet draws the patterns.
  `components/auth/avatar-picker` is the dialog for building one, opened from the side
  menu. `utils/avatar.ts` has the colours and patterns. The backend accepts any
  colour, but only the patterns in its `avatars.ts`, so change both together. The
  faces are not in this repo: they come from `GET /avatars`.
- The background of the reader follows the site only when it is set to `site`.
  It gets `page-light` or `page-dark`, which set the same variables.
- `components/views/contact-form`: the mascot says what to write for the chosen
  subject. The `value` of a subject is sent in the email and used in links with
  `?subject=`, so change only its `label` to reword it. The limits for images are
  also in the backend's `contact-message.ts`.
- `components/admin/comment-moderation`: the page where moderators and admins approve or
  refuse waiting comments, keep or remove reported ones, and see the latest ones. `manga-comments` has the
  same button for removing. Both show it by the `canRemove` of a comment, so do not check
  roles for it. Reviews send the text that was shown, and fail when it has changed since.
  The same goes for banning authors and `canBan`. A ban is the block of the users page.
  Its tab for banned users is `banned-users`.
  `services/data/moderation-news.service.ts` counts what waits, also for the side menu.
- The rest of `components/admin`: the page for user activity and management, only for admins.
  Days from the API are `YYYY-MM-DD`. Format them with the `date` pipe without a
  timezone, because Angular reads them as local dates.
- `types`: must match the backend's API types.
- `services/server-status.service.ts` knows whether the backend is available.
  An interceptor reports requests without a connection and 503s (maintenance
  mode, see the backend's `docs/architecture.md`). `AppComponent` then hides the
  current page behind `TechnicalDifficultiesComponent`.
- `components/global/technical-difficulties` has its own text for maintenance, for
  visitors without internet and for everything else. It checks every 15 seconds
  whether the server is back. Its picture of the mascot is
  `manga_dot_anime_girl_waiting.webp`.

## Mature manga

- `utils/age.ts` decides what is shown, with the same rules as the backend's
  `age-check.ts`: 18 or older, counted in UTC. Admins see everything.
- Show covers with `app-image-container` and pass `[isMature]`. It blurs them for
  everyone else. Only pages for admins may show covers without it.
- When the backend answers 403 with a `reason`, `MangaService.restriction$` holds
  it and the manga and chapter pages show `AgeRestrictionComponent`. After
  `accessChange$` (login, logout, new date of birth) they request the manga again.
- Links to `/login` can have a `returnUrl`, which is opened after logging in.

## Conventions

- Requests that need a login send `generateGenericHeaders(this._authService)`.
  `docs/api.md` in the backend says which ones do.
- `AuthHttpService` cannot inject `AuthService`, which depends on it. Pass what
  it needs as arguments, as `logout()` does.
- Most failed requests arrive as a normal value, not an error: `catchError`
  returns the response body. Check `res.status === 'success'`. Do not check for
  `'error'`, because a network failure has no such status.
- `AuthHttpService` and `ContactHttpService` do not catch errors themselves.
- Role checks here only control what is shown; the backend enforces access.
- `scrapper` is misspelled throughout, including in URLs. Keep it.

## Known issues

- `logoutFromAllDevices` is supported by `AuthService.logout()`, but nothing in
  the UI uses it.
