# Cryonex Y2K Media

A desktop media player, not a new shade of blue. Keep Cryonex’s existing mark and the same routes. Make the affordances recognizable with the artwork turned off.

## What informed the design

- [Webamp: skins](https://docs.webamp.org/docs/features/skins/) and [playlist](https://docs.webamp.org/docs/features/playlist/). Treat the whole player as a coordinated skin. Keep one current selection, a visible playlist, and the controls for that selection together. Skip changes the selected feature, never starts a stream.
- Microsoft’s Windows Media Player documentation for [hover images](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wmp/creating-the-hover-image) and [pressed button images](https://learn.microsoft.com/en-us/previous-versions/windows/desktop/wmp/button-downimage) treats interaction states as artwork. Use a bright lip on raised buttons, recessed press shadows, a separate aqua selection and an inset keyboard outline. No drifting hit boxes.
- [Windows desktop icon guidance](https://learn.microsoft.com/en-us/windows/win32/uxguide/vis-icons) informs the miniature-object silhouettes: angled clapperboard and book, straight-on CRT and transport controls. Test the art on a phone dock, not only enlarged. Use a dark keyline on chrome and a glint on the lens to keep edges visible.
- [Apple’s Aqua introduction](https://www.apple.com/newsroom/2000/01/05Apple-Unveils-Mac-OS-X/) is a period reference for the translucent keycaps. The brushed alloy, blue glass, and amber counter distinguish what can be pressed from what is being read.

## House rules

- All glyphs are original inline SVG. No downloaded skins, icon packs, fonts, or remote effects. Keep the existing local Oxanium display face; use Tahoma or Verdana for compact labels and IBM Plex Mono for the illuminated counter. Do not fill a screen with display type.
- The counter, release years, artwork, titles and links come from the selected items. The two grilles and machined edges are decorative CSS. No fake playhead, window controls, player state, or equalizer.
- Below 761px the launcher uses six equal columns. Move the transport **above** the compact two-column playlist so it stays near the title. Leave at least 44px per action and retain visible labels. Selection remains obvious without hover or motion.
- Review via Settings → Interface style → Y2K Media → Live preview → Use this style. Confirm that a direct load of Movies, Series, Settings and Home preserves the style and that choosing another style restores its own glyphs.
