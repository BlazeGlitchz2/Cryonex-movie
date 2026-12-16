# Theater skins

The same player stays mounted under every skin. The styled areas are the title,
source selector, transport (only for accessible native media), watch party,
progress, episode navigation and guide. The picture is not a background: a
provider owns its iframe, controls and captions. There are no decorative layers
over it and no imitation seek bar for an opaque player.

## References and decisions

* [Windows Media Player skin structure](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wmp/skin-definition-file-structure)
  and [Webamp’s skin archive](https://skins.webamp.org/) informed the Y2K
  hardware vocabulary. Give the **controls themselves** different shapes:
  round transport keys and a blue play button, flat tab keys with pressed
  indicators, brushed metal, and recessed dark displays for time and text.
  The 25 SVG silhouettes and CSS finishes here are original, not a bundled
  skin, bitmap font or external player. The cyan display shows actual media
  state, not fake meters.
* [Apple's video playback guidance](https://developer.apple.com/design/human-interface-guidelines/playing-video)
  and [fullscreen guidance](https://developer.apple.com/design/human-interface-guidelines/going-full-screen)
  informed the split between browsing and viewing. Each program panel should
  feel like its own home screen when browsing; on playback the stage goes
  black. Fullscreen keeps the film above the transport and exit button.
* [W3C WAI’s media player guidance](https://www.w3.org/WAI/media/av/player/)
  informed the keyboard, focus, contrast and control checks. The SVGs are
  decorative; labels stay on the controls. No skin replaces a real button or
  range input with a clickable drawing.

The other treatments preserve different organizing cues: rules and a cool
accent for Screening, panoramic art for Horizon, book typography for Journal,
keyed rows for Guide, smoked glass for Lounge, a luminous pointer for Crossbar,
gold billing for Marquee, a paper programme for Index, a channel stripe for
After Hours, focus discs for Orbit, color blocks for Mosaic, a case spine for
Video Store, and compact text with full-size keys for Quick.

## Reproducing the checks

Use the same 60-second local MP4 fixture as `tests/browser/watch-party.mjs`
and a local preview built with `VITE_TMDB_API_KEY=fixture`. In another terminal:

```sh
export CRYONEX_TEST_ORIGIN=http://127.0.0.1:14787
export CRYONEX_PARTY_FIXTURE=/tmp/cryonex-party-fixture.mp4
node tests/browser/theater-themes.mjs
node tests/browser/playback-recovery.mjs
node tests/browser/watch-party.mjs
```

The browser tests run in isolated Chrome profiles. The theater test checks all
14 looks at desktop and phone sizes, with extra Y2K sizes and actions. The
other two tests exercise failure handling and two-client sync. Local fixtures
do not establish that external sources play, that captions are available
inside them, or that native iOS/fullscreen behavior matches desktop Chrome.
