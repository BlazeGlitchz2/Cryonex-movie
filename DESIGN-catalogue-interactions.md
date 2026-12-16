# Theme-aware discovery and crossbar interaction

## Browse or search without losing your place

[Netflix Technology Blog: Learning a Personalized Homepage](https://netflixtechblog.com/learning-a-personalized-homepage-aa8ec670359a)
describes horizontal exploration within a row and vertical discovery across rows. Use both axes where the theme calls for them, rather than inserting the same
catch-all movie grid after every homepage. Rails don't start moving on their own.
[WAI's carousel controls guidance](https://www.w3.org/WAI/tutorials/carousels/controls/)
informs labeled previous/next buttons alongside touch scrolling and keyboard focus.
Sections show real catalogue/filter data; a row number is an ordering aid, not a
claim of popularity or personalization.

The selected theme determines the default result layout in Movies and Series
(including genres) as well as dedicated Anime results, except for the existing
default Anime look. An explicit poster or widescreen settings override still
works. Genre and view filters preserve unsaved theme previews. Main catalogue
browsing appends results instead of replacing the page. Results and title links
do not imply that a title has a playable source. Search preserves relevance and
deduplicates film and TV IDs separately; opening details and closing it keeps
the current search context. Sparse anime searches retain explicit page
navigation instead of automatically scanning every upstream page.

## Crossbar

[Sony's PS3 XMB manual](https://manuals.playstation.net/document/en/ps3/current/basicoperations/xmb.html)
documents the horizontal category bar, vertical item column, and select/back
controls. Its [Key Tone setting](https://manuals.playstation.net/document/en/ps3/current/settings/keytone.html)
separates key sounds from the menu itself. Cryonex uses that navigation
pattern with its own category artwork, waves and original synthesized tones.
The tones are off by default and stored on the current device, not in transfer
passes. They play only on explicit menu interaction; opening the site,
hover and scrolling normally are silent. Short envelopes and timing limits
keep repeats from stacking, and unsupported/blocked audio never prevents
navigation. No console sound files are loaded or distributed. The wave
respects system and app reduced-motion preferences.

The Crossbar maps the browser's standard gamepad D-pad and left stick to its
existing keyboard movement. Confirm and back follow the same focus rules.
It only reads connected controllers while the Crossbar home is visible and
doesn't steer the menu through an open details panel or a focused input.
See [MDN, Using the Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API).
