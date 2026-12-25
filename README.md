# KINETIC — 12-Game Interactive Static HTML5 Arcade

**Developed by Bishant**

A zero-dependency, 100% static HTML, CSS, and Vanilla JS arcade featuring **12 playable HTML5 Canvas games** across Board Classics, Action, Sports, and Puzzles, complete with procedural Web Audio sound effects, 3D hover cards, celebratory confetti, Theater Mode, Light/Dark themes, medals, and local progress persistence.

## 12 Included Games

### Board & Table Classics
- **Chess** — Full legal 8×8 Chess vs 2-ply tactical AI or 2-Player Local pass-and-play.
- **Ludo** — 4-House Royal Ludo (Red vs Green, Yellow & Blue AI) with animated dice, safe stars, and captures.
- **Carrom** — Elastic 2D striker physics with baseline positioning, slingshot aim, White/Black coins, and the Red Queen.

### Action & Reflex
- **Fruit Ninja** — Dojo blade-slicing arcade with luminous slash ribbons, tumbling fruit halves, juice splats, and Blitz combos.
- **Temple Run** — 3D perspective 3-lane endless stone temple runner with jump, slide, pillars, torches, and gold coins.
- **Stack** — 2.5D isometric timing tower with sheared overhang debris and slab-regrowing streaks.
- **Orbit** — Dual-ring reflex dodger with instant track flips and escalating Flow multipliers.

### Sports & Aim
- **Tennis** — 3D perspective grass court rally match vs CPU with angled power forehands.
- **Archery** — Wind-adjusted sunlit recurve range with live drift indicator, tension bow draw, and moving targets.

### Puzzle & Shoot
- **Bubble Shooter** — Hexagonal grid match-3 shooter with wall bounce aim, bubble swap, and floating avalanche drops.
- **Ricochet** — Steel ball-chain brick breaker with `+1` orb pickups and fast-forward.
- **GridFit** — 8×8 polyomino line-blaster with drag/click placement and row+column cross-clears.

## Static Hosting on AWS Sandbox

Zero build step required — deploy directly to:
- **AWS Amplify Hosting** (connect `Bishant-repo/sandbox` `main` branch with default static settings)
- **Amazon S3 Static Website + CloudFront** (upload `index.html`, `styles.css`, and `js/`)
- **EC2 / Nginx / Apache** (clone directly into web root)
