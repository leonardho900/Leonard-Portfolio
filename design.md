# Design: Leonard Ho

This is the shared visual system for the public portfolio. The album admin keeps its own stylesheet.

## System
- Genre: editorial.
- First page: a single-screen chooser with two equally weighted destinations, Work and About Me. Both destinations link to Photography and include Contact.
- Theme: Leonard centered between his computer on the left and his camera on the right.
- Axes: dark / geometric sans / warm accent. Restrained, with no card frame around the choices.
- Keep the original black and orange brush mark next to Leonard's name.
- Use the architecture banner on Work, the diving photo on About Me, alternating full-width and offset covers on Photography and uncropped frames on the album page.

## Tokens
`css/tokens.css` is authoritative for colours, type, spacing, easing and responsive changes.

```css
:root {
  --color-paper: #0f1110; --color-paper-2: #191b1a; --color-paper-3: #252826;
  --color-ink: #f3f3ef; --color-ink-2: #d3d5d1; --color-muted: #acb0ab; --color-rule: #373b38;
  --color-accent: #ff793d; --color-accent-ink: #0f1110; --color-focus: #ff985f;
  --font-display: "DM Sans", Arial, sans-serif; --font-body: var(--font-display);
  --radius-card: 4px; --radius-pill: 999px; --rule-hair: 1px;
  --container: 1440px; --gutter: 64px; --gap-columns: 32px;
}
```

## Controls
- Primary: solid ink, paper text, pill, at least 48px high. Use the same contrast on the dark hero and gallery.
- Secondary: text with an orange direction or action icon. Maintain visible focus on both surfaces.
- Project previews use local screenshots and 44px device controls. Watseng Travel has no external link.
- Albums keep their original frame order. Covers and strip thumbnails are cropped; the main frame, full grid and full-screen viewer show the entire image.

## Motion
- Brief GSAP entrance, gentle lift on hover or focus, a letter wave on the wordmark and Work title. Stagger new groups as they enter the viewport, waiting for slow gallery images before revealing them.
- Reduced motion skips these effects and starts the rotating album preview paused.
- On first arrival the character waves, lowers his hand and settles between the two choices. The silent clip ends in the same pose as the still and interactive portraits. Keep the wave skippable and bypass it on internal returns and reduced motion.
- The hero portrait looks toward Work or About Me on hover and keyboard focus. On phones, the eyes lead small glances and head turns between choices in a 12-second loop. Narrow portrait screens keep both links side by side below it. Reduced motion, data saver or blocked playback keep a still portrait.
- On a homepage selection, Leonard leans toward a short orange handle and pulls the page in from the selected side. The hand releases before the panel coasts to rest. Use separate 60 fps renders for the two arms so the jacket mark and hair stay consistent.

## Exports
Shared tokens in `css/tokens.css`, defaults in `css/base.css`, shared public layouts in `css/portfolio.css` and project, story and photo treatments in `css/editions.css`.
The transparent studio composition in `assets/entry/studio-dark.webp` is navigation artwork, not a film photograph.
