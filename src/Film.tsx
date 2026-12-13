import React, { createContext, useContext } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { CAM, CHUNKS, CUES, HOOK, MOUTH_CUES, STORY, WORD_FRAMES } from "./story";
import { camera, worldTransform } from "./kit/camera";
import { blink, eback, eio, ramp, wobble } from "./kit/helpers";
import { Glow, StoryDefs } from "./kit/parts";
import { addOffset, CHARACTER_RIG, gestureOffset, interpolateArmPose, LIMB, propAnchor, solveTwoBone, uprightAnchor, standLegs, walkCycle, type Point } from "./kit/rig";
import {
  BookProp, Broom, CheatSheet, ClassroomSet, Desk, Eraser, ExamPaper,
  OUT, ScholarshipCard, Sparkles, StairsSet,
} from "./kit/sets/Classroom";

// Episode 03 Cerita Bimo "Kertas Kosong Nilai 100" — sekolah siang, Bimo
// aktor repertori berseragam. World 1920x1080, 9:16 crop shows centre.

const PAL = {
  bimo: { outfit: "#ffffff", outfitD: "#209696", pants: "#5a5f6e", hair: "#282430", skin: "#ffe0c4" },
  guru: { outfit: "#b4713c", outfitD: "#8a5527", pants: "#4c3a2e", hair: "#3a2c28", skin: "#f5cfa8" },
  darto: { outfit: "#4a6e9e", outfitD: "#35557e", pants: "#3e4652", hair: "#c8c4bc", skin: "#eebd94" },
  rian: { outfit: "#ffffff", outfitD: "#c83c46", pants: "#5a5f6e", hair: "#1e1a24", skin: "#e8b088" },
  siswa: { outfit: "#f2ead8", outfitD: "#209696", pants: "#6e5a42", hair: "#282430", skin: "#eebd94" },
} as const;
type Who = keyof typeof PAL;
type Pose = "down" | "point" | "surprise" | "think" | "listen" | "hold" | "shrug" | "laugh" | "reach" | "wave" | "place";
type Expr = "neutral" | "curious" | "scared" | "surprised" | "happy" | "laugh" | "sad" | "thoughtful" | "ashamed" | "determined" | "relieved";

const HANDS: Record<Pose, [[number, number], [number, number]]> = {
  down: [[102, 640], [538, 640]],
  point: [[102, 640], [620, 430]],
  surprise: [[58, 300], [582, 300]],
  think: [[102, 640], [478, 436]],
  listen: [[102, 640], [516, 268]],
  hold: [[170, 590], [470, 590]],
  shrug: [[40, 470], [600, 470]],
  laugh: [[130, 600], [510, 600]],
  reach: [[102, 640], [588, 300]],
  wave: [[102, 640], [590, 270]],
  place: [[150, 600], [560, 560]],
};
const ELBOW: Record<Pose, [[number, number], [number, number]]> = {
  down: [[115, 560], [525, 560]], point: [[115, 560], [560, 440]],
  surprise: [[80, 400], [560, 400]], think: [[115, 560], [530, 580]],
  listen: [[115, 560], [570, 400]], hold: [[110, 570], [530, 570]],
  shrug: [[90, 500], [550, 500]], laugh: [[95, 545], [545, 545]],
  reach: [[115, 560], [582, 420]], wave: [[115, 560], [575, 410]],
  place: [[120, 560], [545, 520]],
};

const RigFrameContext = createContext<{ scene: number; lf: number }>({ scene: 0, lf: 999 });

// Previous Bimo pose per scene (index = scene-1) for pose blending.
const BIMO_PREV: (Pose | undefined)[] = [
  undefined, "hold", "down", "down", "surprise", "think", "point", "hold",
  "shrug", "point", "hold", "down", "surprise", "listen", undefined, undefined,
  "down", "hold",
];

// Rhubarb mouth cues [startFrame, shape] (phonetic recognizer, MIT tool).
const mouthShapeAt = (f: number): string => {
  let shape = "X";
  for (const [start, s] of MOUTH_CUES) {
    if (f >= start) shape = s; else break;
  }
  return shape;
};

const mouthOpenAt = (f: number) => {
  for (const [a, b] of WORD_FRAMES) {
    if (f >= a && f < b) return 0.35 + 0.65 * Math.abs(Math.sin(f * 0.85));
    if (a > f) break;
  }
  return 0;
};

const Char: React.FC<{
  who: Who; pose: Pose; expr: Expr; f: number; mouth?: number; seed?: number;
  prevPose?: Pose; lf?: number;
  walk?: { distance: number; dir?: 1 | -1 } | null;
  mouthShape?: string; look?: [number, number];
  prop?: (hands: [Point, Point], forearmAngles: [number, number]) => React.ReactNode;
}> = ({ who, pose, expr, f, mouth = 0, seed = 1, prevPose, lf, walk, mouthShape, look, prop }) => {
  const p = PAL[who];
  const rigFrame = useContext(RigFrameContext);
  const localFrame = lf ?? rigFrame.lf;
  const fromPose = prevPose ?? (who === "bimo" ? BIMO_PREV[rigFrame.scene] : undefined);
  const blended = interpolateArmPose(
    fromPose ? { hands: HANDS[fromPose], elbows: ELBOW[fromPose] } : undefined,
    { hands: HANDS[pose], elbows: ELBOW[pose] },
    localFrame,
  );
  const gesture = gestureOffset(pose, f, seed);
  const walkState = walk ? walkCycle(walk.distance, 124, 42, walk.dir ?? 1) : null;
  const swing: [number, number] = walkState && pose === "down" ? walkState.armSwing : [0, 0];
  const handTargets = [
    addOffset(blended.hands[0], [gesture.hands[0][0] + swing[0], gesture.hands[0][1]]),
    addOffset(blended.hands[1], [gesture.hands[1][0] + swing[1], gesture.hands[1][1]]),
  ] as const;
  // Two-bone IK arms: elbow solved from hand target (rig medium).
  const arms = handTargets.map((target, i) => {
    const bend = ((target[1] < 470 ? -1 : 1) * (i === 0 ? 1 : -1)) as 1 | -1;
    return solveTwoBone(LIMB.shoulder[i], target, LIMB.armUpper, LIMB.armFore, bend);
  });
  const hands = [arms[0].end, arms[1].end] as [Point, Point];
  const elb = [arms[0].joint, arms[1].joint] as [Point, Point];
  const forearmAngles = [arms[0].jointAngle, arms[1].jointAngle] as [number, number];
  const legs = walkState ?? standLegs(f, seed);
  const open = blink(f, seed);
  const bob = wobble(f, seed * 3) * 3 + (walkState ? walkState.bobY : 0);
  const eyeY = 256;
  const student = who === "bimo" || who === "rian" || who === "siswa";
  const eyes = (sx: number) => {
    const ex = 320 + sx * 82;
    if (open < 0.25 || expr === "laugh")
      return <path d={`M ${ex - 36},${eyeY + 6} Q ${ex},${eyeY - 30} ${ex + 36},${eyeY + 6}`} stroke={OUT} strokeWidth={11} fill="none" strokeLinecap="round" />;
    if (expr === "scared" || expr === "surprised")
      return (<g><ellipse cx={ex} cy={eyeY} rx={34} ry={44} fill="#fff" stroke={OUT} strokeWidth={6} />
        <circle cx={ex} cy={eyeY + 4} r={13} fill={OUT} /><circle cx={ex + 5} cy={eyeY - 6} r={4.5} fill="#fff" /></g>);
    if (expr === "happy")
      return <path d={`M ${ex - 36},${eyeY + 10} Q ${ex},${eyeY - 34} ${ex + 36},${eyeY + 10}`} stroke={OUT} strokeWidth={12} fill="none" strokeLinecap="round" />;
    const lk = look ?? (expr === "ashamed" ? [0, 1] : expr === "determined" ? [0.4, 0] : [0, 0]);
    return (<g transform={`translate(${ex} ${eyeY}) scale(1 ${Math.max(0.15, open)})`}>
      <ellipse cx={lk[0] * 9} cy={lk[1] * 8} rx={17} ry={30} fill={OUT} /><ellipse cx={5 + lk[0] * 9} cy={-11 + lk[1] * 8} rx={6} ry={8} fill="#fff" /></g>);
  };
  const brow = (sx: number) => {
    const ex = 320 + sx * 82, by = eyeY - 80;
    let dy1 = 0, dy2 = 0;
    if (expr === "scared") { dy1 = sx < 0 ? 20 : -16; dy2 = sx < 0 ? -16 : 20; }
    else if (expr === "surprised" || expr === "curious") { dy1 = dy2 = -18; }
    else if (expr === "sad" || expr === "thoughtful" || expr === "ashamed") { dy1 = sx < 0 ? -12 : 18; dy2 = sx < 0 ? 18 : -12; }
    else if (expr === "determined") { dy1 = sx < 0 ? 16 : 16; dy2 = sx < 0 ? 16 : 16; dy1 = sx < 0 ? 2 : 22; dy2 = sx < 0 ? 22 : 2; }
    else if (expr === "relieved") { dy1 = dy2 = -8; }
    return <line x1={ex - 40} y1={by + dy1} x2={ex + 40} y2={by + dy2} stroke={OUT} strokeWidth={13} strokeLinecap="round" />;
  };
  const mouthEl = () => {
    const my = 356;
    if (mouthShape) {
      const ink = "#92424a";
      switch (mouthShape) {
        case "A": return <path d={`M 286,${my + 8} Q 320,${my + 20} 354,${my + 8}`} stroke="#96503f" strokeWidth={10} fill="none" strokeLinecap="round" />;
        case "B": return (<g><rect x={282} y={my - 2} width={76} height={30} rx={13} fill="#fff" stroke={OUT} strokeWidth={6} />
          <line x1={282} y1={my + 13} x2={358} y2={my + 13} stroke={OUT} strokeWidth={4} /></g>);
        case "C": return (<g><ellipse cx={320} cy={my + 18} rx={36} ry={30} fill={ink} stroke={OUT} strokeWidth={6} />
          <rect x={292} y={my - 8} width={56} height={16} rx={6} fill="#fff" /></g>);
        case "D": return (<g><ellipse cx={320} cy={my + 26} rx={44} ry={48} fill={ink} stroke={OUT} strokeWidth={6} />
          <rect x={286} y={my - 16} width={68} height={18} rx={7} fill="#fff" />
          <ellipse cx={320} cy={my + 56} rx={28} ry={14} fill="#e8828c" /></g>);
        case "E": return <ellipse cx={320} cy={my + 16} rx={27} ry={24} fill={ink} stroke={OUT} strokeWidth={6} />;
        case "F": return (<g><circle cx={320} cy={my + 14} r={17} fill={ink} stroke={OUT} strokeWidth={6} />
          <circle cx={320} cy={my + 14} r={7} fill="#5e242c" /></g>);
        case "G": return (<g><rect x={284} y={my} width={72} height={26} rx={11} fill="#fff" stroke={OUT} strokeWidth={6} />
          {[-18, 0, 18].map((dx) => <line key={dx} x1={320 + dx} y1={my + 2} x2={320 + dx} y2={my + 24} stroke={OUT} strokeWidth={3.5} />)}</g>);
        case "H": return (<g><ellipse cx={320} cy={my + 14} rx={34} ry={26} fill={ink} stroke={OUT} strokeWidth={6} />
          <path d={`M 298,${my + 22} Q 320,${my + 62} 342,${my + 22} Z`} fill="#e8828c" stroke={OUT} strokeWidth={5} /></g>);
        default: return <path d={`M 276,${my} Q 320,${my + 40} 364,${my}`} stroke="#96503f" strokeWidth={11} fill="none" strokeLinecap="round" />;
      }
    }
    if (mouth > 0.05) {
      const h = 14 + mouth * 44;
      return (<g><ellipse cx={320} cy={my + h / 2 - 6} rx={38} ry={h / 2} fill="#92424a" stroke={OUT} strokeWidth={6} />
        <ellipse cx={320} cy={my + h - 16} rx={24} ry={11} fill="#e8828c" /></g>);
    }
    if (expr === "laugh" || expr === "happy" || expr === "relieved")
      return (<g><path d={`M 258,${my - 8} A 62,55 0 0 0 382,${my - 8} Z`} fill="#92424a" stroke={OUT} strokeWidth={6} />
        <rect x={270} y={my - 8} width={100} height={20} fill="#fff" /></g>);
    if (expr === "scared" || expr === "surprised")
      return <ellipse cx={320} cy={my + 14} rx={25} ry={30} fill="#92424a" stroke={OUT} strokeWidth={6} />;
    if (expr === "sad" || expr === "thoughtful")
      return <path d={`M 278,${my + 30} Q 320,${my - 4} 362,${my + 30}`} stroke="#96503f" strokeWidth={10} fill="none" strokeLinecap="round" />;
    return <path d={`M 272,${my - 4} Q 320,${my + 46} 368,${my - 4}`} stroke="#96503f" strokeWidth={11} fill="none" strokeLinecap="round" />;
  };
  const bodyPivot = CHARACTER_RIG.joints.body.pivot;
  const headPivot = CHARACTER_RIG.joints.head.pivot;
  return (
    <g transform={`translate(${gesture.bodyX} ${bob}) rotate(${gesture.bodyDeg + (walkState ? walkState.leanDeg * (walk?.dir ?? 1) : 0)} ${bodyPivot[0]} ${bodyPivot[1]})`}>
      {[0, 1].map((i) => (
        <g key={i}>
          <path d={`M ${LIMB.hip[i][0]},${LIMB.hip[i][1]} L ${legs.knees[i][0]},${legs.knees[i][1]}`}
            stroke={p.pants} strokeWidth={98} fill="none" strokeLinecap="round" />
          <path d={`M ${legs.knees[i][0]},${legs.knees[i][1]} L ${legs.feet[i][0]},${legs.feet[i][1] - 26}`}
            stroke={p.pants} strokeWidth={82} fill="none" strokeLinecap="round" />
          <ellipse cx={legs.feet[i][0] + (walk ? (walk.dir ?? 1) * 14 : 0)} cy={legs.feet[i][1] - 30} rx={76} ry={33}
            fill={student ? "#2b2b33" : "#faf6e8"} stroke={OUT} strokeWidth={6} />
          {!student && <path d={`M ${legs.feet[i][0] - 76},${legs.feet[i][1] - 24} A 76,33 0 0 0 ${legs.feet[i][0] + 76},${legs.feet[i][1] - 24} Z`} fill="#c83c46" />}
        </g>
      ))}
      {[0, 1].map((i) => (
        <g key={i}>
          <path d={`M ${LIMB.shoulder[i][0]},${LIMB.shoulder[i][1]} L ${elb[i][0]},${elb[i][1]}`}
            stroke={p.outfit} strokeWidth={66} fill="none" strokeLinecap="round" />
          <path d={`M ${elb[i][0]},${elb[i][1]} L ${hands[i][0]},${hands[i][1]}`}
            stroke={p.outfit} strokeWidth={54} fill="none" strokeLinecap="round" />
          <circle cx={elb[i][0] + (hands[i][0] - elb[i][0]) * 0.8} cy={elb[i][1] + (hands[i][1] - elb[i][1]) * 0.8}
            r={31} fill={p.outfitD} stroke={OUT} strokeWidth={5} />
        </g>
      ))}
      <rect x={152} y={420} width={336} height={292} rx={88} fill={p.outfit} stroke={OUT} strokeWidth={7} />
      {student && (<g>
        <polygon points="252,428 320,520 388,428 352,420 320,462 288,420" fill="#e8eef4" stroke={OUT} strokeWidth={4} />
        <polygon points="320,462 296,500 320,640 344,500" fill={p.outfitD} stroke={OUT} strokeWidth={4} />
        <rect x={392} y={540} width={64} height={56} rx={10} fill="none" stroke="#b8c4d0" strokeWidth={6} />
        <circle cx={424} cy={568} r={13} fill="#f0c454" stroke={OUT} strokeWidth={3} />
      </g>)}
      {who === "guru" && (<g>
        <polygon points="250,428 390,428 320,545" fill="#fae6f0" />
        {[[230, 560], [320, 600], [410, 560], [275, 655], [370, 655]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={17} fill="none" stroke={p.outfitD} strokeWidth={6} />
        ))}
      </g>)}
      {who === "darto" && (<g>
        <polygon points="252,428 320,515 388,428 350,420 320,458 290,420" fill="#d8e4f0" stroke={OUT} strokeWidth={4} />
        <rect x={196} y={545} width={76} height={66} rx={10} fill="none" stroke={p.outfitD} strokeWidth={7} />
        <rect x={368} y={545} width={76} height={66} rx={10} fill="none" stroke={p.outfitD} strokeWidth={7} />
        {[560, 625].map((y) => <circle key={y} cx={320} cy={y} r={12} fill="#faf6e8" stroke={OUT} strokeWidth={4} />)}
      </g>)}
      {prop && prop(hands, forearmAngles)}
      {hands.map(([hx, hy], i) => <circle key={i} cx={hx} cy={hy} r={40} fill={p.skin} stroke={OUT} strokeWidth={6} />)}
      <g transform={`translate(${gesture.headX} 0) rotate(${gesture.headDeg} ${headPivot[0]} ${headPivot[1]})`}>
        {[-1, 1].map((sx) => <circle key={sx} cx={320 + sx * 196} cy={278} r={34} fill={p.skin} stroke={OUT} strokeWidth={6} />)}
        <circle cx={320} cy={238} r={205} fill={p.skin} stroke={OUT} strokeWidth={7} />
        {who === "bimo" && (<g fill={p.hair}>
          <path d="M112,272 L112,165 Q112,28 320,24 Q528,28 528,165 L528,272 L490,272 L490,188 Q428,138 368,170 Q320,118 270,170 Q208,138 150,188 L150,272 Z" />
          <polygon points="168,84 252,70 214,6" /><polygon points="282,58 368,58 330,-16" /><polygon points="392,66 474,84 440,12" />
        </g>)}
        {who === "rian" && (<g fill={p.hair}>
          <path d="M112,258 L112,160 Q112,30 320,26 Q528,30 528,160 L528,258 L492,258 L492,180 Q400,120 300,150 Q200,120 148,182 L148,258 Z" />
        </g>)}
        {who === "siswa" && (<g fill={p.hair}>
          <path d="M112,250 L112,165 Q112,32 320,28 Q528,32 528,165 L528,250 L490,250 L490,185 Q320,110 150,185 L150,250 Z" />
        </g>)}
        {who === "guru" && (<g fill={p.hair}>
          <circle cx={320} cy={52} r={60} stroke={OUT} strokeWidth={6} />
          <path d="M110,372 L110,170 Q110,30 320,26 Q530,30 530,170 L530,372 L488,372 L488,190 Q320,105 152,190 L152,372 Z" />
        </g>)}
        {who === "darto" && (<g>
          <g fill={p.hair}>
            <path d="M112,300 L112,200 Q128,110 205,68 L205,155 Q158,190 152,300 Z" />
            <path d="M528,300 L528,200 Q512,110 435,68 L435,155 Q482,190 488,300 Z" />
            <ellipse cx={320} cy={340} rx={60} ry={20} />
          </g>
          <path d="M150,128 Q170,28 320,24 Q470,28 490,128 Q320,92 150,128 Z" fill="#35557e" stroke={OUT} strokeWidth={6} />
          <path d="M132,132 Q320,92 508,132 Q508,158 470,156 Q320,122 170,156 Q132,158 132,132 Z" fill="#2b4566" stroke={OUT} strokeWidth={5} />
        </g>)}
        {[-1, 1].map((sx) => <ellipse key={sx} cx={320 + sx * 128} cy={322} rx={42} ry={21} fill="#ffa8a8" opacity={0.55} />)}
        {eyes(-1)}{eyes(1)}{brow(-1)}{brow(1)}
        {(who === "guru" || who === "darto") && (<g stroke="#5a466e" strokeWidth={8} fill="none">
          <circle cx={238} cy={eyeY} r={58} /><circle cx={402} cy={eyeY} r={58} />
          <line x1={296} y1={eyeY} x2={344} y2={eyeY} />
        </g>)}
        <path d="M308,306 Q322,322 336,308" stroke="#d69678" strokeWidth={7} fill="none" strokeLinecap="round" />
        {mouthEl()}
      </g>
    </g>
  );
};

const Place: React.FC<{ x: number; y?: number; s?: number; flip?: boolean; children: React.ReactNode }> =
  ({ x, y = 862, s = 0.43, flip, children }) => (
    <g>
      <ellipse cx={x} cy={y + 10} rx={150 * (s / 0.43)} ry={20 * (s / 0.43)} fill="#3a2c18" opacity={0.18} />
      <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s}) translate(-320 -884)`}>{children}</g>
    </g>
  );

const Bubble: React.FC<{ x: number; y: number; text: string; f: number; color?: string }> = ({ x, y, text, f, color = "#e03c46" }) => {
  const s = eback(ramp(f % 90, 0, 12)) * (1 + 0.05 * Math.sin(f * 0.15));
  return (<g transform={`translate(${x} ${y + Math.sin(f * 0.12) * 5}) scale(${s})`}>
    <ellipse rx={42} ry={38} fill="#fff" stroke={OUT} strokeWidth={5} />
    <polygon points="-8,32 14,30 -16,58" fill="#fff" stroke={OUT} strokeWidth={4} />
    <text y={17} textAnchor="middle" fontFamily="'Noto Sans',sans-serif" fontWeight={900} fontSize={52} fill={color}>{text}</text>
  </g>);
};

const Hearts: React.FC<{ f: number; x: number; y: number }> = ({ f, x, y }) => (
  <g fill="#f0788c">
    {[0, 1, 2].map((i) => {
      const t = ((f * 0.008 + i / 3) % 1);
      const hx = x + (i - 1) * 55 + Math.sin(f * 0.1 + i * 2) * 8, hy = y - t * 120;
      const s = 0.7 + 0.5 * Math.sin(t * Math.PI);
      return <path key={i} transform={`translate(${hx} ${hy}) scale(${s})`} opacity={1 - t * 0.7}
        d="M0,10 C-22,-12 -8,-30 0,-16 C8,-30 22,-12 0,10 Z" />;
    })}
  </g>
);

type SceneProps = { f: number; lf: number; mouth: number; mouthShape: string; px: number; py: number };
const SCENES: React.FC<SceneProps>[] = [
  // 1 hook: blank paper, red 100
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} />
    <Place x={845}><Char who="bimo" pose="hold" expr="surprised" f={f} mouth={mouth} mouthShape={mouthShape}
      prop={(h, a) => (<g transform={uprightAnchor(h[1], 0.43, -4)}><ExamPaper x={95} y={-40} s={1.0} f={f} /></g>)} /></Place>
    <Sparkles f={f} x={1045} y={560} />
    <Desk x={760} y={925} s={0.9} /><Desk x={1140} y={925} s={0.9} />
    <Bubble x={790} y={405} text="!" f={f} /></g>),
  // 2 guru calls Bimo front
  ({ f, lf, mouth, mouthShape, px, py }) => { const wx = 688 + 127 * eio(ramp(lf, 0, 36)); return (<g><ClassroomSet f={f} px={px} py={py} />
    <Place x={wx}><Char who="bimo" pose="down" expr="scared" f={f} mouth={mouth} mouthShape={mouthShape}
      walk={lf < 40 ? { distance: (wx - 688) / 0.43 } : null} /></Place>
    <Place x={1105}><Char who="guru" pose="point" expr="thoughtful" f={f} seed={5} /></Place>
    <ExamPaper x={965} y={655} s={0.72} f={f} />
    <Desk x={720} y={930} s={0.85} /><Desk x={1200} y={930} s={0.85} /></g>); },
  // 3 classmates whisper
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} />
    <Place x={740} s={0.38}><Char who="rian" pose="listen" expr="curious" f={f} seed={9} /></Place>
    <Place x={960}><Char who="bimo" pose="down" expr="sad" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <Place x={1180} s={0.38}><Char who="siswa" pose="think" expr="curious" f={f} seed={11} /></Place>
    <Bubble x={820} y={430} text="?" f={f} /><Bubble x={1105} y={430} text="!" f={f} />
    <Desk x={740} y={915} s={0.8} /><Desk x={1180} y={915} s={0.8} /></g>),
  // 4 scholarship at stake
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} boardLines={["MATEMATIKA", "UJIAN", "SENIN"]} />
    <Place x={830}><Char who="bimo" pose="surprise" expr="scared" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <ScholarshipCard x={1075} y={585} s={1.05} cracked f={f} />
    <Desk x={760} y={930} s={0.85} /></g>),
  // 5 cheat sheet in pocket (flaw)
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} variant="afternoon" boardLines={["MATEMATIKA", "3x + 5 = 20", ""]} />
    <Place x={900}><Char who="bimo" pose="think" expr="ashamed" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <CheatSheet x={1048} y={690} s={1.05} glow />
    <Bubble x={830} y={410} text="?" f={f} color="#8a6a1c" />
    <Desk x={760} y={930} s={0.85} /></g>),
  // 6 teaching Rian on stairs, late
  ({ f, mouth, mouthShape }) => (<g><StairsSet f={f} />
    <Place x={830}><Char who="bimo" pose="point" expr="happy" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <Place x={1090} y={783}><Char who="rian" pose="hold" expr="curious" f={f} seed={9} /></Place>
    <BookProp x={960} y={665} s={0.58} tilt={-4} marks={false} />
    <Sparkles f={f} x={960} y={560} n={4} /></g>),
  // 7 red marks every Monday
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} />
    <Place x={820}><Char who="bimo" pose="hold" expr="curious" f={f} mouth={mouth} mouthShape={mouthShape}
      prop={(h, a) => (<g transform={uprightAnchor(h[1], 0.43, -4)}><BookProp x={100} y={-30} s={1.0} /></g>)} /></Place>
    <g transform="translate(790 330) rotate(-4)">
      <rect x={-78} y={-58} width={156} height={116} rx={10} fill="#fff" stroke={OUT} strokeWidth={5} />
      <rect x={-78} y={-58} width={156} height={36} fill="#e03c46" />
      <text y={-30} textAnchor="middle" fontFamily="'Noto Sans',sans-serif" fontWeight={900} fontSize={26} fill="#fff">SENIN</text>
      <text y={38} textAnchor="middle" fontFamily="'Noto Sans',sans-serif" fontWeight={900} fontSize={52} fill="#463e5c">7</text>
    </g>
    <Desk x={760} y={930} s={0.85} /></g>),
  // 8 book never collected
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} />
    <Place x={880}><Char who="bimo" pose="shrug" expr="curious" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <Desk x={1110} y={890} />
    <BookProp x={1110} y={755} s={0.62} tilt={8} />
    <Bubble x={810} y={410} text="?" f={f} /></g>),
  // 9 wrong theory: Rian repaying
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} />
    <Place x={815}><Char who="bimo" pose="point" expr="curious" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <Place x={1105}><Char who="rian" pose="shrug" expr="surprised" f={f} seed={9} /></Place>
    <BookProp x={960} y={700} s={0.6} />
    <Desk x={720} y={930} s={0.85} /><Desk x={1200} y={930} s={0.85} /></g>),
  // 10 costly action: confession front of class
  ({ f, lf, mouth, mouthShape, px, py }) => { const wx = 832 + 48 * eio(ramp(lf, 0, 26)); return (<g><ClassroomSet f={f} px={px} py={py} boardLines={["MATEMATIKA", "UJIAN", ""]} />
    <Place x={wx}><Char who="bimo" pose="hold" expr="determined" f={f} mouth={mouth} mouthShape={mouthShape}
      walk={lf < 30 ? { distance: (wx - 832) / 0.43 } : null}
      prop={(h, a) => (<g transform={uprightAnchor(h[1], 0.43, -4)}><ExamPaper x={92} y={-36} s={0.88} f={f} /></g>)} /></Place>
    <Place x={1190} s={0.37}><Char who="guru" pose="listen" expr="thoughtful" f={f} seed={5} /></Place>
    <path transform={`translate(${wx} ${712 + Math.sin(f * 0.5) * 4}) scale(${1.1 + 0.22 * Math.abs(Math.sin(f * 0.42))})`}
      d="M0,16 C-30,-16 -11,-40 0,-22 C11,-40 30,-16 0,16 Z" fill="#e03c46" stroke={OUT} strokeWidth={4} /></g>); },
  // 11 silence, scholarship floating away
  ({ f, lf, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} />
    <Place x={850}><Char who="bimo" pose="down" expr="sad" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <g opacity={Math.max(0.25, 1 - lf / 110)}>
      <ScholarshipCard x={1085 + lf * 0.7} y={560 - lf * 0.55} s={0.95} tilt={-5 - lf * 0.08} f={f} />
    </g>
    <Place x={705} s={0.35}><Char who="rian" pose="down" expr="sad" f={f} seed={9} /></Place>
    <Place x={1185} s={0.35}><Char who="siswa" pose="down" expr="sad" f={f} seed={11} /></Place></g>),
  // 12 Pak Darto enters with broom + eraser
  ({ f, lf, mouth, mouthShape, px, py }) => { const wx = 742 + 343 * eio(ramp(lf, 4, 52)); return (<g><ClassroomSet f={f} px={px} py={py} doorOpen={Math.min(1, lf / 18)} />
    <Place x={815}><Char who="bimo" pose="surprise" expr="surprised" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <Place x={wx}><Char who="darto" pose="hold" expr="neutral" f={f} seed={7}
      walk={lf < 56 ? { distance: (wx - 742) / 0.43 } : null}
      prop={(h, a) => (<g>
        <g transform={uprightAnchor(h[1], 0.43, 13)}><Broom x={0} y={126} tilt={0} s={0.72} /></g>
        <g transform={uprightAnchor(h[0], 0.43, -8)}><Eraser x={-30} y={-6} s={0.9} /></g>
      </g>)} /></Place>
    <Bubble x={760} y={410} text="!" f={f} /></g>); },
  // 13 "coretan merah itu tulisan saya"
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} />
    <Place x={800}><Char who="bimo" pose="listen" expr="surprised" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <Place x={1075}><Char who="darto" pose="point" expr="happy" f={f} seed={7}
      prop={(h, a) => (<g transform={uprightAnchor(h[0], 0.43, 3)}><BookProp x={-84} y={-24} s={0.78} /></g>)} /></Place>
    <g transform="translate(1015 560) rotate(38)">
      <rect x={-9} y={-70} width={18} height={120} rx={8} fill="#e03c46" stroke={OUT} strokeWidth={4} />
      <polygon points="-9,50 9,50 0,78" fill="#f2d8b0" stroke={OUT} strokeWidth={3} />
    </g>
    <Sparkles f={f} x={945} y={600} n={4} /></g>),
  // 14 flashback: Pak Darto the maths teacher
  ({ f, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} variant="sepia" boardLines={["MATEMATIKA", "a² + b² = c²", "JUJUR ITU PINTAR"]} />
    <Glow x={960} y={520} r={330} opacity={0.65} />
    <Place x={960}><Char who="darto" pose="point" expr="happy" f={f} seed={7}
      prop={(h, a) => (<g transform={uprightAnchor(h[1], 0.43, -8)}><Eraser x={34} y={-4} s={0.9} /></g>)} /></Place>
    <Desk x={740} y={930} s={0.85} /><Desk x={1180} y={930} s={0.85} /></g>),
  // 15 flashback: defended poor student
  ({ f, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} variant="sepia" boardLines={["MATEMATIKA", "UJIAN", ""]} />
    <Place x={800} s={0.36}><Char who="siswa" pose="down" expr="sad" f={f} seed={11} /></Place>
    <Place x={985}><Char who="darto" pose="reach" expr="thoughtful" f={f} seed={7} /></Place>
    <Place x={1190} s={0.37}><Char who="guru" pose="point" expr="thoughtful" f={f} seed={5} /></Place>
    <ExamPaper x={725} y={690} s={0.55} score="" f={f} /></g>),
  // 16 witness on stairs: threw cheat, taught Rian
  ({ f, mouth, mouthShape }) => (<g><StairsSet f={f} />
    <Place x={760}><Char who="bimo" pose="point" expr="happy" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <Place x={985} y={783} s={0.39}><Char who="rian" pose="hold" expr="happy" f={f} seed={9} /></Place>
    <Place x={1195} y={721} s={0.37}><Char who="darto" pose="hold" expr="happy" f={f} seed={7}
      prop={(h, a) => (<g transform={uprightAnchor(h[1], 0.37, 13)}><Broom x={0} y={118} tilt={0} s={0.66} /></g>)} /></Place>
    <CheatSheet x={690} y={880} s={0.75} tilt={28} />
    <BookProp x={875} y={665} s={0.5} marks={false} /></g>),
  // 17 meaning of the 100
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} variant="afternoon" />
    <Glow x={960} y={560} r={340} opacity={0.7} />
    <Place x={800}><Char who="bimo" pose="hold" expr="relieved" f={f} mouth={mouth} mouthShape={mouthShape}
      prop={(h, a) => (<g transform={uprightAnchor(h[1], 0.43, -4)}><ExamPaper x={94} y={-38} s={0.92} f={f} /></g>)} /></Place>
    <Place x={1115}><Char who="darto" pose="hold" expr="happy" f={f} seed={7} /></Place>
    <Hearts f={f} x={960} y={460} /><Sparkles f={f} x={955} y={540} /></g>),
  // 18 ending action: afternoon class with Pak Darto
  ({ f, mouth, mouthShape, px, py }) => (<g><ClassroomSet f={f} px={px} py={py} variant="afternoon" boardLines={["KELAS SORE", "3x + 5 = 20", "x = 5"]} />
    <Glow x={960} y={500} r={380} opacity={0.65} />
    <Place x={1090}><Char who="darto" pose="point" expr="happy" f={f} seed={7} /></Place>
    <Place x={800}><Char who="bimo" pose="wave" expr="happy" f={f} mouth={mouth} mouthShape={mouthShape} /></Place>
    <Place x={945} s={0.36}><Char who="rian" pose="hold" expr="happy" f={f} seed={9} /></Place>
    <Desk x={800} y={925} s={0.85} /><Desk x={945} y={935} s={0.8} />
    <BookProp x={945} y={830} s={0.5} marks={false} />
    <Hearts f={f} x={960} y={440} /><Sparkles f={f} x={960} y={520} n={6} /></g>),
];

const Karaoke: React.FC<{ f: number }> = ({ f }) => {
  const c = CHUNKS.find((c) => f >= c.s && f < c.e);
  if (!c) return null;
  const t = f - c.s;
  const pop = t < 3 ? 0.85 + (t / 3) * 0.21 : t < 5 ? 1.06 - ((t - 3) / 2) * 0.06 : 1;
  return (
    <div style={{
      position: "absolute", left: 0, right: 0, top: STORY.height * 0.715,
      transform: `translateY(-50%) scale(${pop})`, textAlign: "center",
      fontFamily: "'Noto Sans', Arial, sans-serif", fontWeight: 900,
      fontSize: 58 * c.scale, letterSpacing: 1, whiteSpace: "nowrap",
    }}>
      {c.words.map(([ws, , text], i) => (
        <span key={i} style={{
          color: f >= ws ? "#FFD21F" : "#ffffff",
          WebkitTextStroke: "2px #000",
          textShadow: "4px 4px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 0 3px 0 #000",
        }}>{text}{i < c.words.length - 1 ? " " : ""}</span>
      ))}
    </div>
  );
};

const Hook: React.FC<{ f: number }> = ({ f }) => {
  const s = eback(ramp(f, 2, 16));
  return (
    <div style={{
      position: "absolute", left: 40, right: 40, top: 178, textAlign: "center",
      transform: `scale(${s})`, fontFamily: "'Noto Sans', Arial, sans-serif",
      fontWeight: 800, fontSize: 78, lineHeight: 1.14, color: "#ffffff",
      WebkitTextStroke: "3px #000",
      textShadow: "5px 5px 0 #000, -3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000, 0 4px 0 #000",
      whiteSpace: "pre-line",
    }}>{HOOK}</div>
  );
};

export const Film: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = STORY;
  const camBase = camera(f, CAM);
  const cam = {
    cx: camBase.cx + Math.sin(f * 0.05) * 4,
    cy: camBase.cy + Math.cos(f * 0.041) * 3,
    z: camBase.z,
  };
  const px = (cam.cx - 960) + (cam.z - 1.1) * 130;
  const py = (cam.cy - 560) + (cam.z - 1.1) * 46;
  const starts = Array.from({ length: 18 }, (_, i) => CUES[`s${i + 1}` as keyof typeof CUES] as number);
  let cur = 0;
  for (let i = 0; i < 18; i++) if (f >= starts[i]) cur = i;
  const mouth = mouthOpenAt(f);
  const fade = Math.max(1 - ramp(f, 0, 10), ramp(f, STORY.durationFrames - 20, STORY.durationFrames - 1));
  const renderScene = (i: number, opacity: number) => {
    const Scene = SCENES[i];
    return (
      <g key={i} opacity={opacity}>
        <RigFrameContext.Provider value={{ scene: i, lf: f - starts[i] }}>
          <Scene f={f} lf={f - starts[i]} mouth={mouth} mouthShape={mouthShapeAt(f)} px={px} py={py} />
        </RigFrameContext.Provider>
      </g>
    );
  };
  return (
    <AbsoluteFill style={{ backgroundColor: "#f6e7c8" }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <StoryDefs />
        <g transform={worldTransform(cam, width, height)}>
          {cur > 0 && f - starts[cur] < 8 && renderScene(cur - 1, 1)}
          {renderScene(cur, cur === 0 ? 1 : ramp(f, starts[cur], starts[cur] + 8))}
          {/* foreground parallax layer: nearer than characters, moves faster */}
          <g transform={`translate(${-px * 0.42} ${-py * 0.2})`} opacity={0.92}>
            <g transform="translate(612 1018) scale(1.25)">
              <rect x={-150} y={-64} width={300} height={38} rx={12} fill="#8a5f36" stroke={OUT} strokeWidth={5} />
              <rect x={-128} y={-26} width={256} height={66} fill="#6e4a2a" stroke={OUT} strokeWidth={5} />
            </g>
            <g transform="translate(1312 1026) scale(1.3)">
              <rect x={-150} y={-64} width={300} height={38} rx={12} fill="#8a5f36" stroke={OUT} strokeWidth={5} />
              <rect x={-128} y={-26} width={256} height={66} fill="#6e4a2a" stroke={OUT} strokeWidth={5} />
            </g>
            <g transform="translate(596 -128)" fill="#2e7e5e" opacity={0.9}>
              {[0, 1, 2, 3].map((i) => (
                <ellipse key={i} cx={i * 34 - 40} cy={70 + (i % 2) * 36} rx={17} ry={58}
                  transform={`rotate(${-24 + i * 15 + Math.sin(f * 0.04 + i) * 3} ${i * 34 - 40} 10)`} />
              ))}
            </g>
          </g>
        </g>
        <rect width={width} height={height} fill="url(#vignette)" opacity={0.55} />
      </svg>
      <Hook f={f} />
      <Karaoke f={f} />
      {STORY.audio && <Audio src={staticFile(STORY.audio)} />}
      <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade }} />
    </AbsoluteFill>
  );
};
