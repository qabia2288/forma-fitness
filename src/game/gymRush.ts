// Game time is active time. The screen owns pause/background/rest-timer handling.
export const RUSH_WIDTH = 360;
export const RUSH_HEIGHT = 420;
export const ROUND_SECONDS = 60;
export const MAX_CARGO = 5;
export const PLAYER_RADIUS = 12;
export type Point = { x: number; y: number };
export type RushInput = { target: Point | null; direction: Point };
export type RushEvent = { id: number; kind: "pickup" | "delivery" | "hit" | "level"; text: string; at: Point; until: number };
export type Plate = Point & { id: number };
export type Obstacle = Point & { width: number; height: number };
export const BENCHES: Obstacle[] = [
  { x: 62, y: 124, width: 72, height: 24 },
  { x: 226, y: 236, width: 72, height: 24 },
];
export const DEPOT = { x: 125, y: 352, width: 110, height: 52 };
export interface RushState {
  id: string;
  elapsed: number;
  player: Point;
  facing: number;
  moving: boolean;
  cargo: number;
  score: number;
  delivered: number;
  deliveries: number;
  hits: number;
  chain: number;
  bestChain: number;
  invincibleUntil: number;
  plates: Plate[];
  random: number;
  nextId: number;
  event: RushEvent | null;
  finished: boolean;
}
export const emptyInput = (): RushInput => ({ target: null, direction: { x: 0, y: 0 } });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const cargoMultiplier = (count: number) => [0, 1, 1.25, 1.5, 2, 3][clamp(count, 0, 5)];
export const cargoValue = (count: number, chain = 0) => count ? Math.round(count * 10 * cargoMultiplier(count)) + Math.min(chain, 5) * 5 : 0;
export const playerSpeed = (cargo: number) => 148 - clamp(cargo, 0, MAX_CARGO) * 12;
export const rushLevel = (elapsed: number) => elapsed < 20 ? 1 : elapsed < 40 ? 2 : 3;

export function createRush(seed = Date.now()): RushState {
  const random = (seed >>> 0) || 1;
  return {
    id: `${Date.now()}-${random}`, elapsed: 0,
    player: { x: 180, y: 325 }, facing: 0, moving: false,
    cargo: 0, score: 0, delivered: 0, deliveries: 0, hits: 0, chain: 0, bestChain: 0,
    invincibleUntil: 0, random, nextId: 10, event: null, finished: false,
    plates: [
      { id: 1, x: 180, y: 285 }, { id: 2, x: 116, y: 300 },
      { id: 3, x: 58, y: 226 }, { id: 4, x: 174, y: 188 },
      { id: 5, x: 290, y: 175 }, { id: 6, x: 280, y: 66 },
      { id: 7, x: 84, y: 61 },
    ],
  };
}

export function hazardsAt(elapsed: number) {
  const level = rushLevel(elapsed);
  return [
    { id: 1, x: 180 + Math.sin(elapsed * 0.78) * 137, y: 98, radius: 15 },
    ...(level >= 2 ? [{ id: 2, x: 180 + Math.sin((elapsed - 20) * 1.05 + 1.4) * 139, y: 214, radius: 15 }] : []),
    ...(level >= 3 ? [{ id: 3, x: 180 + Math.sin((elapsed - 40) * 1.28 - 0.7) * 138, y: 306, radius: 15 }] : []),
  ];
}

function intersectsRect(p: Point, rect: Obstacle, margin = PLAYER_RADIUS) {
  const nearest = { x: clamp(p.x, rect.x, rect.x + rect.width), y: clamp(p.y, rect.y, rect.y + rect.height) };
  return distance(p, nearest) < margin;
}

function random(state: RushState) {
  state.random ^= state.random << 13;
  state.random ^= state.random >>> 17;
  state.random ^= state.random << 5;
  return (state.random >>> 0) / 4294967296;
}

function spawnPlate(state: RushState) {
  // Keep pickups reachable, separated, and out of the scoring zone.
  for (let attempt = 0; attempt < 80; attempt++) {
    const p = { x: 28 + random(state) * 304, y: 38 + random(state) * 284 };
    if (BENCHES.some((b) => intersectsRect(p, b, 28))) continue;
    if (state.plates.some((plate) => distance(p, plate) < 38)) continue;
    if (distance(p, state.player) < 46) continue;
    state.plates.push({ ...p, id: state.nextId++ });
    return;
  }
}

function notify(state: RushState, kind: RushEvent["kind"], text: string) {
  state.event = { id: state.nextId++, kind, text, at: { ...state.player }, until: state.elapsed + 1.5 };
}

function step(state: RushState, input: RushInput, dt: number) {
  const previousLevel = rushLevel(state.elapsed);
  state.elapsed = Math.min(ROUND_SECONDS, state.elapsed + dt);
  if (state.elapsed >= ROUND_SECONDS - 1e-8) {
    state.elapsed = ROUND_SECONDS;
    state.finished = true;
    state.moving = false;
    return;
  }
  if (rushLevel(state.elapsed) > previousLevel) notify(state, "level", "В зале всё оживлённее!");
  let dx = input.direction.x, dy = input.direction.y;
  const usingKeys = dx !== 0 || dy !== 0;
  if (!usingKeys && input.target) {
    dx = input.target.x - state.player.x;
    dy = input.target.y - state.player.y;
  }
  const length = Math.hypot(dx, dy);
  state.moving = length > 1;
  // Keyboard directions have length 1; targets use distance to their destination.
  if (length > 0.01 && (usingKeys || length > 1)) {
    const move = Math.min(playerSpeed(state.cargo) * dt, usingKeys ? Infinity : length);
    const nextX = clamp(state.player.x + dx / length * move, 18, RUSH_WIDTH - 18);
    const nextY = clamp(state.player.y + dy / length * move, 24, RUSH_HEIGHT - 18);
    if (!BENCHES.some((b) => intersectsRect({ x: nextX, y: state.player.y }, b))) state.player.x = nextX;
    if (!BENCHES.some((b) => intersectsRect({ x: state.player.x, y: nextY }, b))) state.player.y = nextY;
    state.facing = Math.atan2(dy, dx) * 180 / Math.PI + 90;
    state.moving = true;
  }

  if (state.elapsed >= state.invincibleUntil) {
    const hazard = hazardsAt(state.elapsed).find((h) => distance(h, state.player) < PLAYER_RADIUS + h.radius);
    if (hazard) {
      const lost = Math.ceil(state.cargo / 2);
      state.cargo -= lost;
      state.hits++;
      state.chain = 0;
      state.invincibleUntil = state.elapsed + 1.8;
      notify(state, "hit", lost ? `−${lost} ${lost === 1 ? "блин" : "блина"} · серия сбита` : "Осторожнее! Серия сбита");
    }
  }

  const inDepot = state.player.x >= DEPOT.x && state.player.x <= DEPOT.x + DEPOT.width && state.player.y >= DEPOT.y && state.player.y <= DEPOT.y + DEPOT.height;
  if (inDepot && state.cargo > 0) {
    const points = cargoValue(state.cargo, state.chain);
    state.score += points;
    state.delivered += state.cargo;
    state.deliveries++;
    state.chain++;
    state.bestChain = Math.max(state.chain, state.bestChain);
    state.cargo = 0;
    notify(state, "delivery", `+${points} · доставлено!`);
  }

  if (state.cargo < MAX_CARGO) {
    const index = state.plates.findIndex((p) => distance(p, state.player) < 23);
    if (index !== -1) {
      state.plates.splice(index, 1);
      state.cargo++;
      notify(state, "pickup", state.cargo === MAX_CARGO ? "Полный груз · неси к стойке!" : `Груз ${state.cargo}/${MAX_CARGO}`);
    }
  }
  while (state.plates.length < 7) {
    const count = state.plates.length;
    spawnPlate(state);
    if (state.plates.length === count) break;
  }
}

export function advanceRush(state: RushState, input: RushInput, seconds: number) {
  if (state.finished || !Number.isFinite(seconds) || seconds <= 0) return;
  // Substeps prevent tunnelling through benches or hazards on slow frames.
  let remaining = Math.min(seconds, ROUND_SECONDS - state.elapsed);
  while (remaining > 1e-8 && !state.finished) {
    const dt = Math.min(remaining, 1 / 120);
    step(state, input, dt);
    remaining -= dt;
  }
}
