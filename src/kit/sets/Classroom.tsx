import React from "react";
import { Glow } from "../parts";
import { rnd } from "../helpers";

// Reusable classroom set library (Cerita Bimo variety system, 2026-12-13).
// World space 1920x1080, 9:16 crop shows centre (x ~660-1260 at zoom 1).
// Variants: "day" bright morning, "afternoon" golden, "sepia" flashback.
// Props are separate components so episodes can compose scenes freely.

export const OUT = "#2b2438";

export const ClassroomSet: React.FC<{
  f: number;
  variant?: "day" | "afternoon" | "sepia";
  boardLines?: string[];
  doorOpen?: number; // 0..1
  px?: number; py?: number; // parallax drive from camera (rig medium upgrade)
}> = ({ f, variant = "day", boardLines = ["MATEMATIKA", "3x + 5 = 20", "x = 5"], doorOpen = 0, px = 0, py = 0 }) => {
  const wall = { day: ["#f6e7c8", "#fbf3dd"], afternoon: ["#f8cf9a", "#fde6c0"], sepia: ["#e8c898", "#f4e2c0"] }[variant];
  const board = variant === "sepia" ? "#4a5d4f" : "#2e6e5e";
  return (
    <g>
      <defs>
        <linearGradient id={`classwall-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={wall[0]} /><stop offset="1" stopColor={wall[1]} />
        </linearGradient>
      </defs>
      {/* tiled floor */}
      <rect x={150} y={795} width={1620} height={420} fill="#d9c9a8" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <line key={i} x1={150} y1={845 + i * 62} x2={1770} y2={845 + i * 62} stroke="#000" strokeWidth={4} opacity={0.14} />
      ))}
      {[-1, 0, 1, 2, 3, 4, 5, 6].map((i) => (
        <line key={i} x1={420 + i * 190} y1={795} x2={330 + i * 190} y2={1215} stroke="#000" strokeWidth={4} opacity={0.1} />
      ))}
      <rect x={150} y={772} width={1620} height={24} fill="#fff" opacity={0.4} />
      <g transform={`translate(${px * 0.55} ${py * 0.3})`}>
      <rect x={-60} y={-220} width={2040} height={1015} fill={`url(#classwall-${variant})`} />
      {/* blackboard */}
      <g>
        <rect x={585} y={195} width={620} height={380} rx={16} fill="#8a5a3c" stroke={OUT} strokeWidth={6} />
        <rect x={605} y={215} width={580} height={340} rx={10} fill={board} />
        {boardLines.map((line, i) => (
          <text key={i} x={715} y={290 + i * 78} fontFamily="'Patrick Hand','Noto Sans',sans-serif"
            fontSize={i === 0 ? 56 : 48} fill="#f4f8ee" opacity={0.92}>{line}</text>
        ))}
        <rect x={605} y={540} width={580} height={15} fill="#6e452a" />
        <rect x={640} y={526} width={52} height={15} rx={4} fill="#fff" />
        <rect x={1085} y={520} width={64} height={21} rx={5} fill="#7a4a2e" stroke={OUT} strokeWidth={3} />
      </g>
      {/* clock */}
      <g>
        <circle cx={485} cy={300} r={54} fill="#faf6e8" stroke={OUT} strokeWidth={6} />
        <line x1={485} y1={300} x2={485 + 28} y2={300 - 14} stroke={OUT} strokeWidth={8} strokeLinecap="round" />
        <line x1={485} y1={300} x2={485} y2={300 - 42} stroke="#e03c46" strokeWidth={6} strokeLinecap="round" />
        <circle cx={485} cy={300} r={6} fill={OUT} />
      </g>
      {/* window right, bright daylight */}
      <g>
        <rect x={1290} y={215} width={250} height={360} rx={18} fill="#7a6a52" stroke={OUT} strokeWidth={6} />
        <rect x={1308} y={233} width={214} height={324} rx={12} fill={variant === "day" ? "#bfe6f7" : "#ffd98a"} />
        <circle cx={1462} cy={300} r={34} fill="#ffe28a" />
        <ellipse cx={1370} cy={330} rx={52} ry={20} fill="#fff" opacity={0.85} />
        <ellipse cx={1430} cy={420 + Math.sin(f * 0.05) * 4} rx={64} ry={22} fill="#fff" opacity={0.7} />
        <line x1={1415} y1={233} x2={1415} y2={557} stroke="#7a6a52" strokeWidth={11} />
        <line x1={1308} y1={395} x2={1522} y2={395} stroke="#7a6a52" strokeWidth={11} />
        {variant !== "sepia" && <Glow x={1415} y={395} r={230} opacity={0.5} />}
      </g>
      {/* window light rays + dust (visual richness) */}
      {variant !== "sepia" && (
        <g opacity={0.16 + 0.05 * Math.sin(f * 0.045)}>
          <polygon points="1310,250 1520,250 1240,800 1010,800" fill="#fff3c4" />
          <polygon points="1330,430 1520,430 1330,800 1150,800" fill="#fff3c4" opacity={0.6} />
        </g>
      )}
      {Array.from({ length: 14 }, (_, i) => {
        const dx = 760 + ((i * 173 + f * (0.35 + (i % 4) * 0.12)) % 620);
        const dy = 300 + ((i * 97 + Math.sin(f * 0.03 + i * 2.1) * 26 + 420) % 420);
        return <circle key={i} cx={dx} cy={dy} r={2.6 + (i % 3)} fill="#fff8e0" opacity={0.5} />;
      })}
      {/* hanging lamps + extra posters */}
      {[700, 1220].map((lx) => (
        <g key={lx}>
          <line x1={lx} y1={-160} x2={lx} y2={52} stroke="#6e6e78" strokeWidth={6} />
          <path d={`M ${lx - 52},96 L ${lx + 52},96 L ${lx + 30},50 L ${lx - 30},50 Z`} fill="#209696" stroke={OUT} strokeWidth={5} />
          <circle cx={lx} cy={104} r={15} fill="#ffe9a8" />
          {variant !== "sepia" && <Glow x={lx} y={112} r={95} opacity={0.4} />}
        </g>
      ))}
      <g transform="rotate(2 1272 660)">
        <rect x={1222} y={598} width={100} height={124} rx={8} fill="#fff" stroke={OUT} strokeWidth={4} />
        <text x={1272} y={640} textAnchor="middle" fontFamily="'Noto Sans',sans-serif" fontWeight={900} fontSize={24} fill="#463e5c">PIKET</text>
        {[0, 1, 2].map((i) => <rect key={i} x={1240} y={656 + i * 20} width={64 - i * 12} height={11} rx={5} fill="#c8d4e0" />)}
      </g>
      </g>
      {/* door left (mid parallax layer) */}
      <g transform={`translate(${px * 0.3} ${py * 0.16})`}>
      <g>
        <rect x={300} y={300} width={196} height={495} rx={12} fill="#f0e6d6" stroke={OUT} strokeWidth={6} />
        {doorOpen > 0 && <rect x={314} y={314} width={168} height={481} fill="#8a6a4a" />}
        <g transform={`rotate(${-doorOpen * 14} 314 795)`}>
          <rect x={314} y={314} width={168} height={481} rx={10} fill="#a9744a" stroke={OUT} strokeWidth={6} />
          <rect x={340} y={360} width={116} height={150} rx={10} fill="none" stroke="#000" strokeWidth={5} opacity={0.25} />
          <rect x={340} y={560} width={116} height={150} rx={10} fill="none" stroke="#000" strokeWidth={5} opacity={0.25} />
          <circle cx={452} cy={560} r={14} fill="#f0c454" stroke={OUT} strokeWidth={5} />
        </g>
      </g>
      {/* poster */}
      <g transform="rotate(-3 560 660)">
        <rect x={505} y={600} width={110} height={128} rx={8} fill="#fff" stroke={OUT} strokeWidth={4} />
        <text x={560} y={652} textAnchor="middle" fontFamily="'Noto Sans',sans-serif" fontWeight={900} fontSize={30} fill="#209696">RAJIN</text>
        <text x={560} y={690} textAnchor="middle" fontFamily="'Noto Sans',sans-serif" fontWeight={900} fontSize={30} fill="#e03c46">JUJUR</text>
      </g>
      </g>
      {variant === "sepia" && <rect x={-60} y={-220} width={2040} height={1435} fill="#b47828" opacity={0.13} />}
    </g>
  );
};

export const Desk: React.FC<{ x: number; y?: number; s?: number }> = ({ x, y = 900, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x={-130} y={-70} width={260} height={34} rx={10} fill="#c89858" stroke={OUT} strokeWidth={5} />
    <rect x={-112} y={-36} width={224} height={58} fill="#a9744a" stroke={OUT} strokeWidth={5} />
    {[-95, 95].map((dx) => <rect key={dx} x={dx - 11} y={22} width={22} height={88} fill="#6e6e78" stroke={OUT} strokeWidth={4} />)}
  </g>
);

export const ExamPaper: React.FC<{ x: number; y: number; s?: number; tilt?: number; score?: string; f?: number }> =
  ({ x, y, s = 1, tilt = -6, score = "100", f = 0 }) => (
    <g transform={`translate(${x} ${y + Math.sin(f * 0.1) * 4}) rotate(${tilt}) scale(${s})`}>
      <rect x={-95} y={-130} width={190} height={260} rx={8} fill="#fffdf4" stroke={OUT} strokeWidth={5} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <line key={i} x1={-70} y1={-70 + i * 34} x2={70} y2={-70 + i * 34} stroke="#c8d4e0" strokeWidth={5} />
      ))}
      <text x={0} y={-88} textAnchor="middle" fontFamily="'Noto Sans',sans-serif" fontWeight={700} fontSize={25} fill="#5a6a7a">UJIAN</text>
      {score && (
        <g transform="rotate(-9)">
          <circle cx={38} cy={-62} r={47} fill="none" stroke="#e03c46" strokeWidth={7} />
          <text x={38} y={-42} textAnchor="middle" fontFamily="'Patrick Hand','Noto Sans',sans-serif" fontWeight={900} fontSize={54} fill="#e03c46">{score}</text>
        </g>
      )}
    </g>
  );

export const BookProp: React.FC<{ x: number; y: number; s?: number; tilt?: number; marks?: boolean }> =
  ({ x, y, s = 1, tilt = 5, marks = true }) => (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
      <rect x={-100} y={-135} width={200} height={270} rx={10} fill="#fff8ea" stroke={OUT} strokeWidth={5} />
      <rect x={-100} y={-135} width={26} height={270} fill="#209696" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <line key={i} x1={-52} y1={-92 + i * 32} x2={72} y2={-92 + i * 32} stroke="#c8d4e0" strokeWidth={5} />
      ))}
      {marks && (
        <g stroke="#e03c46" strokeWidth={6} fill="none" strokeLinecap="round">
          <path d="M -40,-104 l 16,16 M -24,-104 l -16,16" />
          <path d="M 18,-40 q 26,14 52,0" />
          <path d="M -38,26 l 14,14 M -24,26 l -14,14" />
          <circle cx={44} cy={82} r={20} />
          <path d="M -40,104 q 40,-16 84,0" />
        </g>
      )}
    </g>
  );

export const CheatSheet: React.FC<{ x: number; y: number; s?: number; tilt?: number; glow?: boolean }> =
  ({ x, y, s = 1, tilt = 12, glow }) => (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
      {glow && <circle r={86} fill="url(#glowWarm)" />}
      <rect x={-52} y={-68} width={104} height={136} rx={6} fill="#fff6d8" stroke={OUT} strokeWidth={4} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={-36} y1={-40 + i * 24} x2={36} y2={-40 + i * 24} stroke="#8a94a4" strokeWidth={4} />
      ))}
    </g>
  );

export const Broom: React.FC<{ x: number; y?: number; tilt?: number; s?: number }> =
  ({ x, y = 845, tilt = 14, s = 1 }) => (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
      <line x1={0} y1={0} x2={0} y2={-330} stroke="#a9744a" strokeWidth={13} strokeLinecap="round" />
      <path d="M -14,-70 L 14,-70 L 52,8 Q 0,26 -52,8 Z" fill="#e0b45c" stroke={OUT} strokeWidth={5} />
      {[-34, -16, 0, 16, 34].map((dx) => (
        <line key={dx} x1={dx * 0.35} y1={-62} x2={dx} y2={6} stroke="#b48a34" strokeWidth={4} />
      ))}
      <rect x={-20} y={-86} width={40} height={20} rx={6} fill="#c83c46" stroke={OUT} strokeWidth={4} />
    </g>
  );

export const Eraser: React.FC<{ x: number; y: number; s?: number; tilt?: number }> =
  ({ x, y, s = 1, tilt = -8 }) => (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
      <rect x={-58} y={-24} width={116} height={48} rx={10} fill="#7a4a2e" stroke={OUT} strokeWidth={5} />
      <rect x={-58} y={8} width={116} height={16} fill="#e8e2d2" />
      {[-30, 0, 30].map((dx) => <circle key={dx} cx={dx} cy={-8} r={5} fill="#fff" opacity={0.8} />)}
    </g>
  );

export const ScholarshipCard: React.FC<{ x: number; y: number; s?: number; tilt?: number; cracked?: boolean; f?: number }> =
  ({ x, y, s = 1, tilt = -5, cracked, f = 0 }) => (
    <g transform={`translate(${x} ${y + Math.sin(f * 0.09) * 5}) rotate(${tilt}) scale(${s})`}>
      <rect x={-130} y={-82} width={260} height={164} rx={18} fill="#209696" stroke={OUT} strokeWidth={6} />
      <rect x={-130} y={-82} width={260} height={46} rx={18} fill="#146e6e" />
      <text x={0} y={-48} textAnchor="middle" fontFamily="'Noto Sans',sans-serif" fontWeight={900} fontSize={31} fill="#fff">BEASISWA</text>
      <circle cx={-78} cy={22} r={34} fill="#ffe0c4" stroke={OUT} strokeWidth={4} />
      <path d="M -112,14 Q -108,-14 -78,-14 Q -48,-14 -44,14 Q -78,-4 -112,14 Z" fill="#282430" />
      {[0, 1, 2].map((i) => <rect key={i} x={-24} y={-2 + i * 30} width={118 - i * 26} height={15} rx={7} fill="#c8ecec" />)}
      {cracked && (
        <path d="M -10,-82 L 22,-30 L -16,8 L 26,44 L 2,82" stroke="#fff" strokeWidth={7} fill="none" strokeLinejoin="round" />
      )}
    </g>
  );

export const StairsSet: React.FC<{ f: number; variant?: "afternoon" | "sepia" }> = ({ f, variant = "afternoon" }) => (
  <g>
    <rect x={150} y={-160} width={1620} height={955} fill={variant === "sepia" ? "#e8c898" : "#f8cf9a"} />
    <rect x={150} y={795} width={1620} height={420} fill="#c9b18c" />
    {[0, 1, 2, 3].map((i) => (
      <g key={i}>
        <rect x={560 + i * 150} y={795 - (i + 1) * 62} width={760 - i * 150} height={62} fill={i % 2 ? "#bfa87e" : "#cdb58e"} stroke={OUT} strokeWidth={4} />
      </g>
    ))}
    <line x1={560} y1={700} x2={1220} y2={470} stroke="#6e6e78" strokeWidth={13} strokeLinecap="round" />
    {[0, 1, 2, 3].map((i) => (
      <line key={i} x1={640 + i * 170} y1={672 - i * 60} x2={640 + i * 170} y2={795 - i * 62} stroke="#6e6e78" strokeWidth={9} />
    ))}
    <circle cx={1370} cy={300} r={58} fill="#ffb84d" />
    <Glow x={1370} y={300} r={240} opacity={0.75} />
    <ellipse cx={760 + Math.sin(f * 0.04) * 10} cy={300} rx={90} ry={28} fill="#fff" opacity={0.75} />
    {variant === "sepia" && <rect x={150} y={-160} width={1620} height={1375} fill="#b47828" opacity={0.13} />}
  </g>
);

export const Sparkles: React.FC<{ f: number; x: number; y: number; n?: number }> = ({ f, x, y, n = 5 }) => (
  <g fill="#ffd94d">
    {Array.from({ length: n }, (_, i) => {
      const px = x + (rnd(`spx${i}`) - 0.5) * 260;
      const py = y + (rnd(`spy${i}`) - 0.5) * 200;
      const s = 0.7 + 0.5 * Math.abs(Math.sin(f * 0.12 + i * 1.7));
      return (
        <path key={i} transform={`translate(${px} ${py}) scale(${s})`}
          d="M0,-20 L5,-5 L20,0 L5,5 L0,20 L-5,5 L-20,0 L-5,-5 Z" />
      );
    })}
  </g>
);
