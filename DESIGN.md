# Cryonex Design Direction

## Scope: the film owns the window

A cinema, not a desktop dashboard. The Cryonex signature is a cut-open
ice arc framing a white play mark, with a close-set Sora wordmark. Film
art changes with each title; the surrounding shell stays quiet.

- A home panorama runs under a transparent masthead. The desktop library
  is still the sidebar, now in a native modal drawer instead of occupying
  a column at rest. The masthead keeps the five most common destinations,
  search, Continue Watching, settings and the active profile one click away.
  Source controls stay in the library, title details and theater.
- The single document scroller remains `#canvas-scroll`. The masthead
  darkens as the panorama leaves view. Phone layouts swap the desktop
  links for the bottom dock; the theater has its own header at every width.
- The native window retains under-window vibrancy and the overlay title
  bar. The web app does not claim native vibrancy. Profiles, window glass,
  ambient art and other preferences continue to use the existing stores.
- Entry uses a contact wall of the current weekly posters, not static
  examples. First-time viewers can create a profile or browse as guest.
- Tonight’s picks pairs a large feature with three selectable frames.
  Alternate weekly trends with popular series and top-rated movies.
  Preserve rank within each feed, deduplicate by type and ID, and never
  auto-advance while someone is reading. Swipes, keys and taps select the
  feature; reduced motion skips crossfades and animated scrolling.
- Popular now switches between movie and TV posters. Its ranking is the
  position in that feed. Defer offscreen shelves, not an entire mobile
  carousel. Preserve the selected catalogue or queue route on return.
- Movies and TV offer genre or collection, sort and widescreen/poster
  layouts in the URL. Pick for me opens one result without starting playback.
- Search pairs keyboard navigation with an artwork preview and type/year
  filters. Back from details restores the query, filters, scroll and selection
  only on the same profile. Cancel stale results. Details use a split screen
  on desktop and a single scrolling page on phones. Trailers are opt-in,
  episode names and images are hidden until the viewer reveals spoilers.
- Hiding an entry on Home is per tab and viewer; Undo restores visibility.
  It never deletes progress. The In progress queue can bring back an
  unfinished episode even if a newer episode of that show was completed.
  Confirm clearing one timestamp separately from deleting a title's history.
- A mini-player dock resumes the newest title or episode. Dismissing it
  does not erase saved times. It is hidden on watch routes.
- The profile gate hides underlying media; no other profile's content
  loads behind it. A source that ignores seek requests cannot be forced
  to resume. Keep the saved time and manual action available.

## Ratings and playback

1. Ratings come from TMDB. The trending feed is weekly, not daily.
2. Display saved positions only, never elapsed page time. A player may
   report position by same-origin media events or a message from the
   current frame and origin. For silent players, "Save time" accepts
   mm:ss or h:mm:ss and preserves that manual bookmark for the session.
3. Resume requests use a start parameter plus a bounded seek attempt.
   Providers may ignore them. Keep the saved time available for manual
   seeking. Restart clears only the selected episode. No profile or
   progress data is sent to another viewer's store.
4. Keep playback actions outside the frame. At desktop widths the
   current title, summary, saved position and next episode sit next to
   the screen. The episode strip, cast and recommendations stay below it.
   On phones, stack the controls below the picture. For readable videos,
   auto-expand during playback unless the viewer chooses a width. Direct
   seeking needs a real seekable range; J/K/L/M are local to the transport.
   Cross-origin players keep their own controls. Only display a saved
   position when the source reports one or the viewer sets it manually.
5. When changing episode, source or resume request, leave only one
   player attached. The bookmark form and player are siblings: use
   distinct keys for the same session. Never report a seek as completed
   just because it was requested.
6. Prefer the scoped actions in `src/styles/controls.css`. Keep touch
   targets at least 44px, with visible keyboard focus, real disabled
   states and a selected state that doesn't depend only on color.
7. Verify with `node --test tests/*.mjs`, `npm run lint`
   and `npm run build`. Browser QA must use an isolated profile and a
   controlled local player, never the owner's watch history.

## Tokens

See `src/index.css` `@theme`.

- Canvas `#080a10`, midnight. Surfaces `#11151e` and `#1b202a`.
  Reason: elevation in a dark theater reads as lightness, not shadow;
  hairline rims `rgba(255,255,255,0.08)` replace borders-as-decoration,
  stronger rim `rgba(255,255,255,0.12)` for dock and modal edges.
- Ink `#F5F5F7`, ink-dim `rgba(255,255,255,0.65)`. ink-dim composites to
  about `#ACACAC` on canvas, roughly 6.4:1, passes WCAG AA.
- Accent: near-white `#f4f7fb`; ice `#a3eafa` for orientation. Primary buttons stay white with dark
  text (Netflix grammar below). No brand red, no blue-purple.
- Emerald `#46D369`: the single attention color. Purpose: ratings and
  real live-status markers only (window glass dot, active server dot,
  selected server check). Never buttons, never decoration.
- Radii: `--radius-hero` 16px, `--radius-card` 10px and `--radius-ctl` 9px.
  The primary panorama has no outer radius or border.
- Materials (class contract, see `index.css`): `.material-shell`,
  `.material-sidebar`, `.material-card`, `.material-dock`,
  `.material-modal`. `.glass-surface` is an alias of `.material-card`
  for backwards compat. The dock rim brightens to
  rgba(255,255,255,0.22) on hover, hover devices only.
- Type scale tokens: `--text-title` (15px) and `--text-display-lg`
  (18px) carry shell headers. Display font stays Sora, body stays system.
- Motion token `--ease-smooth` = cubic-bezier(0.4, 0, 0.2, 1); every
  timed transition in the shell uses the `ease-smooth` utility.
- Focus ring: 2px rgba(245,245,247,0.75), offset 2px. Modern WebKit
  follows the element's own radius for outlines, so the ring is never
  forced square or rounded by a global override.
- Scrollbar: 6px thin everywhere; the canvas thumb rests at
  rgba(255,255,255,0.07) and brightens to 0.22 on hover;
  `scrollbar-gutter: stable` keeps the canvas from shifting.
- Window glass mode: `html[data-window-glass="true"]` turns the tokens
  translucent in one shot (canvas alpha 0.6) so the native macOS
  under-window blur reads through the whole app. Off or plain web: solid
  midnight. App.tsx sets the attribute only inside Tauri, because
  web has no native blur behind the window.

## Typography

- Display: Sora. Reason: geometric cinema-poster voice for the wordmark,
  hero fallback titles, and section headers.
- Body: system stack (SF Pro on macOS). Reason: native desktop app, match
  the platform's UI voice for dense metadata.

## Motion, MOTION 3

Creative but choreographed, every piece has a purpose:

- Hero: crossfade between trending titles every 9 seconds, slow Ken Burns
  drift (`kenburns` class exists). Purpose: the room breathes without
  autoplay audio.
- Rows: cards stagger in once (80ms offsets), hover lifts with a spring.
  Purpose: depth cue for scroll affordance.
- Sidebar active pill slides between items (`layoutId="side-active"`)
  and carries a hairline rim. Purpose: one continuous object, not
  blinking tabs.
- Watch transition: hero or card play click flows into the theater view
  with a fade and scale, ambient tint carried over. Purpose: continuity
  of place.
- Masthead section underline marks the active route; dropdown menus
  scale in from their trigger (origin top right).
- Skeleton shimmer everywhere data loads (`shimmer` class exists), never
  bare spinners.
- Modals: spring scale with fade, exits faster than entrances.
- No looping pulses, no floating loops, no confetti.

## Icon dose

Lucide, sparse and content-relevant: Play, Plus, Search, X, History,
Clock, Server, Home, Flame, Monitor, Film, ChevronLeft, ChevronRight,
Sun/Moon-class toggles only when they mark a real state. The library look
is accepted as a deliberate set choice for a minimal desktop tool.

## Copy voice

Plain, short, human. Buttons say what they do: "Play now", "Trailer",
"My List". Empty states say why they are empty and what fills them.
No em dash, ever.

## Button grammar

- Primary Play is white, with a dark icon. Secondary actions use a neutral
  translucent surface. Circular action icons have a visible rim.
- Large buttons in the spotlight are 50px high on desktop, 46px on phones.
  Keep fast actions accessible on touch, focus and hover, with accessible
  names describing the target title.
- Faint shadows are for legibility over art only. No glows on buttons,
  cards or badges.

## Motion, v2: slower cinematic (Netflix-researched)

Netflix and NN/g findings: micro-interactions around 250ms ease-in-out;
entrances run longer than exits (roughly 300ms in, 200-250ms out);
ambient content transitions reach 800-1000ms; everything animates
transform and opacity only.

Cryonex timing tiers, ease-in-out family, token
`cubic-bezier(0.4, 0, 0.2, 1)`:

- Micro (hovers, presses, chips): 250ms.
- Component (card lifts, panels, pills, toasts): 350 to 450ms.
- Stage (page transitions, hero crossfades, modal settles): 550 to
  750ms. Exits at 250 to 350ms.
- Ambient (spill bloom, hero rotation drift, preset crossfades): 800 to
  1000ms.
- Springs when used: stiffness 180, damping 24 (heavier than before).
- Stagger: 80ms, never per-frame cascades.
- Replace every existing [0.22, 1, 0.36, 1] usage with the new token.
- Reduced-motion global kill stays.

## Glass modes (owner-requested, R-37 lineage)

- Window glass: ON by default, persisted in `useAppearanceStore`
  (version 2, one-time migrate flips stored false to true). Toggle in
  Sources modal, Appearance section. This is an explicit owner override
  of the old off-by-default rule; the spatial theater is built on it.
- Glass surfaces: still an owner option, default off. When on, elevated
  surfaces (modal panels, toasts, hover info panels, server bar, sort
  control, episode cards) use `.glass-surface` (alias of
  `.material-card`) in index.css. Posters and artwork never glass.
  The dock is glass in both modes.
- Ambient backdrop: ON by default, owner-requested. Three blurred
  projector lights (emerald and warm white, the palette's own colors)
  drift on 80 to 120 second transform loops behind the glass. Desktop
  only, hidden below lg for phone GPU budgets; the global
  reduced-motion kill freezes the drift. Preset switches crossfade over
  900ms (ambient tier) instead of hard-swapping; blur radiuses stay at
  half the light diameter because the gradients already fade to
  transparent, which halves the GPU cost without dimming the light.
  Purpose: the room keeps breathing between artwork spills.

## Your cinema and device transfer

- **Settings → Personalize** uses the current viewer’s namespace, not
  device defaults. Color preview is original vector art. Tone changes
  the room and control colors, never the video. First on Home can put
  saved titles and bookmarks ahead of recommendations. Movies/TV use
  the profile’s default layout unless the URL explicitly overrides it.
  Width and light preferences are starting points; theater controls
  still override them for the session. The dock stays out of Settings.
- **Settings → Transfer → Create pass**. Choose a unique 12–128 character
  code or generate one, keep it separately, then copy the encrypted pass
  or save the text file. On the other browser choose **Import pass** at
  launch or in Transfer. Enter both pieces and check the preview. This is
  a manual snapshot: there is no account lookup by short code, live sync,
  recovery, or server storage. Use HTTPS or localhost and a current browser.
- A new import gets a fresh ID, separate search history and default
  providers. Merge is explicit: retain the active identity and sources,
  union the list by type and title ID, take the newest timestamp per
  episode, and replace preferences only if selected. A merge exceeding
  the store's 500 saved-position limit is refused rather than pruned.
  Save your own pass before merging if you need a fallback.
- The v1 format contains a random salt and IV, PBKDF2-SHA256
  (600,000 iterations) and authenticated AES-256-GCM ciphertext. Payloads
  can use gzip; parsing and decompression are bounded. Only profile name,
  tile color, library metadata, episode progress, and the eight cinema
  options transfer. No sources, player configuration, searches, account
  data, wallpaper files, movies, or desktop-specific settings travel.
  The local stores still hold the current profile in normal browser storage.
- Verify with Node 24+: `node --test tests/*.mjs`, `npm run lint`,
  `npm run build`. For isolated browser QA build with
  `VITE_TMDB_API_KEY=fixture npm run build`, serve at
  `npm run preview -- --host 127.0.0.1 --port 14771 --strictPort`,
  and run `node tests/browser/cinema-pass.mjs` with Chrome and Playwright.
  For a separate Playwright installation, set PLAYWRIGHT_PATH to its
  index.mjs. CINEMA_SHOTS can point at an existing directory. Requests
  for metadata and external players are intercepted with local fixtures.
  Rebuild without the fixture key before using a normal preview.

## Watch together

Open a movie or an exact episode, choose **Watch together**, then **Start watch
party**. Copy the private invite to another viewer. Rooms don't redistribute
video: everyone supplies their own player. Guests must opt in before a
compatible HTML5 video follows the host's play, pause, and seek. For providers
that isolate their player, match the displayed room timestamp manually; the
host can send a timestamp and play/pause state. A room is tied to one title or
episode. End it before moving to a different title. Invites expire after four
hours, and ending the room invalidates the invite. No public listings, chat,
account data, source URLs, or media are stored by the party service.

For local development/testing, Vite serves an in-memory room service. It
resets when Vite restarts; everyone testing must open the same dev server.
For hosted previews or production on Vercel, configure
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` as **server-only**
environment variables (do not use `VITE_` or commit any credentials). Use an
isolated Redis database in preview and production. With no configured store,
the hosted API returns a clear unavailable message. The installed desktop app
does not run a remote party service by itself; test remote parties in the
hosted browser build. Party requests use a dedicated same-origin endpoint;
rate-limit that endpoint before wider exposure, and review Redis usage/limits.
Local QA: use Node 24+, run `node --test tests/*.mjs`, and see
`tests/browser/watch-party.mjs` for two-browser playback coverage.

## Playback recovery

**Auto-switch servers** is a device preference, on by default. During a movie
or episode, try up to two enabled alternatives after a frame error, a
16-second foreground opening deadline, a confirmed HTML video error, or a
12-second foreground stall while trying to play. Pause timing while offline
or in the background. A successful frame load is not treated as a successful
stream, nor is an opaque provider assumed to be failing; its own player errors
may require **Next server**. If every automatic attempt fails, show the attempt
history and stop rather than loop. A manual reload or choice starts a fresh
chain. Skip duplicate URLs and invalid sources; don't change sandbox settings
or enable new sources.

A replacement requests the exact movie/episode and the last known playback
time (including in-memory progress even with a failed browser-storage write).
Only actual player reports confirm a seek. Automatic swaps are temporary:
they do not edit the saved default or accumulate across a different episode
or profile. The server picker and room panel reflect the actual active
player. There is only one provider frame per watch page.

Browser QA: build or serve with fixture mode as in `tests/browser/watch-party.mjs`
and run `tests/browser/playback-recovery.mjs` against the local server along
with `tests/playback-recovery.mjs`. Use a generated same-origin MP4. No actual
provider availability, source licensing, or live playback is inferred.

## Interface styles

Settings → Personalize changes composition per profile; it does not change
artwork preference, color grade, watch history, or provider configuration.
Anime retains its own art direction in every profile. The original Screening
room and Quick browse stay selectable.

- **Horizon:** one continuous film image and a shallow, labeled feature strip
  under the lead. Navigation stays familiar. Reference: [Netflix TV redesign](https://www.netflix.com/tudum/articles/netflix-new-homepage-layout-user-guide)
  for readable title facts before play and a small number of visible choices.
- **Film journal:** editorial serif title separated from a framed still, with
  restrained rules and a readable desktop split that stacks on phones.
  Reference: [Criterion Channel](https://www.criterionchannel.com/new) on
  editorial grouping rather than duplicating poster rails.
- **Viewing guide:** a contained lead beside a comparison list with format,
  year, and real ratings. The lead appears before the list on phones,
  where the bottom navigation already supplies destinations.
  References: [Apple TV navigation](https://www.apple.com/newsroom/2023/12/redesigned-apple-tv-app-elevates-the-viewing-experience/)
  and [Plex Discover](https://support.plex.tv/articles/discover/) on navigation
  separation and quick ways to narrow a choice.

Existing catalogue filters, artwork selection and details remain functional
across styles. Feature selection never starts playback automatically.

### Cinema Lounge and Console Crossbar

Two optional Home layouts use the same catalogue and the same watch, detail,
profile and settings routes. The Lounge has an olive smoked-glass frame,
a desktop library rail, and a featured title beside two portrait cards.
On narrow screens the navigation wraps, and the wide feature comes first.
The Crossbar uses original olive waves, horizontal category icons and an
aligned vertical list. Left/right changes category; up/down moves between
titles; Enter opens details. The app's reduced motion preference and the
operating-system preference both stop the wave drift. Neither layout uses
console or streaming-service logos. The dedicated Anime page stays intact.

Movies, Series, Anime (films or series), Search and My List work inline on
Home. For catalogue and search, the app appends real TMDB pages near the
bottom of the current list and provides a Load more button. It keeps
existing results on a page failure, offers retry, deduplicates by media
type and ID, and stops when TMDB has no more pages. Discovery does not imply
playback availability. Search is debounced and stale requests are aborted.

### Repertory, console and community layouts

Home layouts are original designs. Marquee pairs a widescreen presentation
with ticket-like supporting picks; Repertory Index is a numbered paper film
programme; After Hours is a blue broadcast-style guide. Orbit takes the
focus-first navigation idea from the [official PS5 UX
reveal](https://blog.playstation.com/?p=342291), without using Sony assets.
Y2K Media borrows brushed hardware, playlist and window conventions from
[the Webamp skin archive](https://skins.webamp.org/) and the [Synt-X community
component](https://21st.dev/@aloksivastava1025/components/cue-synt-x-hardware-media-player),
without importing code. Mosaic adapts the composition of a [community
photowall](https://21st.dev/%40my/components/image-gallery) to film stills.
Video Store treats real titles as tactile cases on browseable shelves,
inspired by [Letterboxd's Video Store](https://letterboxd.com/video-store/).
It does not imply a rental or stream is available.

The Settings chooser stages a candidate layout. Live preview renders the
real Home route with unsaved style state in the URL, not a duplicate mock
or another profile. The preview bar can switch styles, cancel, or commit
only the style field to the current profile. Home retains a movie feed
under the featured content in every layout. It lazy-loads the first page
near the section, shares the movie browse cache with the Movies tab and
the standalone catalogue, and appends subsequent results in source order.
An explicit Load more button remains available; duplicates do not trigger
an unbounded fetch loop and a failed later page does not erase loaded titles.
Dedicated Movies keeps its curated views plus the default paginated browse.

Home background overrides remain local to the device. Pick the layout's
own backdrop, a neutral background, a preset, custom two-colour gradient,
or an uploaded photo, GIF or video. Reuse the existing browser wallpaper
storage; don't upload these assets or include them in backup passes.
Video is muted and inline, and animated uploads fall back to a still
colour when app or system reduced motion is active. CinemaOS remains the
sole primary and is default on a new profile, with a direct opt-in
control for existing profiles that chose another source.

### One look across the site

A selected interface look sets the document's chrome and brand identity
rather than a Home-only wrapper. All 14 options preserve the original cut-open Cryonex arc and play mark,
restyling its colour, frame, wordmark and browser tab icon. Each look uses a
locally hosted typeface and its own navigation symbols and stroke treatment. The same identity follows the viewer
into the catalogue, library, settings, Anime, search and detail overlays,
and the theater. Video and movie artwork keep their own colours. The Anime
catalogue preserves its distinct structure and filters while adopting the
chosen site's controls and surroundings. The installed app icon is still
the Cryonex app identifier. Live preview can move between real pages
without changing the profile's saved identity; the viewer can apply or
cancel from any previewed page.
