# brand/

| File | What it is | Use it for |
|---|---|---|
| `logo.png` | The original 400×400 logo (source of truth) | Reference only |
| `logo.svg` | Full traced logo: square, textured loop, wordmark (≈160 KB) | Press, OG image source, anywhere the full lockup appears |
| `loop.svg` | Textured loop only, transparent | Large loop moments without WebGL |
| `loop-flat.svg` | The loop as one flat fill (5.5 KB) | Favicon, masks, small sizes |
| `wordmark.svg` | "logrthm.ai" only, transparent, for dark backgrounds | Where the traced lettering must match the logo exactly |
| `loop-centerline.json` | 240 ordered centerline points + half-width of the stroke at each | The 3D tube, the draw-on loader, the tunnel path |

Regenerate everything with `python scripts/brand/trace_logo.py`. It's a dev-only tool that needs numpy, opencv-python and scipy.

## Fidelity (measured, `logo.svg` rendered in headless Edge vs `logo.png`)

- Loop silhouette: 99.4% overlap (IoU 0.9938 on the lime mask).
- Mean color error: 1.6/255 over the whole image, 3.1/255 inside the stroke.
- The wordmark is traced from 20 px-tall source glyphs. It's faithful at logo sizes, but the serifs are softer than the original. Don't enlarge it past about 3× the logo's own size. Set big type in the display face instead.
- Texture: the soft tone patches and the strongest bristle streaks are traced. Finer bristles (≤1 px in the source) are lost.

## Colors (sampled, never chosen)

| Token | Hex | From |
|---|---|---|
| page | `#11110F` | Background, border median |
| lime | `#A4C162` | Stroke median |
| lime (tone patch) | `#AFC467` | Light low-frequency patches |
| lime (bristle light / dark) | `#A9C566` / `#A1BD5E` | High-pass streaks |
| log | `#CFE689` | "log" glyph core |
| off-white | `#F3F3F2` | "rthm.ai" glyph core |

Rules: never stretch, recolor or redraw the logo. Use the files above as they are.
