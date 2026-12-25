/* ==========================================================================
   KINETIC — Tactile Static HTML5 Arcade Engine
   Developed by Bishant
   Zero external runtime dependencies. Pure Canvas + Web Audio API.
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. PROCEDURAL WEB AUDIO ENGINE
     Musical pentatonic feedback, tactile mechanical clicks, impact thuds
     ------------------------------------------------------------------------ */
  const Sound = (() => {
    let ctx = null;
    let enabled = true;
    // C major pentatonic scale across 2.5 octaves (Hz)
    const SCALE = [
      261.63, 293.66, 329.63, 392.0, 440.0,
      523.25, 587.33, 659.25, 783.99, 880.0,
      1046.5, 1174.66, 1318.51, 1567.98
    ];

    function ensureCtx() {
      if (!enabled) return null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function tone(freq, duration = 0.09, type = 'triangle', gainPeak = 0.14, slideTo = null) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    return {
      isEnabled: () => enabled,
      setEnabled(val) {
        enabled = !!val;
      },
      click() {
        tone(520, 0.035, 'triangle', 0.09, 280);
      },
      place(step = 0) {
        const freq = SCALE[Math.min(SCALE.length - 1, Math.max(0, step % SCALE.length))];
        tone(freq, 0.11, 'triangle', 0.14);
      },
      perfect(streak = 1) {
        const idx = Math.min(SCALE.length - 1, Math.max(0, streak + 2));
        tone(SCALE[idx], 0.18, 'sine', 0.16);
        setTimeout(() => tone(SCALE[Math.min(SCALE.length - 1, idx + 2)], 0.16, 'triangle', 0.1), 45);
      },
      bounce(pitchStep = 0) {
        const freq = 340 + Math.min(18, pitchStep) * 32;
        tone(freq, 0.045, 'sine', 0.075, freq * 0.85);
      },
      shatter(combo = 1) {
        const base = SCALE[Math.min(SCALE.length - 3, combo + 1)];
        tone(base, 0.14, 'triangle', 0.15);
        setTimeout(() => tone(base * 1.25, 0.14, 'sine', 0.13), 45);
        setTimeout(() => tone(base * 1.5, 0.18, 'sine', 0.11), 90);
      },
      switchRing(outer) {
        tone(outer ? 480 : 340, 0.06, 'sine', 0.11, outer ? 620 : 260);
      },
      fail() {
        tone(210, 0.22, 'sawtooth', 0.1, 88);
        setTimeout(() => tone(130, 0.26, 'triangle', 0.12, 72), 80);
      },
      mission() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => tone(f, 0.16, 'triangle', 0.12), i * 65);
        });
      }
    };
  })();

  /* ------------------------------------------------------------------------
     2. PERSISTENCE, RANKS, MEDALS & MISSIONS
     ------------------------------------------------------------------------ */
  const STORAGE_KEY = 'kinetic_arcade_profile_v1';

  const GAME_META = {
    stack: {
      id: 'stack',
      num: '01',
      title: 'Stack',
      eyebrow: 'GAME 01 / PRECISION TIMING',
      subtitle: 'Drop each moving slab with razor timing. Chain perfects to widen your deck.',
      desc: 'Tap, click, or press Space to drop the slab. Align perfectly to stack combo multipliers and regrow width after 5 perfects.',
      extraLabel: 'STREAK',
      controlsHTML: '<span class="keycap">SPACE</span><span>or Click / Tap to drop</span>',
      medals: [12, 25, 45], // Bronze, Silver, Gold
      next: 'orbit'
    },
    orbit: {
      id: 'orbit',
      num: '02',
      title: 'Orbit',
      eyebrow: 'GAME 02 / FLOW REFLEX',
      subtitle: 'Snap between inner and outer rings. Collect amber pips and dodge radial sweeps.',
      desc: 'Click, tap, or press Space to flip tracks instantly. Chain pips without missing to ramp your flow multiplier up to 8x.',
      extraLabel: 'FLOW',
      controlsHTML: '<span class="keycap">SPACE</span><span>or Click / Tap to flip ring</span>',
      medals: [150, 400, 850],
      next: 'ricochet'
    },
    ricochet: {
      id: 'ricochet',
      num: '03',
      title: 'Ricochet',
      eyebrow: 'GAME 03 / BALL CASCADE',
      subtitle: 'Aim your volley upward, collect +1 orbs, and clear descending blocks before the line.',
      desc: 'Drag or move pointer to aim and release (or click) to launch your steel ball chain. Collect green +1 orbs to build massive volleys.',
      extraLabel: 'BALLS',
      controlsHTML: '<span>Drag / Move + Release to launch volley</span>',
      medals: [10, 22, 40],
      next: 'gridfit'
    },
    gridfit: {
      id: 'gridfit',
      num: '04',
      title: 'GridFit',
      eyebrow: 'GAME 04 / SPATIAL PUZZLE',
      subtitle: 'Place polyominoes onto the 8x8 board. Complete full rows or columns to blast them clear.',
      desc: 'Drag pieces from the tray (or click a piece then click the board). Cross-clear multiple lines at once and chain streaks for massive scores.',
      extraLabel: 'COMBO',
      controlsHTML: '<span>Drag piece to board &middot; or Click piece then Click cell</span>',
      medals: [250, 700, 1500],
      next: 'stack'
    }
  };

  const MISSIONS = [
    { id: 'm_stack_streak', game: 'stack', label: 'Land a 3x Perfect streak in Stack', xp: 120 },
    { id: 'm_orbit_score', game: 'orbit', label: 'Score 120+ points in Orbit', xp: 120 },
    { id: 'm_ricochet_balls', game: 'ricochet', label: 'Grow your volley to 6+ balls in Ricochet', xp: 150 },
    { id: 'm_gridfit_multi', game: 'gridfit', label: 'Clear 2+ lines in one move in GridFit', xp: 150 }
  ];

  const RANKS = [
    { name: 'ROOKIE', min: 0 },
    { name: 'REGULAR', min: 250 },
    { name: 'SHARP', min: 700 },
    { name: 'ACE', min: 1600 },
    { name: 'GRANDMASTER', min: 3200 }
  ];

  function defaultProfile() {
    return {
      theme: 'light',
      sound: true,
      best: { stack: 0, orbit: 0, ricochet: 0, gridfit: 0 },
      missionsDone: {},
      bonusXp: 0
    };
  }

  let profile = loadProfile();

  function loadProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProfile();
      const parsed = JSON.parse(raw);
      return {
        ...defaultProfile(),
        ...parsed,
        best: { ...defaultProfile().best, ...(parsed.best || {}) },
        missionsDone: { ...(parsed.missionsDone || {}) }
      };
    } catch {
      return defaultProfile();
    }
  }

  function saveProfile() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota / private mode issues
    }
  }

  function getMedalFor(gameId, score) {
    const [b, s, g] = GAME_META[gameId].medals;
    if (score >= g) return { label: 'GOLD', tier: 'gold' };
    if (score >= s) return { label: 'SILVER', tier: 'silver' };
    if (score >= b) return { label: 'BRONZE', tier: 'bronze' };
    return { label: '—', tier: 'none' };
  }

  function getTotalArcadeScore() {
    // Weighted contribution across games + mission bonus XP
    const b = profile.best;
    const weighted =
      b.stack * 15 +
      Math.floor(b.orbit * 0.8) +
      b.ricochet * 25 +
      Math.floor(b.gridfit * 0.5) +
      (profile.bonusXp || 0);
    return weighted;
  }

  function getRank(pts) {
    let current = RANKS[0].name;
    for (const r of RANKS) {
      if (pts >= r.min) current = r.name;
    }
    return current;
  }

  /* ------------------------------------------------------------------------
     3. UI & THEME HELPERS
     ------------------------------------------------------------------------ */
  const els = {
    canvas: document.getElementById('game-canvas'),
    viewport: document.getElementById('stage-viewport'),
    overlay: document.getElementById('stage-overlay'),
    overlayEyebrow: document.getElementById('overlay-eyebrow'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayDesc: document.getElementById('overlay-desc'),
    overlaySummary: document.getElementById('overlay-summary'),
    summaryScore: document.getElementById('summary-score'),
    summaryBest: document.getElementById('summary-best'),
    summaryMedal: document.getElementById('summary-medal'),
    overlayHint: document.getElementById('overlay-hint'),
    btnPlay: document.getElementById('btn-play'),
    btnNextGame: document.getElementById('btn-next-game'),
    btnRestart: document.getElementById('btn-restart'),
    btnFastForward: document.getElementById('btn-fast-forward'),
    btnResetData: document.getElementById('btn-reset-data'),
    soundToggle: document.getElementById('sound-toggle'),
    themeToggle: document.getElementById('theme-toggle'),
    gameTitle: document.getElementById('active-game-title'),
    gameSubtitle: document.getElementById('active-game-subtitle'),
    hudScore: document.getElementById('hud-score'),
    hudBest: document.getElementById('hud-best'),
    hudExtraLabel: document.getElementById('hud-extra-label'),
    hudExtraValue: document.getElementById('hud-extra-value'),
    controlsLegend: document.getElementById('controls-legend'),
    rankName: document.getElementById('rank-name'),
    totalXp: document.getElementById('total-xp'),
    missionList: document.getElementById('mission-list'),
    missionsProgress: document.getElementById('missions-progress'),
    toastRegion: document.getElementById('toast-region')
  };

  function getPalette() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return dark
      ? {
          dark: true,
          bg: '#131210',
          bgAlt: '#1B1A17',
          gridLine: '#282622',
          cellEmpty: '#1D1C18',
          ink: '#F2EFE9',
          muted: '#9A9488',
          vermilion: '#EE5839',
          amber: '#E9A02D',
          teal: '#2EA39A',
          moss: '#42A368',
          slate: '#475569',
          slabPalette: ['#EE5839', '#E9A02D', '#2EA39A', '#42A368', '#D97757', '#6C8EAD', '#C9963B']
        }
      : {
          dark: false,
          bg: '#EAE5DA',
          bgAlt: '#E2DDD1',
          gridLine: '#D3CCB9',
          cellEmpty: '#DFD9CC',
          ink: '#1A1917',
          muted: '#6E695F',
          vermilion: '#DF4728',
          amber: '#D58815',
          teal: '#1A6E68',
          moss: '#2B7A4B',
          slate: '#4B5563',
          slabPalette: ['#DF4728', '#D58815', '#1A6E68', '#2B7A4B', '#C95D3A', '#3D6485', '#B98223']
        };
  }

  function showToast(tag, message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span class="toast-tag">${tag}</span><span>${message}</span>`;
    els.toastRegion.appendChild(toast);
    setTimeout(() => {
      toast.style.transition = 'opacity 220ms ease, transform 220ms ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      setTimeout(() => toast.remove(), 240);
    }, 2900);
  }

  function completeMission(missionId) {
    if (profile.missionsDone[missionId]) return;
    const m = MISSIONS.find((x) => x.id === missionId);
    if (!m) return;
    profile.missionsDone[missionId] = true;
    profile.bonusXp = (profile.bonusXp || 0) + m.xp;
    saveProfile();
    Sound.mission();
    showToast(`MISSION +${m.xp}`, m.label);
    renderProfileUI();
  }

  function renderProfileUI() {
    const pts = getTotalArcadeScore();
    els.rankName.textContent = getRank(pts);
    els.totalXp.textContent = `${pts} PTS`;

    for (const id of Object.keys(GAME_META)) {
      const bestVal = profile.best[id] || 0;
      const bestEl = document.querySelector(`[data-best-for="${id}"]`);
      if (bestEl) bestEl.textContent = String(bestVal);
      const medal = getMedalFor(id, bestVal);
      const medalEl = document.querySelector(`[data-medal-for="${id}"]`);
      if (medalEl) {
        medalEl.textContent = medal.label;
        medalEl.setAttribute('data-tier', medal.tier);
      }
    }

    if (activeGameId) {
      els.hudBest.textContent = String(profile.best[activeGameId] || 0);
    }

    let doneCount = 0;
    els.missionList.innerHTML = '';
    for (const m of MISSIONS) {
      const done = !!profile.missionsDone[m.id];
      if (done) doneCount++;
      const li = document.createElement('li');
      li.className = `mission-item${done ? ' done' : ''}`;
      li.innerHTML = `
        <span class="mission-check" aria-hidden="true">${done ? '&#10003;' : ''}</span>
        <span class="mission-text">${m.label}</span>
        <span class="mission-xp">+${m.xp}</span>
      `;
      els.missionList.appendChild(li);
    }
    els.missionsProgress.textContent = `${doneCount} / ${MISSIONS.length}`;
  }

  function updateHUD(score, extraVal) {
    els.hudScore.textContent = String(score);
    if (extraVal !== undefined) {
      els.hudExtraValue.textContent = String(extraVal);
    }
    if (score > (profile.best[activeGameId] || 0)) {
      profile.best[activeGameId] = score;
      els.hudBest.textContent = String(score);
      const bestEl = document.querySelector(`[data-best-for="${activeGameId}"]`);
      if (bestEl) bestEl.textContent = String(score);
    }
  }

  /* ------------------------------------------------------------------------
     4. SHARED PARTICLE & FLOATING TEXT SYSTEM
     ------------------------------------------------------------------------ */
  class Effects {
    constructor() {
      this.particles = [];
      this.popups = [];
      this.shakeTime = 0;
      this.shakeMag = 0;
    }

    clear() {
      this.particles.length = 0;
      this.popups.length = 0;
      this.shakeTime = 0;
    }

    burst(x, y, color, count = 12, speed = 180) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const spd = speed * (0.45 + Math.random() * 0.75);
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          size: 2.5 + Math.random() * 4,
          color,
          life: 0.42 + Math.random() * 0.25,
          maxLife: 0.65,
          gravity: 340
        });
      }
    }

    popup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        text,
        color,
        life: 0.85,
        maxLife: 0.85
      });
    }

    shake(mag = 5, duration = 0.14) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    update(dt) {
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeMag = 0;
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const f = this.popups[i];
        f.life -= dt;
        if (f.life <= 0) {
          this.popups.splice(i, 1);
          continue;
        }
        f.y -= 42 * dt;
      }
    }

    applyShake(ctx) {
      if (this.shakeTime > 0 && this.shakeMag > 0) {
        const dx = (Math.random() - 0.5) * 2 * this.shakeMag;
        const dy = (Math.random() - 0.5) * 2 * this.shakeMag;
        ctx.translate(dx, dy);
      }
    }

    draw(ctx) {
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        ctx.restore();
      }
      for (const f of this.popups) {
        const alpha = Math.min(1, (f.life / f.maxLife) * 1.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 15px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    }
  }

  /* ------------------------------------------------------------------------
     5. GAME 01: STACK (2.5D Precision Timing Tower)
     ------------------------------------------------------------------------ */
  class StackGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0;
      this.streak = 0;
      this.slabH = 26;
      this.baseWidth = 210;
      this.blocks = [{ x: -this.baseWidth / 2, w: this.baseWidth, level: 0, colorIdx: 0 }];
      this.debris = [];
      this.flashes = [];
      this.cameraY = 0;
      this.targetCameraY = 0;
      this.spawnNext();
      this.host.updateHUD(0, '0');
    }

    spawnNext() {
      const top = this.blocks[this.blocks.length - 1];
      const level = this.blocks.length;
      const dir = level % 2 === 1 ? 1 : -1;
      const range = 195;
      const speed = Math.min(430, 190 + level * 7.5);
      this.mover = {
        x: dir > 0 ? -range - top.w * 0.5 : range - top.w * 0.5,
        w: top.w,
        level,
        dir,
        speed,
        range,
        colorIdx: level
      };
      this.targetCameraY = Math.max(0, (level - 6) * this.slabH);
    }

    drop() {
      if (!this.mover) return;
      const prev = this.blocks[this.blocks.length - 1];
      const cur = this.mover;
      const pal = getPalette();
      const color = pal.slabPalette[cur.colorIdx % pal.slabPalette.length];

      const delta = cur.x - prev.x;
      const absDelta = Math.abs(delta);
      const perfectTol = 6.5;

      // Missed completely
      if (absDelta >= cur.w) {
        this.debris.push({
          x: cur.x,
          y: cur.level * this.slabH,
          w: cur.w,
          h: this.slabH,
          vx: cur.dir * 60,
          vy: 20,
          rot: 0,
          vrot: cur.dir * 2.2,
          color
        });
        this.mover = null;
        Sound.fail();
        this.fx.shake(7, 0.2);
        this.host.gameOver(this.score);
        return;
      }

      let placedX = cur.x;
      let placedW = cur.w;

      if (absDelta <= perfectTol) {
        // PERFECT SNAP
        placedX = prev.x;
        placedW = prev.w;
        this.streak++;
        this.score += 1 + Math.min(3, Math.floor(this.streak / 3));

        // Regrow bonus on 5+ streak
        let bonusText = this.streak > 1 ? `PERFECT x${this.streak}` : 'PERFECT';
        if (this.streak >= 5 && placedW < this.baseWidth) {
          const grow = Math.min(18, this.baseWidth - placedW);
          placedW += grow;
          placedX -= grow / 2;
          bonusText = 'EXPAND +WIDTH';
        }

        const worldScreenY = this.levelToScreenY(cur.level);
        const cx = this.host.width * 0.5 + placedX + placedW * 0.5;
        this.flashes.push({
          x: placedX,
          w: placedW,
          level: cur.level,
          life: 0.42,
          maxLife: 0.42
        });
        this.fx.burst(cx, worldScreenY, pal.amber, 14, 150);
        this.fx.popup(cx, worldScreenY - 18, bonusText, pal.amber);
        Sound.perfect(this.streak);

        if (this.streak >= 3) {
          completeMission('m_stack_streak');
        }
      } else {
        // SHEAR OVERHANG
        this.streak = 0;
        this.score += 1;
        const overlapStart = Math.max(cur.x, prev.x);
        const overlapEnd = Math.min(cur.x + cur.w, prev.x + prev.w);
        placedX = overlapStart;
        placedW = overlapEnd - overlapStart;

        const cutW = cur.w - placedW;
        const cutX = delta > 0 ? overlapEnd : cur.x;
        this.debris.push({
          x: cutX,
          y: cur.level * this.slabH,
          w: cutW,
          h: this.slabH,
          vx: delta > 0 ? 75 : -75,
          vy: 30,
          rot: 0,
          vrot: delta > 0 ? 3.2 : -3.2,
          color
        });
        Sound.place(this.blocks.length);
      }

      this.blocks.push({
        x: placedX,
        w: placedW,
        level: cur.level,
        colorIdx: cur.colorIdx
      });

      this.host.updateHUD(this.score, this.streak > 0 ? `x${this.streak}` : '0');
      this.spawnNext();
    }

    levelToScreenY(level) {
      const baseLine = this.host.height - 86;
      return baseLine - level * this.slabH + this.cameraY;
    }

    onAction() {
      this.drop();
    }

    onKeyDown(key) {
      if (key === ' ' || key === 'ArrowDown' || key === 'Enter') {
        this.drop();
        return true;
      }
      return false;
    }

    update(dt) {
      this.fx.update(dt);
      this.cameraY += (this.targetCameraY - this.cameraY) * Math.min(1, dt * 7);

      if (this.mover) {
        this.mover.x += this.mover.dir * this.mover.speed * dt;
        const minX = -this.mover.range - this.mover.w * 0.5;
        const maxX = this.mover.range - this.mover.w * 0.5;
        if (this.mover.x > maxX) {
          this.mover.x = maxX;
          this.mover.dir = -1;
        } else if (this.mover.x < minX) {
          this.mover.x = minX;
          this.mover.dir = 1;
        }
      }

      for (let i = this.debris.length - 1; i >= 0; i--) {
        const d = this.debris[i];
        d.vy -= 620 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot += d.vrot * dt;
        if (d.y < this.cameraY - 300) {
          this.debris.splice(i, 1);
        }
      }

      for (let i = this.flashes.length - 1; i >= 0; i--) {
        this.flashes[i].life -= dt;
        if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
      }
    }

    drawSlab(ctx, cx, screenY, w, h, color, pal) {
      const bevel = 7;
      // Top bevel face
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, screenY);
      ctx.lineTo(cx + w, screenY);
      ctx.lineTo(cx + w - bevel * 0.7, screenY - bevel);
      ctx.lineTo(cx + bevel * 0.7, screenY - bevel);
      ctx.closePath();
      ctx.fill();

      // Slight highlight on top bevel
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();

      // Main front face
      ctx.fillStyle = color;
      ctx.fillRect(cx, screenY, w, h);

      // Tactile bottom shadow lip
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(cx, screenY + h - 4, w, 4);

      // Crisp left specular edge
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(cx, screenY, 3, h);

      // Outline
      ctx.strokeStyle = pal.dark ? 'rgba(0,0,0,0.35)' : 'rgba(26,25,23,0.15)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 0.5, screenY + 0.5, w - 1, h - 1);
    }

    draw(ctx, w, h) {
      const pal = getPalette();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle elevation ruler markers on sides
      ctx.save();
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = pal.muted;
      ctx.globalAlpha = 0.45;
      const startLv = Math.max(0, Math.floor(this.cameraY / this.slabH) - 2);
      for (let lv = startLv; lv < startLv + 26; lv += 5) {
        const sy = this.levelToScreenY(lv);
        if (sy < 12 || sy > h - 12) continue;
        ctx.fillRect(14, sy, 10, 1);
        ctx.fillText(String(lv).padStart(2, '0'), 28, sy + 3);
      }
      ctx.restore();

      ctx.save();
      this.fx.applyShake(ctx);
      const centerX = w * 0.5;

      // Foundation pedestal
      const pedY = this.levelToScreenY(0) + this.slabH;
      ctx.fillStyle = pal.gridLine;
      ctx.fillRect(centerX - this.baseWidth / 2 - 14, pedY, this.baseWidth + 28, h - pedY + 40);

      // Placed blocks
      for (const b of this.blocks) {
        const sy = this.levelToScreenY(b.level);
        if (sy > h + 40 || sy < -60) continue;
        const color = pal.slabPalette[b.colorIdx % pal.slabPalette.length];
        this.drawSlab(ctx, centerX + b.x, sy, b.w, this.slabH, color, pal);
      }

      // Perfect flash rings
      for (const f of this.flashes) {
        const sy = this.levelToScreenY(f.level);
        const progress = 1 - f.life / f.maxLife;
        const pad = progress * 22;
        ctx.save();
        ctx.globalAlpha = (1 - progress) * 0.85;
        ctx.strokeStyle = pal.amber;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(centerX + f.x - pad, sy - pad * 0.35, f.w + pad * 2, this.slabH + pad * 0.7);
        ctx.restore();
      }

      // Active moving slab
      if (this.mover) {
        const sy = this.levelToScreenY(this.mover.level);
        const color = pal.slabPalette[this.mover.colorIdx % pal.slabPalette.length];
        this.drawSlab(ctx, centerX + this.mover.x, sy, this.mover.w, this.slabH, color, pal);
      }

      // Falling sheared debris
      for (const d of this.debris) {
        const sy = this.host.height - 86 - d.y + this.cameraY;
        ctx.save();
        ctx.translate(centerX + d.x + d.w / 2, sy + d.h / 2);
        ctx.rotate(d.rot);
        ctx.fillStyle = d.color;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.restore();
      }

      this.fx.draw(ctx);
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------------
     6. GAME 02: ORBIT (Dual-Ring Kinetic Reflex Flow)
     ------------------------------------------------------------------------ */
  class OrbitGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0;
      this.flow = 1;
      this.angle = -Math.PI / 2;
      this.angularSpeed = 1.95; // rad/s
      this.lane = 1; // 0 = inner, 1 = outer
      this.laneLerp = 1;
      this.trail = [];
      this.pips = [];
      this.hazards = [];
      this.elapsed = 0;
      this.pipTimer = 0;
      this.hazardTimer = 1.1;
      this.graceTime = 0;
      this.survivalAccum = 0;

      // Seed initial pips
      for (let i = 0; i < 4; i++) {
        this.spawnPip(this.angle + 0.9 + i * 0.65, i % 2);
      }
      this.host.updateHUD(0, 'x1');
    }

    spawnPip(angle, lane) {
      this.pips.push({
        angle: this.normAngle(angle),
        lane,
        pulse: Math.random() * Math.PI * 2,
        collected: false
      });
    }

    spawnHazard() {
      const lane = Math.random() < 0.5 ? 0 : 1;
      // Spawn ahead of player with comfortable reaction distance
      const ahead = 2.15 + Math.random() * 1.1;
      const span = 0.28 + Math.min(0.18, this.elapsed * 0.003);
      const speed = (Math.random() < 0.35 ? -0.45 : 0.32) * (1 + Math.min(0.8, this.elapsed * 0.01));
      this.hazards.push({
        angle: this.normAngle(this.angle + ahead),
        lane,
        span,
        speed,
        age: 0,
        maxAge: 7.5
      });
    }

    normAngle(a) {
      const tau = Math.PI * 2;
      return ((a % tau) + tau) % tau;
    }

    angleDiff(a, b) {
      let d = this.normAngle(a - b);
      if (d > Math.PI) d -= Math.PI * 2;
      return Math.abs(d);
    }

    flipLane() {
      this.lane = this.lane === 0 ? 1 : 0;
      this.graceTime = 0.085;
      Sound.switchRing(this.lane === 1);
    }

    onAction() {
      this.flipLane();
    }

    onKeyDown(key) {
      if (key === ' ' || key === 'ArrowUp' || key === 'ArrowDown' || key === 'Enter') {
        this.flipLane();
        return true;
      }
      return false;
    }

    update(dt) {
      this.fx.update(dt);
      this.elapsed += dt;
      if (this.graceTime > 0) this.graceTime -= dt;

      // Speed gently ramps
      this.angularSpeed = Math.min(3.5, 1.95 + this.elapsed * 0.024);
      this.angle = this.normAngle(this.angle + this.angularSpeed * dt);
      this.laneLerp += (this.lane - this.laneLerp) * Math.min(1, dt * 22);

      // Trail
      this.trail.unshift({ angle: this.angle, laneLerp: this.laneLerp, life: 0.25 });
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }

      // Spawn pips to keep board rewarding
      this.pipTimer -= dt;
      if (this.pipTimer <= 0 && this.pips.length < 6) {
        const lane = Math.random() < 0.5 ? 0 : 1;
        this.spawnPip(this.angle + 1.8 + Math.random() * 2.2, lane);
        this.pipTimer = 0.72;
      }

      // Spawn hazards
      this.hazardTimer -= dt;
      const maxHazards = Math.min(6, 2 + Math.floor(this.elapsed / 12));
      if (this.hazardTimer <= 0 && this.hazards.length < maxHazards) {
        this.spawnHazard();
        this.hazardTimer = Math.max(0.75, 1.65 - this.elapsed * 0.015);
      }

      const { cx, cy, rInner, rOuter } = this.getMetrics();
      const playerR = rInner + (rOuter - rInner) * this.laneLerp;
      const px = cx + Math.cos(this.angle) * playerR;
      const py = cy + Math.sin(this.angle) * playerR;
      const pal = getPalette();

      // Check pip collection
      for (let i = this.pips.length - 1; i >= 0; i--) {
        const pip = this.pips[i];
        pip.pulse += dt * 5;
        if (Math.abs(this.laneLerp - pip.lane) < 0.42 && this.angleDiff(this.angle, pip.angle) < 0.2) {
          this.pips.splice(i, 1);
          const pts = 10 * this.flow;
          this.score += pts;
          this.flow = Math.min(8, this.flow + 1);
          Sound.place(this.flow + 2);
          this.fx.burst(px, py, pal.amber, 10, 130);
          this.fx.popup(px, py - 14, `+${pts}`, pal.amber);
          this.host.updateHUD(this.score, `x${this.flow}`);
          if (this.score >= 120) {
            completeMission('m_orbit_score');
          }
        }
      }

      // Update hazards & check collisions
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const hz = this.hazards[i];
        hz.age += dt;
        hz.angle = this.normAngle(hz.angle + hz.speed * dt);
        if (hz.age > hz.maxAge) {
          this.hazards.splice(i, 1);
          continue;
        }
        // Grace period during fade-in (0.6s) and lane flip
        if (hz.age < 0.65 || this.graceTime > 0) continue;

        if (Math.abs(this.laneLerp - hz.lane) < 0.35 && this.angleDiff(this.angle, hz.angle) < hz.span * 0.5 + 0.07) {
          Sound.fail();
          this.fx.burst(px, py, pal.vermilion, 22, 220);
          this.fx.shake(8, 0.22);
          this.host.gameOver(this.score);
          return;
        }
      }

      // Continuous survival score trickle
      this.survivalAccum = (this.survivalAccum || 0) + dt * 4;
      if (this.survivalAccum >= 1) {
        const gain = Math.floor(this.survivalAccum);
        this.survivalAccum -= gain;
        this.score += gain;
        this.host.updateHUD(this.score, `x${this.flow}`);
        if (this.score >= 120) {
          completeMission('m_orbit_score');
        }
      }
    }

    getMetrics() {
      const w = this.host.width;
      const h = this.host.height;
      const minDim = Math.min(w, h);
      return {
        cx: w * 0.5,
        cy: h * 0.5,
        rInner: minDim * 0.22,
        rOuter: minDim * 0.36
      };
    }

    draw(ctx, w, h) {
      const pal = getPalette();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      this.fx.applyShake(ctx);
      const { cx, cy, rInner, rOuter } = this.getMetrics();

      // Subtle concentric reference dial ticks
      ctx.save();
      ctx.strokeStyle = pal.gridLine;
      ctx.lineWidth = 1;
      for (let i = 0; i < 24; i++) {
        const a = (Math.PI * 2 * i) / 24;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (rOuter + 14), cy + Math.sin(a) * (rOuter + 14));
        ctx.lineTo(cx + Math.cos(a) * (rOuter + (i % 3 === 0 ? 22 : 18)), cy + Math.sin(a) * (rOuter + (i % 3 === 0 ? 22 : 18)));
        ctx.stroke();
      }
      ctx.restore();

      // Inner & Outer track rings
      [rInner, rOuter].forEach((r, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = idx === this.lane ? pal.ink : pal.gridLine;
        ctx.globalAlpha = idx === this.lane ? 0.38 : 0.9;
        ctx.lineWidth = idx === this.lane ? 3 : 2;
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      // Central core dial showing Flow multiplier
      ctx.beginPath();
      ctx.arc(cx, cy, rInner * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = pal.bgAlt;
      ctx.fill();
      ctx.strokeStyle = pal.gridLine;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = pal.muted;
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('FLOW', cx, cy - 8);
      ctx.fillStyle = this.flow >= 4 ? pal.amber : pal.ink;
      ctx.font = '700 22px "Space Grotesk", sans-serif';
      ctx.fillText(`x${this.flow}`, cx, cy + 16);

      // Pips
      for (const pip of this.pips) {
        const r = pip.lane === 0 ? rInner : rOuter;
        const x = cx + Math.cos(pip.angle) * r;
        const y = cy + Math.sin(pip.angle) * r;
        const sz = 6.5 + Math.sin(pip.pulse) * 1.5;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = pal.amber;
        ctx.fillRect(-sz * 0.7, -sz * 0.7, sz * 1.4, sz * 1.4);
        ctx.restore();
      }

      // Hazards
      for (const hz of this.hazards) {
        const r = hz.lane === 0 ? rInner : rOuter;
        const fadeIn = Math.min(1, hz.age / 0.65);
        const fadeOut = hz.age > hz.maxAge - 0.6 ? Math.max(0, (hz.maxAge - hz.age) / 0.6) : 1;
        ctx.save();
        ctx.globalAlpha = fadeIn * fadeOut;
        ctx.beginPath();
        ctx.arc(cx, cy, r, hz.angle - hz.span * 0.5, hz.angle + hz.span * 0.5);
        ctx.strokeStyle = pal.vermilion;
        ctx.lineWidth = fadeIn < 1 ? 4 : 11;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Player trail
      for (const t of this.trail) {
        const r = rInner + (rOuter - rInner) * t.laneLerp;
        const x = cx + Math.cos(t.angle) * r;
        const y = cy + Math.sin(t.angle) * r;
        ctx.save();
        ctx.globalAlpha = (t.life / 0.25) * 0.35;
        ctx.fillStyle = pal.teal;
        ctx.beginPath();
        ctx.arc(x, y, 7 * (t.life / 0.25), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Player puck
      const pr = rInner + (rOuter - rInner) * this.laneLerp;
      const px = cx + Math.cos(this.angle) * pr;
      const py = cy + Math.sin(this.angle) * pr;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fillStyle = pal.teal;
      ctx.fill();
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      this.fx.draw(ctx);
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------------
     7. GAME 03: RICOCHET (Aim & Physics Ball-Chain Brick Breaker)
     ------------------------------------------------------------------------ */
  class RicochetGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.cols = 7;
      this.rows = 8;
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.level = 1;
      this.ballCount = 1;
      this.pendingBalls = 0;
      this.blocks = [];
      this.pickups = [];
      this.balls = [];
      this.phase = 'aim'; // 'aim' | 'firing'
      this.launchX = 0.5; // normalized 0..1 of arena
      this.nextLaunchX = null;
      this.aimAngle = -Math.PI / 2;
      this.isDragging = false;
      this.spawnQueue = 0;
      this.spawnTimer = 0;
      this.bouncePitch = 0;
      this.speedMult = 1;

      this.spawnRow();
      this.host.updateHUD(0, '1');
      els.btnFastForward.hidden = true;
    }

    getArena() {
      const w = this.host.width;
      const h = this.host.height;
      const padX = Math.max(24, (w - Math.min(w - 32, 460)) * 0.5);
      const arenaW = w - padX * 2;
      const padTop = 24;
      const padBot = 36;
      const arenaH = h - padTop - padBot;
      const cellW = arenaW / this.cols;
      const cellH = arenaH / this.rows;
      return { x: padX, y: padTop, w: arenaW, h: arenaH, cellW, cellH };
    }

    spawnRow() {
      // Shift existing rows down
      for (const b of this.blocks) b.row++;
      for (const p of this.pickups) p.row++;

      // Check danger line
      if (this.blocks.some((b) => b.row >= this.rows - 1)) {
        Sound.fail();
        this.fx.shake(8, 0.22);
        els.btnFastForward.hidden = true;
        this.host.gameOver(this.level - 1);
        return;
      }

      // Remove pickups that dropped past floor
      this.pickups = this.pickups.filter((p) => p.row < this.rows - 1);

      // Choose 1 pickup cell and 2..5 block cells in row 0
      const cols = Array.from({ length: this.cols }, (_, i) => i);
      for (let i = cols.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cols[i], cols[j]] = [cols[j], cols[i]];
      }

      const pickupCol = cols[0];
      this.pickups.push({ col: pickupCol, row: 0 });

      const count = Math.min(this.cols - 1, 2 + Math.floor(Math.random() * 3) + (this.level > 8 ? 1 : 0));
      for (let i = 1; i <= count; i++) {
        const isTough = Math.random() < 0.22 && this.level >= 3;
        const hp = isTough ? this.level * 2 : this.level;
        this.blocks.push({
          col: cols[i],
          row: 0,
          hp,
          maxHp: hp,
          hitFlash: 0
        });
      }
    }

    updateAimFromPoint(px, py) {
      const a = this.getArena();
      const ox = a.x + this.launchX * a.w;
      const oy = a.y + a.h - 10;
      let ang = Math.atan2(py - oy, px - ox);
      // Clamp upward between -168 deg and -12 deg
      const minAng = -Math.PI + 0.21;
      const maxAng = -0.21;
      if (ang > 0) {
        ang = px < ox ? minAng : maxAng;
      } else {
        ang = Math.max(minAng, Math.min(maxAng, ang));
      }
      this.aimAngle = ang;
    }

    fire() {
      if (this.phase !== 'aim') return;
      this.phase = 'firing';
      this.spawnQueue = this.ballCount;
      this.spawnTimer = 0;
      this.nextLaunchX = null;
      this.bouncePitch = 0;
      this.speedMult = 1;
      els.btnFastForward.hidden = false;
      Sound.click();
    }

    fastForward() {
      if (this.phase === 'firing') {
        this.speedMult = 3.2;
      }
    }

    onPointerDown(x, y) {
      if (this.phase !== 'aim') return;
      this.isDragging = true;
      this.updateAimFromPoint(x, y);
    }

    onPointerMove(x, y) {
      if (this.phase !== 'aim') return;
      this.updateAimFromPoint(x, y);
    }

    onPointerUp(x, y) {
      if (this.phase !== 'aim') return;
      if (this.isDragging) {
        this.updateAimFromPoint(x, y);
        this.isDragging = false;
        this.fire();
      }
    }

    onKeyDown(key) {
      if (this.phase !== 'aim') {
        if (key === ' ') {
          this.fastForward();
          return true;
        }
        return false;
      }
      if (key === 'ArrowLeft') {
        this.aimAngle = Math.max(-Math.PI + 0.21, this.aimAngle - 0.08);
        return true;
      }
      if (key === 'ArrowRight') {
        this.aimAngle = Math.min(-0.21, this.aimAngle + 0.08);
        return true;
      }
      if (key === ' ' || key === 'Enter') {
        this.fire();
        return true;
      }
      return false;
    }

    update(dt) {
      this.fx.update(dt);
      const a = this.getArena();
      const pal = getPalette();
      const simDt = Math.min(0.032, dt) * this.speedMult;

      for (const b of this.blocks) {
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
      }

      if (this.phase !== 'firing') return;

      // Release queued balls smoothly
      if (this.spawnQueue > 0) {
        this.spawnTimer -= simDt;
        if (this.spawnTimer <= 0) {
          const speed = 560;
          this.balls.push({
            x: a.x + this.launchX * a.w,
            y: a.y + a.h - 10,
            vx: Math.cos(this.aimAngle) * speed,
            vy: Math.sin(this.aimAngle) * speed,
            r: 6
          });
          this.spawnQueue--;
          this.spawnTimer = 0.068;
        }
      }

      // Sub-step ball physics for crisp corner & wall collisions
      const subSteps = 3;
      const stepDt = simDt / subSteps;

      for (let s = 0; s < subSteps; s++) {
        for (let i = this.balls.length - 1; i >= 0; i--) {
          const ball = this.balls[i];
          ball.x += ball.vx * stepDt;
          ball.y += ball.vy * stepDt;

          // Wall bounces
          if (ball.x - ball.r < a.x) {
            ball.x = a.x + ball.r;
            ball.vx = Math.abs(ball.vx);
          } else if (ball.x + ball.r > a.x + a.w) {
            ball.x = a.x + a.w - ball.r;
            ball.vx = -Math.abs(ball.vx);
          }
          if (ball.y - ball.r < a.y) {
            ball.y = a.y + ball.r;
            ball.vy = Math.abs(ball.vy);
            // Prevent perfectly horizontal traps
            if (Math.abs(ball.vy) < 40) ball.vy = 60;
          }

          // Floor return
          if (ball.y + ball.r >= a.y + a.h - 2 && ball.vy > 0) {
            if (this.nextLaunchX === null) {
              this.nextLaunchX = Math.max(0.06, Math.min(0.94, (ball.x - a.x) / a.w));
            }
            this.balls.splice(i, 1);
            continue;
          }

          // Pickup collision
          for (let pIdx = this.pickups.length - 1; pIdx >= 0; pIdx--) {
            const p = this.pickups[pIdx];
            const px = a.x + (p.col + 0.5) * a.cellW;
            const py = a.y + (p.row + 0.5) * a.cellH;
            const dx = ball.x - px;
            const dy = ball.y - py;
            if (dx * dx + dy * dy < 16 * 16) {
              this.pickups.splice(pIdx, 1);
              this.pendingBalls++;
              Sound.place(6);
              this.fx.burst(px, py, pal.moss, 8, 110);
              this.fx.popup(px, py - 8, '+1', pal.moss);
            }
          }

          // Block AABB collision
          const pad = 4;
          for (let bIdx = this.blocks.length - 1; bIdx >= 0; bIdx--) {
            const b = this.blocks[bIdx];
            const rx = a.x + b.col * a.cellW + pad;
            const ry = a.y + b.row * a.cellH + pad;
            const rw = a.cellW - pad * 2;
            const rh = a.cellH - pad * 2;

            const closestX = Math.max(rx, Math.min(ball.x, rx + rw));
            const closestY = Math.max(ry, Math.min(ball.y, ry + rh));
            const dx = ball.x - closestX;
            const dy = ball.y - closestY;

            if (dx * dx + dy * dy <= ball.r * ball.r) {
              if (Math.abs(dx) > Math.abs(dy)) {
                ball.vx = dx >= 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
              } else {
                ball.vy = dy >= 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
              }
              b.hp--;
              b.hitFlash = 1;
              this.bouncePitch++;
              Sound.bounce(this.bouncePitch);

              if (b.hp <= 0) {
                this.blocks.splice(bIdx, 1);
                this.fx.burst(rx + rw / 2, ry + rh / 2, pal.vermilion, 10, 140);
                this.fx.shake(2.5, 0.06);
              }
              break;
            }
          }
        }
      }

      // Turn complete
      if (this.spawnQueue === 0 && this.balls.length === 0) {
        this.ballCount += this.pendingBalls;
        this.pendingBalls = 0;
        if (this.nextLaunchX !== null) this.launchX = this.nextLaunchX;
        this.level++;
        this.phase = 'aim';
        els.btnFastForward.hidden = true;
        this.host.updateHUD(this.level - 1, String(this.ballCount));
        if (this.ballCount >= 6) {
          completeMission('m_ricochet_balls');
        }
        this.spawnRow();
      }
    }

    draw(ctx, w, h) {
      const pal = getPalette();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      this.fx.applyShake(ctx);
      const a = this.getArena();

      // Arena well
      ctx.fillStyle = pal.bgAlt;
      ctx.fillRect(a.x, a.y, a.w, a.h);
      ctx.strokeStyle = pal.gridLine;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(a.x, a.y, a.w, a.h);

      // Danger line (row rows - 1)
      const dangerY = a.y + (this.rows - 1) * a.cellH;
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = pal.vermilion;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(a.x, dangerY);
      ctx.lineTo(a.x + a.w, dangerY);
      ctx.stroke();
      ctx.restore();

      // Pickups (+1 orbs)
      for (const p of this.pickups) {
        const px = a.x + (p.col + 0.5) * a.cellW;
        const py = a.y + (p.row + 0.5) * a.cellH;
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.strokeStyle = pal.moss;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = pal.moss;
        ctx.fill();
      }

      // Blocks
      const pad = 4;
      for (const b of this.blocks) {
        const rx = a.x + b.col * a.cellW + pad;
        const ry = a.y + b.row * a.cellH + pad;
        const rw = a.cellW - pad * 2;
        const rh = a.cellH - pad * 2;

        const ratio = Math.min(1, b.hp / Math.max(4, this.level * 1.5));
        const fill = b.hitFlash > 0.2
          ? pal.ink
          : ratio > 0.65
          ? pal.vermilion
          : ratio > 0.35
          ? pal.amber
          : pal.teal;

        ctx.fillStyle = fill;
        roundRect(ctx, rx, ry, rw, rh, 6);
        ctx.fill();

        // Bottom bevel
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(rx + 2, ry + rh - 3, rw - 4, 3);

        // HP label
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 13px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.hp), rx + rw * 0.5, ry + rh * 0.5);
      }

      // Aim trajectory preview with wall bounce
      const ox = a.x + this.launchX * a.w;
      const oy = a.y + a.h - 10;
      if (this.phase === 'aim') {
        ctx.save();
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = pal.ink;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ox, oy);

        let dx = Math.cos(this.aimAngle);
        let dy = Math.sin(this.aimAngle);
        let maxLen = 280;
        let tWall = Infinity;
        if (dx < -0.001) tWall = Math.min(tWall, (a.x + 6 - ox) / dx);
        if (dx > 0.001) tWall = Math.min(tWall, (a.x + a.w - 6 - ox) / dx);
        if (dy < -0.001) tWall = Math.min(tWall, (a.y + 6 - oy) / dy);

        if (tWall < maxLen) {
          const hx = ox + dx * tWall;
          const hy = oy + dy * tWall;
          ctx.lineTo(hx, hy);
          const rem = Math.min(120, maxLen - tWall);
          ctx.lineTo(hx - dx * rem, hy + dy * rem);
        } else {
          ctx.lineTo(ox + dx * maxLen, oy + dy * maxLen);
        }
        ctx.stroke();
        ctx.restore();

        // Launch cannon ball indicator
        ctx.beginPath();
        ctx.arc(ox, oy, 7, 0, Math.PI * 2);
        ctx.fillStyle = pal.ink;
        ctx.fill();

        ctx.fillStyle = pal.muted;
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`x${this.ballCount}`, ox, oy + 19);
      }

      // Active flying balls
      for (const ball of this.balls) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fillStyle = pal.ink;
        ctx.fill();
      }

      this.fx.draw(ctx);
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------------
     8. GAME 04: GRIDFIT (8x8 Polyomino Line-Blaster)
     ------------------------------------------------------------------------ */
  const SHAPES = [
    [[1]],
    [[1, 1]],
    [[1], [1]],
    [[1, 1, 1]],
    [[1], [1], [1]],
    [[1, 1, 1, 1]],
    [[1], [1], [1], [1]],
    [[1, 1], [1, 1]],
    [[1, 1, 1], [1, 1, 1], [1, 1, 1]],
    [[1, 0], [1, 1]],
    [[0, 1], [1, 1]],
    [[1, 1], [1, 0]],
    [[1, 1], [0, 1]],
    [[1, 1, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 1, 1]],
    [[1, 1, 0], [0, 1, 1]],
    [[0, 1, 1], [1, 1, 0]],
    [[1, 0, 0], [1, 1, 1]],
    [[0, 0, 1], [1, 1, 1]],
    [[1, 1, 1], [1, 0, 0]],
    [[1, 1, 1], [0, 0, 1]]
  ];

  class GridFitGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.size = 8;
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0;
      this.combo = 0;
      this.grid = Array.from({ length: this.size }, () => Array(this.size).fill(null));
      this.tray = [null, null, null];
      this.draggingIdx = -1;
      this.selectedIdx = -1;
      this.pointerX = 0;
      this.pointerY = 0;
      this.clearFlashes = [];
      this.refillTray();
      this.host.updateHUD(0, '0');
    }

    refillTray() {
      const pal = getPalette();
      for (let i = 0; i < 3; i++) {
        // Favor smaller pieces slightly early on for smooth flow
        const maxPool = this.score < 120 ? 15 : SHAPES.length;
        const shape = SHAPES[Math.floor(Math.random() * maxPool)];
        const colorIdx = Math.floor(Math.random() * pal.slabPalette.length);
        this.tray[i] = {
          cells: shape,
          rows: shape.length,
          cols: shape[0].length,
          colorIdx
        };
      }
      this.checkGameOver();
    }

    getLayout() {
      const w = this.host.width;
      const h = this.host.height;
      const trayH = 114;
      const topPad = 18;
      const availH = h - trayH - topPad - 12;
      const availW = w - 36;
      const boardSize = Math.floor(Math.min(availW, availH) / this.size) * this.size;
      const cell = boardSize / this.size;
      const boardX = Math.floor((w - boardSize) * 0.5);
      const boardY = topPad + Math.floor((availH - boardSize) * 0.5);
      const trayY = boardY + boardSize + 14;
      return { boardX, boardY, boardSize, cell, trayY, trayH, w, h };
    }

    canPlace(piece, r0, c0) {
      if (!piece) return false;
      for (let r = 0; r < piece.rows; r++) {
        for (let c = 0; c < piece.cols; c++) {
          if (!piece.cells[r][c]) continue;
          const gr = r0 + r;
          const gc = c0 + c;
          if (gr < 0 || gr >= this.size || gc < 0 || gc >= this.size) return false;
          if (this.grid[gr][gc] !== null) return false;
        }
      }
      return true;
    }

    hasAnyMove() {
      for (const piece of this.tray) {
        if (!piece) continue;
        for (let r = 0; r < this.size; r++) {
          for (let c = 0; c < this.size; c++) {
            if (this.canPlace(piece, r, c)) return true;
          }
        }
      }
      return false;
    }

    checkGameOver() {
      if (this.tray.every((p) => p === null)) return;
      if (!this.hasAnyMove()) {
        Sound.fail();
        this.fx.shake(7, 0.22);
        this.host.gameOver(this.score);
      }
    }

    pointerToGridAnchor(piece, px, py, liftY = 0) {
      const L = this.getLayout();
      const targetX = px - (piece.cols * L.cell) * 0.5;
      const targetY = py - liftY - (piece.rows * L.cell) * 0.5;
      const col = Math.round((targetX - L.boardX) / L.cell);
      const row = Math.round((targetY - L.boardY) / L.cell);
      return { row, col };
    }

    placePiece(trayIdx, r0, c0) {
      const piece = this.tray[trayIdx];
      if (!this.canPlace(piece, r0, c0)) return false;

      const pal = getPalette();
      const L = this.getLayout();
      let placedCells = 0;

      for (let r = 0; r < piece.rows; r++) {
        for (let c = 0; c < piece.cols; c++) {
          if (piece.cells[r][c]) {
            this.grid[r0 + r][c0 + c] = piece.colorIdx;
            placedCells++;
          }
        }
      }

      this.tray[trayIdx] = null;
      this.score += placedCells * 5;

      // Detect completed rows & columns
      const fullRows = [];
      const fullCols = [];
      for (let r = 0; r < this.size; r++) {
        if (this.grid[r].every((v) => v !== null)) fullRows.push(r);
      }
      for (let c = 0; c < this.size; c++) {
        let full = true;
        for (let r = 0; r < this.size; r++) {
          if (this.grid[r][c] === null) {
            full = false;
            break;
          }
        }
        if (full) fullCols.push(c);
      }

      const clearedLines = fullRows.length + fullCols.length;
      if (clearedLines > 0) {
        this.combo++;
        const clearedSet = new Set();
        for (const r of fullRows) {
          for (let c = 0; c < this.size; c++) clearedSet.add(`${r},${c}`);
        }
        for (const c of fullCols) {
          for (let r = 0; r < this.size; r++) clearedSet.add(`${r},${c}`);
        }

        for (const key of clearedSet) {
          const [r, c] = key.split(',').map(Number);
          const colorIdx = this.grid[r][c];
          const cx = L.boardX + (c + 0.5) * L.cell;
          const cy = L.boardY + (r + 0.5) * L.cell;
          this.fx.burst(cx, cy, pal.slabPalette[colorIdx % pal.slabPalette.length], 5, 135);
          this.clearFlashes.push({ r, c, life: 0.25, maxLife: 0.25 });
          this.grid[r][c] = null;
        }

        const lineBonus = clearedLines * clearedLines * 40 * this.combo;
        this.score += lineBonus;
        Sound.shatter(this.combo);
        this.fx.shake(4 + clearedLines * 1.8, 0.16);

        const label =
          clearedLines >= 2
            ? `${clearedLines}x CROSS CLEAR +${lineBonus}`
            : this.combo > 1
            ? `STREAK x${this.combo} +${lineBonus}`
            : `CLEAR +${lineBonus}`;
        this.fx.popup(L.boardX + L.boardSize * 0.5, L.boardY + L.boardSize * 0.45, label, pal.amber);

        if (clearedLines >= 2) {
          completeMission('m_gridfit_multi');
        }
      } else {
        this.combo = 0;
        Sound.place(placedCells);
      }

      this.host.updateHUD(this.score, this.combo > 0 ? `x${this.combo}` : '0');

      if (this.tray.every((p) => p === null)) {
        this.refillTray();
      } else {
        this.checkGameOver();
      }
      return true;
    }

    hitTrayIndex(x, y) {
      const L = this.getLayout();
      if (y < L.trayY - 12 || y > L.h) return -1;
      const slotW = L.boardSize / 3;
      const relX = x - L.boardX;
      if (relX < -24 || relX > L.boardSize + 24) return -1;
      const idx = Math.max(0, Math.min(2, Math.floor(relX / slotW)));
      return this.tray[idx] ? idx : -1;
    }

    onPointerDown(x, y) {
      this.pointerX = x;
      this.pointerY = y;
      const idx = this.hitTrayIndex(x, y);
      if (idx !== -1) {
        this.draggingIdx = idx;
        this.selectedIdx = idx;
        Sound.click();
        return;
      }

      // If user clicked a board cell while a tray piece is selected
      if (this.selectedIdx !== -1 && this.tray[this.selectedIdx]) {
        const piece = this.tray[this.selectedIdx];
        const { row, col } = this.pointerToGridAnchor(piece, x, y, 0);
        if (this.placePiece(this.selectedIdx, row, col)) {
          this.selectedIdx = -1;
        }
      }
    }

    onPointerMove(x, y) {
      this.pointerX = x;
      this.pointerY = y;
    }

    onPointerUp(x, y) {
      this.pointerX = x;
      this.pointerY = y;
      if (this.draggingIdx !== -1) {
        const idx = this.draggingIdx;
        const piece = this.tray[idx];
        this.draggingIdx = -1;
        if (piece) {
          const { row, col } = this.pointerToGridAnchor(piece, x, y, 36);
          if (this.placePiece(idx, row, col)) {
            this.selectedIdx = -1;
          }
        }
      }
    }

    update(dt) {
      this.fx.update(dt);
      for (let i = this.clearFlashes.length - 1; i >= 0; i--) {
        this.clearFlashes[i].life -= dt;
        if (this.clearFlashes[i].life <= 0) this.clearFlashes.splice(i, 1);
      }
    }

    drawCell(ctx, x, y, size, color, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      const p = 2;
      ctx.fillStyle = color;
      roundRect(ctx, x + p, y + p, size - p * 2, size - p * 2, 5);
      ctx.fill();
      // Top bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + p + 3, y + p + 2, size - p * 2 - 6, 3);
      // Bottom shade
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + p + 2, y + size - p - 3, size - p * 2 - 4, 3);
      ctx.restore();
    }

    draw(ctx, w, h) {
      const pal = getPalette();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      this.fx.applyShake(ctx);
      const L = this.getLayout();

      // Determine ghost placement preview
      const activeIdx = this.draggingIdx !== -1 ? this.draggingIdx : this.selectedIdx;
      const activePiece = activeIdx !== -1 ? this.tray[activeIdx] : null;
      let ghost = null;
      let previewClearRows = new Set();
      let previewClearCols = new Set();

      if (activePiece && this.pointerY < L.trayY + 24) {
        const lift = this.draggingIdx !== -1 ? 36 : 0;
        const { row, col } = this.pointerToGridAnchor(activePiece, this.pointerX, this.pointerY, lift);
        if (this.canPlace(activePiece, row, col)) {
          ghost = { row, col, piece: activePiece };
          // Predict lines that will clear
          for (let r = 0; r < this.size; r++) {
            let full = true;
            for (let c = 0; c < this.size; c++) {
              const occupiedByGhost =
                r >= row &&
                r < row + activePiece.rows &&
                c >= col &&
                c < col + activePiece.cols &&
                activePiece.cells[r - row][c - col];
              if (this.grid[r][c] === null && !occupiedByGhost) {
                full = false;
                break;
              }
            }
            if (full) previewClearRows.add(r);
          }
          for (let c = 0; c < this.size; c++) {
            let full = true;
            for (let r = 0; r < this.size; r++) {
              const occupiedByGhost =
                r >= row &&
                r < row + activePiece.rows &&
                c >= col &&
                c < col + activePiece.cols &&
                activePiece.cells[r - row][c - col];
              if (this.grid[r][c] === null && !occupiedByGhost) {
                full = false;
                break;
              }
            }
            if (full) previewClearCols.add(c);
          }
        }
      }

      // Board frame
      ctx.fillStyle = pal.bgAlt;
      roundRect(ctx, L.boardX - 6, L.boardY - 6, L.boardSize + 12, L.boardSize + 12, 10);
      ctx.fill();
      ctx.strokeStyle = pal.gridLine;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Grid cells
      for (let r = 0; r < this.size; r++) {
        for (let c = 0; c < this.size; c++) {
          const x = L.boardX + c * L.cell;
          const y = L.boardY + r * L.cell;
          ctx.fillStyle = pal.cellEmpty;
          roundRect(ctx, x + 2, y + 2, L.cell - 4, L.cell - 4, 4);
          ctx.fill();

          const val = this.grid[r][c];
          if (val !== null) {
            const willClear = previewClearRows.has(r) || previewClearCols.has(c);
            const colHex = willClear ? pal.amber : pal.slabPalette[val % pal.slabPalette.length];
            this.drawCell(ctx, x, y, L.cell, colHex, 1);
          }
        }
      }

      // Ghost preview on board
      if (ghost) {
        const colHex = pal.slabPalette[ghost.piece.colorIdx % pal.slabPalette.length];
        for (let r = 0; r < ghost.piece.rows; r++) {
          for (let c = 0; c < ghost.piece.cols; c++) {
            if (!ghost.piece.cells[r][c]) continue;
            const x = L.boardX + (ghost.col + c) * L.cell;
            const y = L.boardY + (ghost.row + r) * L.cell;
            this.drawCell(ctx, x, y, L.cell, colHex, 0.42);
          }
        }
      }

      // Clear flash overlay
      for (const fl of this.clearFlashes) {
        const x = L.boardX + fl.c * L.cell;
        const y = L.boardY + fl.r * L.cell;
        ctx.save();
        ctx.globalAlpha = fl.life / fl.maxLife;
        ctx.fillStyle = pal.amber;
        roundRect(ctx, x + 2, y + 2, L.cell - 4, L.cell - 4, 4);
        ctx.fill();
        ctx.restore();
      }

      // Bottom tray slots
      const slotW = L.boardSize / 3;
      const miniCell = Math.min(20, L.cell * 0.56);
      for (let i = 0; i < 3; i++) {
        const sx = L.boardX + i * slotW;
        const isSelected = this.selectedIdx === i && this.draggingIdx === -1;

        ctx.fillStyle = isSelected ? pal.cellEmpty : pal.bgAlt;
        roundRect(ctx, sx + 4, L.trayY, slotW - 8, 92, 8);
        ctx.fill();
        ctx.strokeStyle = isSelected ? pal.vermilion : pal.gridLine;
        ctx.lineWidth = isSelected ? 2 : 1;
        ctx.stroke();

        const piece = this.tray[i];
        if (!piece || this.draggingIdx === i) continue;

        const pw = piece.cols * miniCell;
        const ph = piece.rows * miniCell;
        const ox = sx + (slotW - pw) * 0.5;
        const oy = L.trayY + (92 - ph) * 0.5;
        const color = pal.slabPalette[piece.colorIdx % pal.slabPalette.length];
        for (let r = 0; r < piece.rows; r++) {
          for (let c = 0; c < piece.cols; c++) {
            if (piece.cells[r][c]) {
              this.drawCell(ctx, ox + c * miniCell, oy + r * miniCell, miniCell, color, 1);
            }
          }
        }
      }

      // Dragged floating piece
      if (this.draggingIdx !== -1 && this.tray[this.draggingIdx]) {
        const piece = this.tray[this.draggingIdx];
        const color = pal.slabPalette[piece.colorIdx % pal.slabPalette.length];
        const dc = L.cell * 0.92;
        const ox = this.pointerX - (piece.cols * dc) * 0.5;
        const oy = this.pointerY - 36 - (piece.rows * dc) * 0.5;
        for (let r = 0; r < piece.rows; r++) {
          for (let c = 0; c < piece.cols; c++) {
            if (piece.cells[r][c]) {
              this.drawCell(ctx, ox + c * dc, oy + r * dc, dc, color, 0.94);
            }
          }
        }
      }

      this.fx.draw(ctx);
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------------
     9. CANVAS ROUND-RECT HELPER
     ------------------------------------------------------------------------ */
  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /* ------------------------------------------------------------------------
     10. ARCADE HOST CONTROLLER & LOOP
     ------------------------------------------------------------------------ */
  const ctx = els.canvas.getContext('2d');
  let activeGameId = 'stack';
  let activeGame = null;
  let state = 'ready'; // 'ready' | 'playing' | 'gameover'
  let viewW = 640;
  let viewH = 480;
  let lastTime = 0;

  const hostAPI = {
    get width() {
      return viewW;
    },
    get height() {
      return viewH;
    },
    updateHUD(score, extra) {
      updateHUD(score, extra);
    },
    gameOver(finalScore) {
      state = 'gameover';
      const prevBest = profile.best[activeGameId] || 0;
      const isNewBest = finalScore > prevBest;
      if (isNewBest) {
        profile.best[activeGameId] = finalScore;
      }
      saveProfile();
      renderProfileUI();

      const meta = GAME_META[activeGameId];
      const medal = getMedalFor(activeGameId, finalScore);

      els.overlayEyebrow.textContent = isNewBest ? 'NEW PERSONAL BEST' : `${meta.title.toUpperCase()} — RUN COMPLETE`;
      els.overlayTitle.textContent = isNewBest ? `${finalScore} PTS!` : 'RUN OVER';
      els.overlayDesc.textContent = isNewBest
        ? 'You set a new record on this cartridge. Go again to push it even further.'
        : 'Every run sharpens your rhythm. Tap Play Again or try another cartridge.';
      els.summaryScore.textContent = String(finalScore);
      els.summaryBest.textContent = String(profile.best[activeGameId] || 0);
      els.summaryMedal.textContent = medal.label;
      els.overlaySummary.hidden = false;
      els.btnPlay.textContent = 'PLAY AGAIN';
      els.btnNextGame.hidden = false;
      els.overlayHint.textContent = 'Press SPACE or R for instant restart';
      els.overlay.hidden = false;
    }
  };

  function createGameInstance(id) {
    switch (id) {
      case 'stack':
        return new StackGame(hostAPI);
      case 'orbit':
        return new OrbitGame(hostAPI);
      case 'ricochet':
        return new RicochetGame(hostAPI);
      case 'gridfit':
        return new GridFitGame(hostAPI);
      default:
        return new StackGame(hostAPI);
    }
  }

  function selectGame(id, autoStart = false) {
    if (!GAME_META[id]) return;
    activeGameId = id;
    const meta = GAME_META[id];

    // Update switcher & cartridge active classes
    document.querySelectorAll('[data-game]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-game') === id);
    });

    els.gameTitle.textContent = meta.title;
    els.gameSubtitle.textContent = meta.subtitle;
    els.hudExtraLabel.textContent = meta.extraLabel;
    els.hudBest.textContent = String(profile.best[id] || 0);
    els.controlsLegend.innerHTML = meta.controlsHTML;
    els.btnFastForward.hidden = true;

    activeGame = createGameInstance(id);

    if (autoStart) {
      startGame();
    } else {
      state = 'ready';
      els.overlayEyebrow.textContent = meta.eyebrow;
      els.overlayTitle.textContent = meta.title.toUpperCase();
      els.overlayDesc.textContent = meta.desc;
      els.overlaySummary.hidden = true;
      els.btnPlay.textContent = 'PLAY NOW';
      els.btnNextGame.hidden = true;
      els.overlayHint.textContent = 'Press SPACE or click Play Now to begin';
      els.overlay.hidden = false;
    }
  }

  function startGame() {
    Sound.click();
    activeGame = createGameInstance(activeGameId);
    state = 'playing';
    els.overlay.hidden = true;
  }

  function resizeCanvas() {
    const rect = els.viewport.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(300, Math.floor(rect.width));
    viewH = Math.max(300, Math.floor(rect.height));
    els.canvas.width = Math.floor(viewW * dpr);
    els.canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;

    if (activeGame) {
      if (state === 'playing') {
        activeGame.update(dt);
      } else {
        // Keep subtle ambient particle decay on game over
        if (activeGame.fx) activeGame.fx.update(dt);
      }
      activeGame.draw(ctx, viewW, viewH);
    }
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     11. INPUT BINDINGS
     ------------------------------------------------------------------------ */
  function canvasCoords(e) {
    const rect = els.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  els.canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing' || !activeGame) return;
    els.canvas.setPointerCapture(e.pointerId);
    const { x, y } = canvasCoords(e);
    if (activeGame.onPointerDown) activeGame.onPointerDown(x, y);
    if (activeGame.onAction) activeGame.onAction();
  });

  els.canvas.addEventListener('pointermove', (e) => {
    if (state !== 'playing' || !activeGame) return;
    const { x, y } = canvasCoords(e);
    if (activeGame.onPointerMove) activeGame.onPointerMove(x, y);
  });

  els.canvas.addEventListener('pointerup', (e) => {
    if (state !== 'playing' || !activeGame) return;
    const { x, y } = canvasCoords(e);
    if (activeGame.onPointerUp) activeGame.onPointerUp(x, y);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      startGame();
      return;
    }

    if (e.key === '1') return selectGame('stack', false);
    if (e.key === '2') return selectGame('orbit', false);
    if (e.key === '3') return selectGame('ricochet', false);
    if (e.key === '4') return selectGame('gridfit', false);

    if (state !== 'playing') {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        startGame();
      }
      return;
    }

    if (activeGame && activeGame.onKeyDown && activeGame.onKeyDown(e.key)) {
      e.preventDefault();
    }
  });

  // UI Buttons
  document.querySelectorAll('[data-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      Sound.click();
      selectGame(btn.getAttribute('data-game'), false);
    });
  });

  els.btnPlay.addEventListener('click', () => startGame());
  els.btnRestart.addEventListener('click', () => startGame());
  els.btnNextGame.addEventListener('click', () => {
    Sound.click();
    selectGame(GAME_META[activeGameId].next, false);
  });
  els.btnFastForward.addEventListener('click', () => {
    if (activeGame && activeGame.fastForward) activeGame.fastForward();
  });

  els.soundToggle.addEventListener('click', () => {
    const next = !Sound.isEnabled();
    Sound.setEnabled(next);
    profile.sound = next;
    saveProfile();
    els.soundToggle.setAttribute('aria-pressed', String(next));
    if (next) Sound.click();
  });

  els.themeToggle.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    profile.theme = next;
    saveProfile();
    Sound.click();
  });

  els.btnResetData.addEventListener('click', () => {
    profile = { ...defaultProfile(), theme: profile.theme, sound: profile.sound };
    saveProfile();
    renderProfileUI();
    showToast('RESET', 'Local scores and missions cleared.');
  });

  /* ------------------------------------------------------------------------
     12. BOOTSTRAP
     ------------------------------------------------------------------------ */
  document.documentElement.setAttribute('data-theme', profile.theme || 'light');
  Sound.setEnabled(profile.sound !== false);
  els.soundToggle.setAttribute('aria-pressed', String(Sound.isEnabled()));

  resizeCanvas();
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(els.viewport);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }

  renderProfileUI();
  selectGame('stack', false);
  requestAnimationFrame(loop);
})();
