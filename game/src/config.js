// Frostline Curling — sheet geometry, teams and tuning constants.
// One clear job: every number the rest of the game shares lives here.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The sheet is drawn upright: the hack at the bottom, the house at the top.
// Units are canvas pixels; physics runs in the same space.
export const SHEET = {
  x0: 150,
  x1: 570,
  y0: 20,
  y1: 700,
  cx: 360, // centre line
  hackY: 650, // where a stone is released
  hogY: 470, // a thrown stone must cross this line or it is removed
  teeY: 130, // centre of the house (the button)
  backY: 64, // back line; past it a stone is out of play
  houseOuter: 84, // 12-foot ring, drawn radius
  houseMid: 56, // 8-foot ring
  houseInner: 28, // 4-foot ring
  button: 8,
};

export const STONE_R = 13;
export const STONES_PER_TEAM = 8;
export const ENDS_PER_MATCH = 4;

// Physics tuning (pixels, seconds).
export const PHYSICS = {
  friction: 300, // base deceleration of a sliding stone
  sweepFriction: 0.5, // sweeping cuts friction to this fraction
  curlMax: 26, // strongest sideways acceleration, as the stone slows
  sweepCurl: 0.35, // sweeping straightens the curl to this fraction
  restitution: 0.9, // liveliness of stone-on-stone hits
  boardBounce: 0.45, // a stone glancing off the side boards
  minSpeed: 4, // below this a stone is at rest
  drawSpeed: 560, // weight that stops a stone on the button
  guardSpeed: 470, // weight that stops a stone short of the house
  takeoutSpeed: 900, // weight that clears a stone out of the house
  maxSpeed: 1020,
};

export const TEAMS = {
  red: { key: 'red', name: 'RED EMBERS', short: 'RED', colour: '#d8443c', dark: '#8f1f1a', light: '#ff7a6e' },
  blue: { key: 'blue', name: 'BLUE GLACIERS', short: 'BLUE', colour: '#2f7fd0', dark: '#174a80', light: '#6db3f2' },
};

export const TEAM_ORDER = ['red', 'blue'];

// A tiny seeded random source so scripted scenes are repeatable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}
