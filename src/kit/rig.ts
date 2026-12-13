import { clamp01, eio, lerp } from "./helpers";

// Minimal reusable 2D character rig (character-rigging skill schema, native SVG).
// Coordinates are the character-local 640x900 space used by Film.tsx.
// Parts are independently transformable, pivots are explicit SVG coordinates,
// layer order is declared here instead of relying on source order alone.
export type Point = [number, number];
export type ArmPose = { hands: [Point, Point]; elbows: [Point, Point] };

export const CHARACTER_RIG = {
  rigType: "svg_rig",
  coordinateSpace: [640, 900],
  parts: [
    { id: "leg_left", kind: "limb", layer: 10, parent: "body" },
    { id: "leg_right", kind: "limb", layer: 10, parent: "body" },
    { id: "arm_left", kind: "limb", layer: 20, parent: "body" },
    { id: "arm_right", kind: "limb", layer: 20, parent: "body" },
    { id: "body", kind: "torso", layer: 30 },
    { id: "hand_left", kind: "hand", layer: 40, parent: "arm_left" },
    { id: "hand_right", kind: "hand", layer: 40, parent: "arm_right" },
    { id: "head", kind: "head", layer: 50, parent: "body" },
    { id: "mouth", kind: "mouth", layer: 60, parent: "head" },
  ],
  joints: {
    body: { pivot: [320, 884], rotation: [-1.6, 1.6] },
    head: { pivot: [320, 438], rotation: [-5, 5] },
    hip_left: { pivot: [228, 675], rotation: [-2, 2] },
    hip_right: { pivot: [412, 675], rotation: [-2, 2] },
    shoulder_left: { pivot: [170, 470], rotation: [-80, 80] },
    shoulder_right: { pivot: [470, 470], rotation: [-80, 80] },
  },
  // Hand/elbow targets are clamped so gestures cannot break the silhouette.
  pointBounds: { x: [24, 626], y: [226, 682] },
} as const;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const clampPoint = ([x, y]: Point): Point => [
  clamp(x, CHARACTER_RIG.pointBounds.x[0], CHARACTER_RIG.pointBounds.x[1]),
  clamp(y, CHARACTER_RIG.pointBounds.y[0], CHARACTER_RIG.pointBounds.y[1]),
];
export const clampRotation = (deg: number, joint: keyof typeof CHARACTER_RIG.joints) => {
  const [lo, hi] = CHARACTER_RIG.joints[joint].rotation;
  return clamp(deg, lo, hi);
};

const lerpPoint = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Interpolate arm targets from the previous scene pose into the current pose. */
export function interpolateArmPose(
  prev: ArmPose | undefined,
  current: ArmPose,
  localFrame: number,
  durationFrames = 12,
): ArmPose {
  if (!prev || localFrame >= durationFrames) return current;
  const t = eio(clamp01(localFrame / durationFrames));
  return {
    hands: [lerpPoint(prev.hands[0], current.hands[0], t), lerpPoint(prev.hands[1], current.hands[1], t)],
    elbows: [lerpPoint(prev.elbows[0], current.elbows[0], t), lerpPoint(prev.elbows[1], current.elbows[1], t)],
  };
}

export type GestureOffset = {
  hands: [Point, Point];
  elbows: [Point, Point];
  headDeg: number;
  headX: number;
  bodyDeg: number;
  bodyX: number;
  legDeg: number;
};

/**
 * Deterministic idle + gesture oscillation. Pose names are the story pose
 * vocabulary; unknown poses still get a gentle idle sway. Amplitudes are in
 * character-local units (the character is rendered at ~0.37 scale).
 */
export function gestureOffset(pose: string, f: number, seed = 1): GestureOffset {
  const ph = f * 0.16 + seed * 1.7;
  const s = Math.sin(ph);
  const c = Math.cos(ph * 0.83);
  let hands: [Point, Point] = [[-4 * c, 7 * s], [4 * c, -7 * s]];
  let elbows: [Point, Point] = [[-2 * c, 3 * s], [2 * c, -3 * s]];
  let headBias = 0;

  switch (pose) {
    case "point":
      hands = [[-3 * c, 6 * s], [11 * s, -9 * Math.abs(c)]];
      elbows = [[-2 * c, 3 * s], [5 * s, -4 * Math.abs(c)]];
      headBias = 2.6;
      break;
    case "wave":
      hands = [[-3 * c, 6 * s], [24 * Math.sin(f * 0.34 + seed), -8 * Math.abs(Math.cos(f * 0.34 + seed))]];
      elbows = [[-2 * c, 3 * s], [10 * Math.sin(f * 0.34 + seed), -3]];
      headBias = 1.8;
      break;
    case "think":
      hands = [[-3 * c, 6 * s], [8 * c, 8 * s]];
      elbows = [[-2 * c, 3 * s], [4 * c, 4 * s]];
      headBias = -3;
      break;
    case "listen":
      hands = [[-3 * c, 6 * s], [6 * s, -7 * Math.abs(c)]];
      elbows = [[-2 * c, 3 * s], [3 * s, -3 * Math.abs(c)]];
      headBias = -2.2;
      break;
    case "shrug":
      hands = [[-8 * Math.abs(s), 17 * s], [8 * Math.abs(s), -17 * s]];
      elbows = [[-4 * Math.abs(s), 8 * s], [4 * Math.abs(s), -8 * s]];
      headBias = 2.4 * s;
      break;
    case "surprise":
      hands = [[-9 * Math.abs(c), -18 * Math.abs(s)], [9 * Math.abs(c), -18 * Math.abs(c)]];
      elbows = [[-5 * Math.abs(c), -8 * Math.abs(s)], [5 * Math.abs(c), -8 * Math.abs(c)]];
      break;
    case "hold":
      hands = [[8 * s, 7 * c], [-8 * s, 7 * c]];
      elbows = [[4 * s, 3 * c], [-4 * s, 3 * c]];
      headBias = 1.2 * s;
      break;
    case "reach":
    case "umbrella":
    case "place":
      hands = [[-3 * c, 6 * s], [9 * s, 8 * c]];
      elbows = [[-2 * c, 3 * s], [5 * s, 4 * c]];
      headBias = 1.6;
      break;
    case "laugh":
      hands = [[-6 * s, 10 * Math.abs(c)], [6 * s, 10 * Math.abs(s)]];
      elbows = [[-3 * s, 5 * Math.abs(c)], [3 * s, 5 * Math.abs(s)]];
      headBias = 2 * s;
      break;
    default:
      break;
  }

  return {
    hands,
    elbows,
    headDeg: clampRotation(headBias + 1.7 * Math.sin(f * 0.055 + seed * 2.1), "head"),
    headX: 5 * Math.sin(f * 0.045 + seed),
    bodyDeg: clampRotation(1.15 * Math.sin(f * 0.042 + seed * 1.3), "body"),
    bodyX: 4.5 * Math.sin(f * 0.038 + seed),
    legDeg: clampRotation(1.35 * Math.sin(f * 0.07 + seed), "hip_left"),
  };
}

export const addOffset = (p: Point, o: Point): Point => clampPoint([p[0] + o[0], p[1] + o[1]]);

/* ------------------------------------------------------------------ */
/* Rig medium (2026-12-13): two-bone IK, stride-matched walk cycle,   */
/* hand-anchored props. Concepts adapted from animeStudio             */
/* (https://github.com/denerFernandes/animeStudio, MIT License,       */
/* Copyright 2026 Dener Fernandes): two-bone IK/FABRIK limbs,         */
/* walkTo stride matching, grab/prop hand anchors, parallax layers.  */
/* Implementation below is original code for this rig's coordinates.  */
/* ------------------------------------------------------------------ */

export type TwoBone = { joint: Point; end: Point; rootAngle: number; jointAngle: number };

/**
 * Analytic two-bone IK: given root, target and segment lengths, solve the
 * elbow/knee position. bend = +1 bends one way, -1 the other. Target is
 * clamped to reachable range so limbs never stretch or snap straight.
 */
export function solveTwoBone(
  root: Point, target: Point, l1: number, l2: number, bend: 1 | -1,
): TwoBone {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const maxReach = (l1 + l2) * 0.999;
  const minReach = Math.abs(l1 - l2) * 1.05 + 1;
  const dist = clamp(Math.hypot(dx, dy), minReach, maxReach);
  const ux = dx / (Math.hypot(dx, dy) || 1);
  const uy = dy / (Math.hypot(dx, dy) || 1);
  const end: Point = [root[0] + ux * dist, root[1] + uy * dist];
  // Law of cosines: angle at root between root->target and root->joint.
  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const a = Math.acos(cosA);
  const base = Math.atan2(uy, ux);
  const rootAngle = base + bend * a;
  const joint: Point = [root[0] + Math.cos(rootAngle) * l1, root[1] + Math.sin(rootAngle) * l1];
  const jointAngle = Math.atan2(end[1] - joint[1], end[0] - joint[0]);
  return { joint, end, rootAngle, jointAngle };
}

// Limb segment lengths in character-local units (640x900 space).
export const LIMB = {
  armUpper: 118, armFore: 112, // shoulder (170/470,470) -> hand reach ~230
  legThigh: 106, legShin: 106, // hip (228/412,675) -> foot ~884 with shoe
  shoulder: [[170, 470], [470, 470]] as [Point, Point],
  hip: [[228, 678], [412, 678]] as [Point, Point],
  footRest: [[228, 884], [412, 884]] as [Point, Point],
} as const;

export type WalkState = {
  feet: [Point, Point]; knees: [Point, Point];
  bobY: number; leanDeg: number; armSwing: [number, number];
};

/**
 * Stride-matched walk cycle. `distance` is how far the character has
 * travelled in character-local units; phase advances with distance (not
 * time), so planted feet move backwards at ground speed — no foot-slide.
 * stride = full step length (one footfall to the next, same foot = 2*stride).
 */
export function walkCycle(distance: number, stride = 124, lift = 42, dir: 1 | -1 = 1): WalkState {
  const cycle = stride * 2;
  const phase = (distance % cycle) / cycle; // 0..1 per two steps
  const feet = [0, 1].map((i) => {
    const p = (phase + i * 0.5) % 1;
    // x: sinusoid stride; stance half (p in .25..75 going backwards) is
    // near-linear, matching ground speed when phase is distance-driven.
    const x = Math.cos(p * Math.PI * 2) * stride * 0.5;
    const y = -Math.max(0, Math.sin(p * Math.PI * 2)) * lift;
    return [LIMB.footRest[i][0] + x, LIMB.footRest[i][1] + y] as Point;
  }) as [Point, Point];
  const knees = feet.map((foot, i) =>
    solveTwoBone(LIMB.hip[i], foot, LIMB.legThigh, LIMB.legShin, dir === 1 ? -1 : 1).joint,
  ) as [Point, Point];
  const bobY = -Math.abs(Math.sin(phase * Math.PI * 4)) * 10;
  return {
    feet, knees, bobY, leanDeg: 3.2,
    armSwing: [Math.sin(phase * Math.PI * 2) * 46, -Math.sin(phase * Math.PI * 2) * 46],
  };
}

/** Standing legs with a soft knee bend (idle weight shift). */
export function standLegs(f: number, seed = 1): { feet: [Point, Point]; knees: [Point, Point] } {
  const shift = Math.sin(f * 0.03 + seed) * 7;
  const feet = LIMB.footRest.map(([x, y], i) => [x + shift * (i === 0 ? 0.4 : -0.4), y] as Point) as [Point, Point];
  const knees = feet.map((foot, i) =>
    solveTwoBone(LIMB.hip[i], [foot[0], foot[1] - 6], LIMB.legThigh, LIMB.legShin, i === 0 ? 1 : -1).joint,
  ) as [Point, Point];
  return { feet, knees };
}

/**
 * Prop anchor: transform that pins a world-sized prop component to a hand.
 * Props are authored in world units; the character renders at `charScale`,
 * so the prop is scaled by 1/charScale inside character-local space and
 * rotated to follow the forearm angle (grab anchor concept).
 */
export function propAnchor(hand: Point, forearmAngleRad: number, charScale: number, tiltDeg = 0): string {
  const deg = (forearmAngleRad * 180) / Math.PI + tiltDeg;
  return `translate(${hand[0]} ${hand[1]}) rotate(${deg}) scale(${1 / charScale})`;
}

/** Upright prop anchor: prop stays upright in the hand (paper/book mode). */
export function uprightAnchor(hand: Point, charScale: number, tiltDeg = 0): string {
  return `translate(${hand[0]} ${hand[1]}) rotate(${tiltDeg}) scale(${1 / charScale})`;
}
