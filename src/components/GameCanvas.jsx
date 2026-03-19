import { useRef, useEffect, useCallback, useState } from 'react';
import { useGameLoop } from '../hooks/useGameLoop.js';
import { generateProblem, buildEnemyNumbers } from '../utils/mathProblems.js';
import { THEMES } from '../config/themes.js';
import HUD from './HUD.jsx';
import {
  initAudio,
  playShoot,
  playCorrectHit,
  playWrongHit,
  playProblemClear,
  playEnemyReachBottom as playSoundEnemyBottom,
} from '../utils/sounds.js';
import './GameCanvas.css';

// Polyfill CanvasRenderingContext2D.roundRect for older browsers
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    this.beginPath();
    this.moveTo(x + radius, y);
    this.lineTo(x + w - radius, y);
    this.quadraticCurveTo(x + w, y, x + w, y + radius);
    this.lineTo(x + w, y + h - radius);
    this.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    this.lineTo(x + radius, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - radius);
    this.lineTo(x, y + radius);
    this.quadraticCurveTo(x, y, x + radius, y);
    this.closePath();
  };
}

// ─── Constants ────────────────────────────────────────────────────────────────
const CANVAS_W = 800;
const CANVAS_H = 600;
const HUD_H = 100;
const PLAY_H = CANVAS_H - HUD_H;

const TILE_W = 70;
const TILE_H = 60;

// Physics radius used for enemy-enemy collision (circle approximation)
const ENEMY_PHYS_RADIUS = TILE_W / 2 - 2; // ~33px

const BLASTER_W = 60;
const BLASTER_H = 60;
const BLASTER_Y_OFFSET = 20;

// Blaster fixed at horizontal center
const BLASTER_CX = CANVAS_W / 2;
const BLASTER_CY = CANVAS_H - BLASTER_Y_OFFSET - BLASTER_H / 2;

// Bullet spawn Y: top of the turret barrel area
const BULLET_SPAWN_Y = BLASTER_CY - BLASTER_H / 2 - 4;

// Barrel tip geometry (must match drawBlaster constants: bh=r*0.72, barrel end at x=38+cap~6)
const BLASTER_PIVOT_Y = BLASTER_CY - (BLASTER_W / 2) * 0.36; // dome center Y
const BARREL_TIP_DIST = 44; // px from pivot to barrel tip

// Aim angle: standard math radians (0=right, π/2=up, π=left)
const MIN_AIM_DEG = 10;
const MAX_AIM_DEG = 170;
const MIN_AIM = (MIN_AIM_DEG * Math.PI) / 180;
const MAX_AIM = (MAX_AIM_DEG * Math.PI) / 180;
const AIM_KEY_SPEED = 1.5; // rad/s

const BULLET_RADIUS = 7;          // visual radius
const BULLET_HIT_RADIUS = 15;     // collision radius (more forgiving)
const BULLET_SPEED = 650;
const MAX_BULLETS = 3;
const MAX_BOUNCES = 5;

// Trajectory preview
const TRAJ_MAX_LEN = 1200;

const PARTICLE_LIFETIME = 0.8;

// Enemy physics constants
const GRAVITY = 3;           // px/s² downward drift (gentle)
const MAX_VY = 40;           // cap downward speed px/s
const WALL_DAMPING = 0.98;   // velocity damping on wall bounce

// Bottom limit: enemies bounce off this — kept in upper ~60% of play area
const BOTTOM_LIMIT = HUD_H + PLAY_H * 0.60;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Compute initial speed scalar from level's baseSpeed.
 * Higher levels → faster floating enemies.
 */
function levelInitialSpeed(baseSpeed) {
  return 20 + baseSpeed * 0.4;
}

/**
 * Build free-floating enemies with random positions in the upper 40% of the
 * play area and small random initial velocities.
 */
function buildEnemies(levelConfig, answer) {
  const { rows, cols, correctAnswerCount } = levelConfig;
  const total = rows * cols;
  const numbers = buildEnemyNumbers(answer, total, correctAnswerCount, cols);

  // Lay out enemies in a grid-like pattern with jitter so they start spread out
  const spawnAreaTop = HUD_H + 5;
  const spawnAreaBottom = HUD_H + PLAY_H * 0.4;
  const spawnH = spawnAreaBottom - spawnAreaTop;

  // Cell size for initial placement
  const cellW = CANVAS_W / cols;
  const cellH = spawnH / rows;

  const speed = levelInitialSpeed(levelConfig.baseSpeed);
  const enemies = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;

      // Center of cell + jitter (±20px), clamped so tile stays on screen
      const jitterX = (Math.random() - 0.5) * 40;
      const jitterY = (Math.random() - 0.5) * 40;
      const baseX = cellW * c + (cellW - TILE_W) / 2 + jitterX;
      const baseY = spawnAreaTop + cellH * r + (cellH - TILE_H) / 2 + jitterY;

      // Clamp to play area
      const x = Math.max(0, Math.min(CANVAS_W - TILE_W, baseX));
      const y = Math.max(spawnAreaTop, Math.min(spawnAreaBottom - TILE_H, baseY));

      // Random initial velocity
      const angle = (Math.random() - 0.5) * Math.PI; // -90° to +90°
      const vx = Math.cos(angle) * speed * (Math.random() * 0.6 + 0.7) * (Math.random() < 0.5 ? 1 : -1);
      const vy = -10 + Math.random() * 20; // -10 to +10 px/s (gentle start)

      // Pick a random emoji from the level's enemies array
      const emoji = levelConfig.enemies[Math.floor(Math.random() * levelConfig.enemies.length)];

      enemies.push({
        id: idx,
        value: numbers[idx],
        x,
        y,
        vx,
        vy,
        alive: true,
        flashWrong: false,
        flashWrongTimer: 0,
        emoji,
      });
    }
  }
  return enemies;
}

function createParticles(x, y, isCorrect) {
  const particles = [];
  const count = isCorrect ? 12 : 6;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const speed = 80 + Math.random() * 120;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      emoji: isCorrect ? (Math.random() > 0.5 ? '⭐' : '✨') : '💢',
      size: isCorrect ? 20 + Math.random() * 15 : 14 + Math.random() * 8,
    });
  }
  return particles;
}

function clampAim(angle) {
  return Math.max(MIN_AIM, Math.min(MAX_AIM, angle));
}

/**
 * Ray-AABB intersection helper.
 * Returns the parametric distance `t` along (ox+t*dx, oy+t*dy) at which
 * the ray first enters the rectangle [rx, ry, rx+rw, ry+rh], or Infinity
 * if no intersection in the forward direction within [0, tMax].
 */
function rayAABB(ox, oy, dx, dy, rx, ry, rw, rh, tMax) {
  let tEnter = 0;
  let tExit = tMax;

  // X slab
  if (Math.abs(dx) < 1e-9) {
    if (ox < rx || ox > rx + rw) return Infinity;
  } else {
    const t1 = (rx - ox) / dx;
    const t2 = (rx + rw - ox) / dx;
    tEnter = Math.max(tEnter, Math.min(t1, t2));
    tExit  = Math.min(tExit,  Math.max(t1, t2));
  }

  // Y slab
  if (Math.abs(dy) < 1e-9) {
    if (oy < ry || oy > ry + rh) return Infinity;
  } else {
    const t1 = (ry - oy) / dy;
    const t2 = (ry + rh - oy) / dy;
    tEnter = Math.max(tEnter, Math.min(t1, t2));
    tExit  = Math.min(tExit,  Math.max(t1, t2));
  }

  if (tEnter > tExit + 1e-9 || tExit < 0) return Infinity;
  return tEnter > 0 ? tEnter : 0;
}

/**
 * Compute trajectory segments that reflect off walls and stop at the first
 * enemy tile hit (or on budget/bounce exhaustion).
 *
 * Enemies use e.x, e.y directly (absolute positions).
 * Returns { segments, hitEnemy }.
 */
function computeTrajectory(startX, startY, aimAngle, enemies) {
  const segments = [];
  let x = startX;
  let y = startY;
  let vx = Math.cos(aimAngle);
  let vy = -Math.sin(aimAngle); // canvas Y is down

  let remaining = TRAJ_MAX_LEN;
  let bounces = 0;
  let hitEnemy = null;

  while (remaining > 0 && bounces <= MAX_BOUNCES) {
    // Distance to side walls and top
    const tLeft  = (vx < 0) ? (0 - x) / vx : Infinity;
    const tRight = (vx > 0) ? (CANVAS_W - x) / vx : Infinity;
    const tTop   = (vy < 0) ? (HUD_H - y) / vy : Infinity;

    // Nearest wall within budget
    const tWall = Math.min(tLeft, tRight, tTop, remaining);

    // Check every alive enemy: find the closest one along this ray segment
    let tClosestEnemy = tWall; // only consider enemies closer than the wall
    let closestEnemy = null;

    for (const e of enemies) {
      if (!e.alive) continue;
      const t = rayAABB(x, y, vx, vy, e.x, e.y, TILE_W, TILE_H, tClosestEnemy);
      if (t < tClosestEnemy) {
        tClosestEnemy = t;
        closestEnemy = e;
      }
    }

    if (closestEnemy !== null) {
      // Ray hits an enemy before any wall
      const nx = x + vx * tClosestEnemy;
      const ny = y + vy * tClosestEnemy;
      segments.push({ x1: x, y1: y, x2: nx, y2: ny });
      hitEnemy = closestEnemy;
      break;
    }

    // Advance to the wall
    const t = tWall;
    const nx = x + vx * t;
    const ny = y + vy * t;
    segments.push({ x1: x, y1: y, x2: nx, y2: ny });

    const EPS = 0.01;
    const hitTop   = vy < 0 && t >= tTop   - EPS && tTop  <= tLeft && tTop  <= tRight;
    const hitLeft  = vx < 0 && !hitTop && t >= tLeft  - EPS;
    const hitRight = vx > 0 && !hitTop && t >= tRight - EPS;
    const hitSide  = hitLeft || hitRight;

    remaining -= t;

    if (hitTop || remaining <= 0) break;

    if (hitSide) {
      vx = -vx;
      x = nx;
      y = ny;
      if (x < 1) x = 1;
      if (x > CANVAS_W - 1) x = CANVAS_W - 1;
      bounces++;
    } else {
      break;
    }
  }

  return { segments, hitEnemy };
}

/**
 * Resolve elastic collisions between all pairs of alive enemies.
 * Treats each enemy as a circle with radius ENEMY_PHYS_RADIUS.
 */
function resolveEnemyCollisions(enemies) {
  const alive = enemies.filter((e) => e.alive);
  const diameter = ENEMY_PHYS_RADIUS * 2;

  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i];
      const b = alive[j];

      // Centers
      const ax = a.x + TILE_W / 2;
      const ay = a.y + TILE_H / 2;
      const bx = b.x + TILE_W / 2;
      const by = b.y + TILE_H / 2;

      const dx = bx - ax;
      const dy = by - ay;
      const distSq = dx * dx + dy * dy;

      if (distSq >= diameter * diameter || distSq < 1e-9) continue;

      const dist = Math.sqrt(distSq);
      // Collision normal (from a to b)
      const nx = dx / dist;
      const ny = dy / dist;

      // Push apart: move each half the overlap distance along normal
      const overlap = diameter - dist;
      const push = overlap / 2 + 0.5; // slight extra push to avoid sticking
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;

      // Elastic velocity exchange along normal
      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const relVelAlongNormal = relVx * nx + relVy * ny;

      // Already separating — skip impulse
      if (relVelAlongNormal > 0) continue;

      const impulse = relVelAlongNormal;
      a.vx += impulse * nx;
      a.vy += impulse * ny;
      b.vx -= impulse * nx;
      b.vy -= impulse * ny;
    }
  }
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function GameCanvas({
  levelConfig,
  score,
  lives,
  playerName,
  problemsCleared,
  onScoreChange,
  onLivesChange,
  onProblemSolved,
  onEnemyReachBottom,
  running,
}) {
  const canvasRef = useRef(null);
  const theme = THEMES[levelConfig.theme];

  // ── Pause state ──
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => { pausedRef.current = paused; }, [paused]);

  const togglePause = useCallback(() => {
    setPaused((p) => !p);
  }, []);

  // ── Game state in refs ──
  const stateRef = useRef(null);

  // ── HUD React state ──
  const [hudData, setHudData] = useState({ problem: '', score, lives });

  // ── Aim angle ──
  const aimAngleRef = useRef(Math.PI / 2);

  // ── Input ──
  const keysRef = useRef({ left: false, right: false, space: false });
  const prevSpaceRef = useRef(false);

  // ── Overlays ──
  const [flashOverlay, setFlashOverlay] = useState(false);
  const [shakeCanvas, setShakeCanvas] = useState(false);

  // ── Initial score/lives (stable refs so initState dep stays on levelConfig only) ──
  const initialScoreRef = useRef(score);
  const initialLivesRef = useRef(lives);

  // ── Init ──
  const initState = useCallback(() => {
    const problem = generateProblem(levelConfig);
    const enemies = buildEnemies(levelConfig, problem.answer);

    stateRef.current = {
      problem,
      enemies,
      bullets: [],
      particles: [],
      lastScore: initialScoreRef.current,
      lastLives: initialLivesRef.current,
    };

    setHudData({
      problem: problem.display,
      score: initialScoreRef.current,
      lives: initialLivesRef.current,
    });
    aimAngleRef.current = Math.PI / 2;
  }, [levelConfig]);

  useEffect(() => { initState(); }, [initState]);

  // ── Sync score/lives from parent ──
  useEffect(() => {
    if (stateRef.current) {
      stateRef.current.lastScore = score;
      stateRef.current.lastLives = lives;
    }
    setHudData((d) => ({ ...d, score, lives }));
  }, [score, lives]);

  // ── Keyboard events ──
  useEffect(() => {
    const onDown = (e) => {
      if (e.key === 'ArrowLeft')  { keysRef.current.left  = true; e.preventDefault(); }
      if (e.key === 'ArrowRight') { keysRef.current.right = true; e.preventDefault(); }
      if (e.key === ' ')          { keysRef.current.space = true; e.preventDefault(); }
      if (e.key === 'p' || e.key === 'P') { togglePause(); }
    };
    const onUp = (e) => {
      if (e.key === 'ArrowLeft')  keysRef.current.left  = false;
      if (e.key === 'ArrowRight') keysRef.current.right = false;
      if (e.key === ' ')          keysRef.current.space = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [togglePause]);

  // ── Mouse aim ──
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onMouseMove = (e) => {
      if (pausedRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_W / rect.width;
      const scaleY = CANVAS_H / rect.height;
      const mx = (e.clientX - rect.left) * scaleX;
      const my = (e.clientY - rect.top)  * scaleY;
      const dx = mx - BLASTER_CX;
      const dy = BLASTER_CY - my; // flip Y
      aimAngleRef.current = clampAim(Math.atan2(dy, dx));
    };
    const onMouseDown = (e) => {
      if (e.button !== 0) return; // left click only
      initAudio();
      if (pausedRef.current) return;
      const state = stateRef.current;
      if (!state) return;
      if (state.bullets.length < MAX_BULLETS) {
        const angle = aimAngleRef.current;
        state.bullets.push({
          x: BLASTER_CX,
          y: BULLET_SPAWN_Y,
          vx: Math.cos(angle) * BULLET_SPEED,
          vy: -Math.sin(angle) * BULLET_SPEED,
          active: true,
          bounces: 0,
        });
        playShoot();
      }
    };
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    return () => {
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  // ── Respawn enemies (same problem answer, new random positions) ──
  const respawnEnemies = useCallback((state) => {
    state.enemies = buildEnemies(levelConfig, state.problem.answer);
  }, [levelConfig]);

  // ── Game loop ──
  const gameLoop = useCallback((dt) => {
    const canvas = canvasRef.current;
    if (!canvas || !stateRef.current) return;

    const ctx = canvas.getContext('2d');
    const state = stateRef.current;

    if (pausedRef.current) {
      drawFrame(ctx, state, theme, levelConfig, aimAngleRef.current);
      drawPauseOverlay(ctx);
      return;
    }

    // ── Aim via arrow keys ──
    if (keysRef.current.left) {
      aimAngleRef.current = clampAim(aimAngleRef.current + AIM_KEY_SPEED * dt);
    }
    if (keysRef.current.right) {
      aimAngleRef.current = clampAim(aimAngleRef.current - AIM_KEY_SPEED * dt);
    }

    // ── Fire ──
    const spaceCurrent = keysRef.current.space;
    if (spaceCurrent && !prevSpaceRef.current) {
      if (state.bullets.length < MAX_BULLETS) {
        const angle = aimAngleRef.current;
        state.bullets.push({
          x: BLASTER_CX,
          y: BULLET_SPAWN_Y,
          vx: Math.cos(angle) * BULLET_SPEED,
          vy: -Math.sin(angle) * BULLET_SPEED,
          active: true,
          bounces: 0,
        });
        playShoot();
        initAudio(); // ensure context started on spacebar too
      }
    }
    prevSpaceRef.current = spaceCurrent;

    // ── Move bullets ──
    for (const b of state.bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x - BULLET_RADIUS <= 0) {
        b.x = BULLET_RADIUS;
        b.vx = Math.abs(b.vx);
        b.bounces++;
      } else if (b.x + BULLET_RADIUS >= CANVAS_W) {
        b.x = CANVAS_W - BULLET_RADIUS;
        b.vx = -Math.abs(b.vx);
        b.bounces++;
      }

      if (b.y + BULLET_RADIUS < HUD_H)   { b.active = false; continue; }
      if (b.bounces > MAX_BOUNCES)         { b.active = false; continue; }
      if (b.y - BULLET_RADIUS > CANVAS_H) { b.active = false; }
    }
    state.bullets = state.bullets.filter((b) => b.active);

    // ── Move enemies (free-floating physics) ──
    const aliveEnemies = state.enemies.filter((e) => e.alive);

    if (aliveEnemies.length === 0) {
      respawnEnemies(state);
    } else {
      // Update each enemy independently
      for (const e of aliveEnemies) {
        // Gentle downward gravity
        e.vy += GRAVITY * dt;
        // Cap downward speed
        if (e.vy > MAX_VY) e.vy = MAX_VY;

        // Move
        e.x += e.vx * dt;
        e.y += e.vy * dt;

        // Left wall bounce
        if (e.x < 0) {
          e.x = 0;
          e.vx = Math.abs(e.vx) * WALL_DAMPING;
        }
        // Right wall bounce
        if (e.x + TILE_W > CANVAS_W) {
          e.x = CANVAS_W - TILE_W;
          e.vx = -Math.abs(e.vx) * WALL_DAMPING;
        }
        // Top wall bounce (below HUD)
        if (e.y < HUD_H) {
          e.y = HUD_H;
          e.vy = Math.abs(e.vy) * WALL_DAMPING;
        }
        // Bottom wall bounce — no life penalty, just bounce back up
        if (e.y + TILE_H > BOTTOM_LIMIT) {
          e.y = BOTTOM_LIMIT - TILE_H;
          e.vy = -Math.abs(e.vy) * WALL_DAMPING;
        }
      }

      // Enemy-enemy elastic collisions
      resolveEnemyCollisions(state.enemies);
    }

    // ── Wrong-flash timers ──
    for (const e of state.enemies) {
      if (e.flashWrong && e.flashWrongTimer > 0) {
        e.flashWrongTimer -= dt;
        if (e.flashWrongTimer <= 0) {
          e.flashWrong = false;
          e.flashWrongTimer = 0;
        }
      }
    }

    // ── Bullet-enemy collision (use generous BULLET_HIT_RADIUS) ──
    for (const b of state.bullets) {
      if (!b.active) continue;
      for (const e of state.enemies) {
        if (!e.alive) continue;
        // Circle-AABB with the larger hit radius for leniency
        const closestX = Math.max(e.x, Math.min(b.x, e.x + TILE_W));
        const closestY = Math.max(e.y, Math.min(b.y, e.y + TILE_H));
        const distSq = (b.x - closestX) ** 2 + (b.y - closestY) ** 2;

        if (distSq <= BULLET_HIT_RADIUS * BULLET_HIT_RADIUS) {
          b.active = false;
          const cx = e.x + TILE_W / 2;
          const cy = e.y + TILE_H / 2;

          if (e.value === state.problem.answer) {
            e.alive = false;
            state.particles.push(...createParticles(cx, cy, true));

            const newScore = state.lastScore + 10;
            state.lastScore = newScore;
            onScoreChange(newScore);

            // Problem solved when ALL correct-answer tiles are destroyed
            const remainingCorrect = state.enemies.filter(
              (en) => en.alive && en.value === state.problem.answer
            );
            if (remainingCorrect.length === 0) {
              const bonusScore = newScore + 50;
              state.lastScore = bonusScore;
              onScoreChange(bonusScore);
              playProblemClear();
              setFlashOverlay(true);
              setTimeout(() => setFlashOverlay(false), 800);
              setTimeout(() => onProblemSolved(), 900);
            } else {
              playCorrectHit();
            }
          } else {
            // Wrong answer: destroy the tile AND penalise player
            e.alive = false;
            state.particles.push(...createParticles(cx, cy, false));
            playWrongHit();

            const newScore = Math.max(0, state.lastScore - 5);
            state.lastScore = newScore;
            onScoreChange(newScore);

            const newLives = state.lastLives - 1;
            state.lastLives = newLives;
            onLivesChange(newLives);

            setShakeCanvas(true);
            setTimeout(() => setShakeCanvas(false), 400);
          }

          setHudData({ problem: state.problem.display, score: state.lastScore, lives: state.lastLives });
          break;
        }
      }
    }
    state.bullets = state.bullets.filter((b) => b.active);

    // ── Particles ──
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 200 * dt;
      p.life -= dt / PARTICLE_LIFETIME;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    // ── Draw ──
    drawFrame(ctx, state, theme, levelConfig, aimAngleRef.current);
  }, [levelConfig, theme, onScoreChange, onLivesChange, onProblemSolved, onEnemyReachBottom, respawnEnemies]);

  useGameLoop(gameLoop, running);

  // ── Drawing helpers ─────────────────────────────────────────────────────────

  const decorationsRef = useRef(null);
  if (!decorationsRef.current) {
    decorationsRef.current = Array.from({ length: 80 }).map(() => ({
      x: Math.random() * CANVAS_W,
      y: HUD_H + Math.random() * PLAY_H,
      size: Math.random() * 3 + 1,
      phase: Math.random() * Math.PI * 2,
      speed: 0.5 + Math.random() * 1.5,
    }));
  }

  function drawFrame(ctx, state, theme, levelConfig, aimAngle) {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // Background — fill the full canvas (HUD React overlay sits on top)
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    const bgColors = theme.background.match(/#[0-9a-fA-F]{6}/g) || ['#000011', '#000033'];
    grad.addColorStop(0, bgColors[0] || '#000011');
    grad.addColorStop(0.5, bgColors[1] || '#000033');
    grad.addColorStop(1, bgColors[2] || bgColors[1] || '#000033');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    drawDecorations(ctx, theme, Date.now());

    // Compute trajectory from the actual barrel tip (angle-dependent)
    const barrelTipX = BLASTER_CX + BARREL_TIP_DIST * Math.cos(aimAngle);
    const barrelTipY = BLASTER_PIVOT_Y - BARREL_TIP_DIST * Math.sin(aimAngle);
    const { segments, hitEnemy } = computeTrajectory(
      barrelTipX,
      barrelTipY,
      aimAngle,
      state.enemies,
    );

    // Draw trajectory line
    drawTrajectorySegments(ctx, segments, theme);

    // Draw enemies, highlighting the aimed-at one
    for (const e of state.enemies) {
      if (!e.alive) continue;
      const isAimed = e === hitEnemy;
      const isCorrect = e.value === state.problem.answer;
      drawEnemy(ctx, e, e.x, e.y, theme, e.emoji, isAimed, isCorrect);
    }

    // Bullets
    for (const b of state.bullets) drawBullet(ctx, b, theme);

    // Blaster
    drawBlaster(ctx, aimAngle, theme);

    // Particles
    ctx.save();
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.font = `${p.size * p.life + 6}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.emoji, p.x, p.y);
    }
    ctx.restore();
  }

  function drawTrajectorySegments(ctx, segments, theme) {
    if (segments.length === 0) return;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = theme.projectileColor;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    segments.forEach((s, i) => {
      if (i === 0) ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawDecorations(ctx, theme, now) {
    const t = now / 1000;
    const decs = decorationsRef.current;
    if (theme.decorations === 'stars' || theme.starCount > 0) {
      for (let i = 0; i < 60; i++) {
        const d = decs[i];
        const alpha = 0.3 + 0.5 * Math.sin(t * d.speed + d.phase);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme.decorations === 'bubbles') {
      for (let i = 0; i < 15; i++) {
        const d = decs[i];
        const alpha = 0.1 + 0.15 * Math.sin(t * d.speed + d.phase);
        ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size * 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (theme.decorations === 'leaves') {
      for (let i = 0; i < 20; i++) {
        const d = decs[i];
        const alpha = 0.1 + 0.1 * Math.sin(t * d.speed + d.phase);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /**
   * Draw one enemy tile.
   * @param {boolean} isAimed   - Is the trajectory currently pointing at this tile?
   * @param {boolean} isCorrect - Does this tile show the correct answer?
   */
  function drawEnemy(ctx, enemy, x, y, theme, emoji, isAimed, isCorrect) {
    ctx.save();

    if (enemy.flashWrong) {
      const shakeAmt = 4;
      ctx.translate(
        x + TILE_W / 2 + (Math.random() - 0.5) * shakeAmt * 2,
        y + TILE_H / 2 + (Math.random() - 0.5) * shakeAmt,
      );
    } else {
      ctx.translate(x + TILE_W / 2, y + TILE_H / 2);
    }

    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = enemy.flashWrong ? '#ff1744' : theme.enemyBg;
    ctx.beginPath();
    ctx.roundRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, 10);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Normal border
    ctx.strokeStyle = enemy.flashWrong ? '#ff8a80' : theme.enemyBorder;
    ctx.lineWidth = enemy.flashWrong ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, 10);
    ctx.stroke();

    // Aim highlight ring (drawn on top of normal border)
    if (isAimed && !enemy.flashWrong) {
      const ringColor = isCorrect ? '#00e676' : '#ff6d00'; // green = right, orange = wrong
      ctx.shadowColor = ringColor;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-TILE_W / 2 - 2, -TILE_H / 2 - 2, TILE_W + 4, TILE_H + 4, 12);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.font = '22px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 0, -8);

    ctx.fillStyle = enemy.flashWrong ? '#fff' : theme.enemyText;
    ctx.font = 'bold 18px "Fredoka One", "Nunito", sans-serif';
    ctx.fillText(String(enemy.value), 0, 14);

    ctx.restore();
  }

  function drawBullet(ctx, b, theme) {
    ctx.save();
    ctx.shadowColor = theme.projectileColor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = theme.projectileColor;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BULLET_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, BULLET_RADIUS * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBlaster(ctx, aimAngle, theme) {
    const cx = BLASTER_CX;
    const cy = BLASTER_CY;
    const r = BLASTER_W / 2;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer glow
    ctx.shadowColor = theme.accentColor;
    ctx.shadowBlur = 24;

    // Base platform — wider trapezoid feel via wider rounded rect
    const bw = r * 2.2;
    const bh = r * 0.72;
    const grad = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
    grad.addColorStop(0, lighten(theme.blasterBg, 40));
    grad.addColorStop(1, theme.blasterBg);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
    ctx.fill();

    // Base border
    ctx.shadowBlur = 0;
    ctx.strokeStyle = theme.accentColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
    ctx.stroke();

    // Highlight stripe on base
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 6, -bh / 2 + 4, bw - 12, bh * 0.3, 6);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Turret dome (sits on top of base)
    const domeR = 17;
    ctx.shadowColor = theme.accentColor;
    ctx.shadowBlur = 14;
    const domeGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, domeR);
    domeGrad.addColorStop(0, lighten(theme.accentColor, 60));
    domeGrad.addColorStop(1, theme.accentColor);
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, -bh / 2, domeR, Math.PI, 0, false); // half-circle dome above base
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = theme.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -bh / 2, domeR, Math.PI, 0, false);
    ctx.closePath();
    ctx.stroke();

    // Rotating turret barrel
    ctx.save();
    ctx.translate(0, -bh / 2);
    ctx.rotate(-aimAngle);

    // Barrel body
    ctx.shadowColor = theme.projectileColor;
    ctx.shadowBlur = 10;
    const barrelW = 32;
    const barrelH = 11;
    const barrelGrad = ctx.createLinearGradient(0, -barrelH / 2, 0, barrelH / 2);
    barrelGrad.addColorStop(0, lighten(theme.accentColor, 50));
    barrelGrad.addColorStop(1, theme.accentColor);
    ctx.fillStyle = barrelGrad;
    ctx.beginPath();
    ctx.roundRect(6, -barrelH / 2, barrelW, barrelH, 4);
    ctx.fill();

    // Barrel end cap ring
    ctx.shadowBlur = 0;
    ctx.strokeStyle = theme.projectileColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(6 + barrelW, 0, barrelH / 2 + 1, 0, Math.PI * 2);
    ctx.stroke();

    // Barrel highlight stripe
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(8, -barrelH / 2 + 2, barrelW - 6, 3, 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Center pivot circle
    ctx.shadowColor = theme.projectileColor;
    ctx.shadowBlur = 8;
    const pivotGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 9);
    pivotGrad.addColorStop(0, '#ffffff');
    pivotGrad.addColorStop(1, theme.accentColor);
    ctx.fillStyle = pivotGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore(); // end rotate
    ctx.restore(); // end translate
  }

  // Utility: lighten a hex color by amt (0–255)
  function lighten(hex, amt) {
    const c = hex.replace('#', '');
    const num = parseInt(c.length === 3
      ? c.split('').map(x => x + x).join('')
      : c, 16);
    const r = Math.min(255, (num >> 16) + amt);
    const g = Math.min(255, ((num >> 8) & 0xff) + amt);
    const b = Math.min(255, (num & 0xff) + amt);
    return `rgb(${r},${g},${b})`;
  }

  function drawPauseOverlay(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, HUD_H, CANVAS_W, CANVAS_H - HUD_H);
    ctx.font = 'bold 72px "Fredoka One", "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd600';
    ctx.shadowColor = '#ffd600';
    ctx.shadowBlur = 30;
    ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 20);
    ctx.shadowBlur = 0;
    ctx.font = '28px "Nunito", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Press P or click ⏸ to resume', CANVAS_W / 2, CANVAS_H / 2 + 46);
    ctx.restore();
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className={`game-canvas-wrapper ${shakeCanvas ? 'canvas-shake' : ''}`}>
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="game-canvas"
      />
      <HUD
        problem={hudData.problem}
        score={hudData.score}
        lives={hudData.lives}
        level={levelConfig.level}
        themeName={levelConfig.themeName}
        accentColor={theme.accentColor}
        hudBg={theme.hudBg}
        hudText={theme.hudText}
        paused={paused}
        onTogglePause={togglePause}
        problemsCleared={problemsCleared}
        problemsToLevelUp={levelConfig.problemsToLevelUp}
      />
      {flashOverlay && (
        <div className="flash-overlay">
          <span className="flash-text">
            {(['GREAT JOB! ⭐', `NICE ONE, ${playerName}! 🔥`, 'MATH MASTER! 💥', `YOU ROCK, ${playerName}! 🚀`, 'KEEP BLASTING! ⭐'])[Math.floor(Math.random() * 5)]}
          </span>
        </div>
      )}
    </div>
  );
}
