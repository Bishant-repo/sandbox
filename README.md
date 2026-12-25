# KINETIC — Tactile Static HTML5 Arcade

**Developed by Bishant**

A zero-dependency, 100% static HTML/CSS/JS arcade featuring four playable HTML5 Canvas games with procedural Web Audio sound effects, light/dark themes, medals, arcade ranks, and local high-score persistence.

## Games Included

1. **Stack** — 1-tap isometric precision tower with sheared physics debris, perfect-snap combos, and slab regrow bonuses.
2. **Orbit** — Dual-ring reflex flow dodger with instant lane snaps, amber pip chains, and escalating flow multipliers.
3. **Ricochet** — Aim-and-release ball-chain brick breaker with reflection preview, `+1` orb pickups, and fast-forward.
4. **GridFit** — 8×8 polyomino line-blaster with drag-and-drop or click placement, ghost clear previews, and cross-clear streaks.

## Files

- `index.html` — Semantic entry point with SEO metadata and top attribution
- `styles.css` — Responsive warm-industrial design system (Light & Dark themes)
- `app.js` — Game engine, procedural Web Audio synth, persistence, and all 4 games

## Deploying to AWS Sandbox

Because this site is 100% static (no build step, no Node server, no backend required), it can be hosted directly on AWS:

- **AWS Amplify Hosting**: Connect this GitHub repository (`Bishant-repo/sandbox`), select the `main` branch, and deploy with default static settings (no build command needed).
- **Amazon S3 Static Website + CloudFront**: Upload `index.html`, `styles.css`, and `app.js` to an S3 bucket and set `index.html` as the index document.
- **EC2 / Nginx / Apache**: Clone the repo directly into `/var/www/html` or serve with any static file server.
