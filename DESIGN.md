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
- The home spotlight uses real title artwork with a readable name fallback
  during loading and when no treatment is available. Keyboard arrows,
  swipes, frame buttons and previous/next all select the same feature.
  Rotation pauses on hover, focus and user pause; reduced motion disables it.
- Popular now changes between movie and TV feeds. The large rank on each
  wide still is its one-based position in that feed, not the weekly rank
  or a score. Each shelf has bounded page scrolling and keyboard navigation.
- Movies and TV offer genre or collection, sort and widescreen/poster
  layouts in the URL. Pick for me opens one result without starting playback.
- Details are a cinematic sheet on desktop and a full page on phones.
  Trailers are opt-in; series lead with saved episodes and the current season.
  Actor portraits and similar titles remain secondary to the play action.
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
4. Keep every action outside the frame. The standard theater pairs a
   16:9 screen with an episode guide. Wide mode moves the guide below
   the picture. Browser fullscreen retains only a way out and any
   supported native controls. Direct seek, play and mute controls only
   appear when the frame exposes a readable, loaded video. Other players
   keep their own controls. Loading timeouts offer retry or source change.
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
