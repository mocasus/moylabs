# moylabs design direction

**Feel:** a technical print journal for a local-first video engine. Paper, ink, hairlines, one signal color. Restrained, editorial, machined — not a SaaS landing page.

## Surfaces

| Token | Value | Use |
|---|---|---|
| `--paper` | `#F4F1EA` | page canvas |
| `--canvas` | `#EAE5DB` | recessed wells, mock chrome |
| `--surface` | `#FCFAF5` | raised cells |
| `--ink` | `#161616` | text, primary actions |
| `--muted` | `#625D54` | secondary text |
| `--hairline` | `#D8D1C3` | 1px rules and matrix gaps |
| `--signal` | `#2C6FE0` | accent only (links, focus, one action) |

- 90/10 chroma: neutrals own the viewport; the signal color is for links, focus rings, and a single primary action.
- Depth comes from surface steps and 1px hairlines, not drop shadows. Shadows only as a contact shadow on tactile controls.
- Semantic colors are reserved for real status (done/next/error), never decoration.

## Type

- **Display:** `'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif` — headlines, section titles.
- **Sans:** `'Instrument Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` — prose, controls.
- **Mono:** `ui-monospace, 'JetBrains Mono', SFMono-Regular, Menlo, Consolas, monospace` — labels, metrics, code, IDs.
- Display: `line-height 1.0–1.06`, `letter-spacing -0.03em`, `text-wrap: balance`.
- Prose: `max-width 62ch`, `line-height 1.6`, `text-wrap: pretty`.
- Metadata: uppercase mono, `0.72rem`, `letter-spacing 0.08em`.

## Grid & shape

- 12-column max width `1180px`, page padding `clamp(20px, 5vw, 56px)`.
- Hairline matrix for feature sets (`display:grid; gap:1px; background:var(--hairline)`), not floating cards.
- Radii: `6px` controls, `10px` panels. Concentric: outer = inner + padding.
- Asymmetric hero (`1.25fr / 0.75fr`): statement left, working instrument right.

## Controls

- Primary: vertical luminance gradient, `inset 0 1px 0 rgba(255,255,255,.22)`, 1px bezel, contact shadow.
- Secondary: ceramic surface, inner top highlight, hairline ring.
- Press: `translateY(1px) scale(.99)`. Transitions `160–240ms cubic-bezier(0.16,1,0.3,1)`.
- Focus-visible: 2px signal outline, 3px offset.

## Motion & performance

- Reveal only below the fold, gated by a `.js` class so content is visible without JavaScript.
- Never animate the hero LCP. Animate `transform`/`opacity` only.
- Respect `prefers-reduced-motion`.
- No external fonts or images: local-first, no network at render time.
