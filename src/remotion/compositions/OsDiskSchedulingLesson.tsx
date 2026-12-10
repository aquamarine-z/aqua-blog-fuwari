import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const THEME = {
  // Base light academic palette (matching Aqua Blog 408 animations)
  bg: '#FFFFFF',
  cardBg: '#F8FAFC',
  surfaceSubtle: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',

  // Primary player / header accent (Indigo-Violet)
  brand: {
    main: '#6366F1',
    light: '#EEF2FF',
    border: '#C7D2FE',
    dark: '#4338CA',
  },

  // Semantic colors mapped 1-to-1 to the 5 semantic hues in the reference animation
  scan: {
    main: '#6366F1', // 蓝紫色 (matching ve forward pass)
    light: '#EEF2FF',
    border: '#A5B4FC',
    dark: '#4338CA',
  },
  look: {
    main: '#D97706', // 琥珀橙色 (matching vl backward pass)
    light: '#FFFBEB',
    border: '#FCD34D',
    dark: '#B45309',
  },
  cscan: {
    main: '#0284C7', // 天蓝色 (matching e/l single activity)
    light: '#F0F9FF',
    border: '#7DD3FC',
    dark: '#0369A1',
  },
  clook: {
    main: '#059669', // 翠绿色 (matching vl(1)=0 self-check green)
    light: '#ECFDF5',
    border: '#6EE7B7',
    dark: '#047857',
  },
  rose: {
    main: '#E11D48', // 玫红 / 珊瑚红 (matching critical path & 408 traps)
    light: '#FFF1F2',
    border: '#FDA4AF',
    dark: '#BE123C',
  },
  neutral: {
    main: '#64748B',
    light: '#F8FAFC',
    border: '#CBD5E1',
    dark: '#334155',
  },

  fontSans:
    "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  fontMono:
    "'Noto Sans Mono CJK SC', 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, monospace",
} as const;

type SemanticColor = {
  main: string;
  light: string;
  border: string;
  dark: string;
};

const FPS = 30;
const TOTAL_FRAMES = 1500; // 50.0s @ 30fps
const WIDTH = 1280;
const HEIGHT = 720;

const TRACK_MIN = 0;
const TRACK_MAX = 199;
const INITIAL_HEAD = 53;
const REQUESTS = [98, 183, 37, 122, 14, 124, 65, 67] as const;
const SORTED_REQUESTS = [14, 37, 65, 67, 98, 122, 124, 183] as const;

type AlgoKey = 'scan' | 'look' | 'cscan' | 'clook';

interface MoveStep {
  from: number;
  to: number;
  delta: number;
  kind: 'service' | 'boundary' | 'jump';
  servicedCount: number;
  cumDistance: number;
  shortLabel: string;
  detailNote: string;
}

interface AlgoSpec {
  key: AlgoKey;
  name: string;
  zhName: string;
  shortTag: string;
  color: SemanticColor;
  touchesBoundary: string;
  returnService: string;
  totalDistance: number;
  avgDistance: string;
  verdict: string;
  isBest?: boolean;
  formula: string;
  summaryTip: string;
  steps: MoveStep[];
}

const ALGORITHMS: Record<AlgoKey, AlgoSpec> = {
  scan: {
    key: 'scan',
    name: 'SCAN',
    zhName: '扫描算法（电梯算法）',
    shortTag: '触底 + 双向服务',
    color: THEME.scan,
    touchesBoundary: '是 (触 199)',
    returnService: '双向服务',
    totalDistance: 331,
    avgDistance: '41.38',
    verdict: '防饥饿 · 略绕远',
    formula: '总寻道 = (199 - 53) + (199 - 14) = 146 + 185 = 331  |  平均 = 331 / 8 = 41.38',
    summaryTip:
      '磁头沿当前方向（→）服务完最外侧请求 183 后，必须继续走到磁盘端点 199 才折返，返程顺路服务 37、14。',
    steps: [
      { from: 53, to: 65, delta: 12, kind: 'service', servicedCount: 1, cumDistance: 12, shortLabel: '65', detailNote: '向右顺扫，服务最近请求 65（+12）' },
      { from: 65, to: 67, delta: 2, kind: 'service', servicedCount: 2, cumDistance: 14, shortLabel: '67', detailNote: '继续向右，顺路服务 67（+2）' },
      { from: 67, to: 98, delta: 31, kind: 'service', servicedCount: 3, cumDistance: 45, shortLabel: '98', detailNote: '继续向右，服务 98（+31）' },
      { from: 98, to: 122, delta: 24, kind: 'service', servicedCount: 4, cumDistance: 69, shortLabel: '122', detailNote: '继续向右，服务 122（+24）' },
      { from: 122, to: 124, delta: 2, kind: 'service', servicedCount: 5, cumDistance: 71, shortLabel: '124', detailNote: '继续向右，服务 124（+2）' },
      { from: 124, to: 183, delta: 59, kind: 'service', servicedCount: 6, cumDistance: 130, shortLabel: '183', detailNote: '到达右侧最大请求 183（+59）' },
      { from: 183, to: 199, delta: 16, kind: 'boundary', servicedCount: 6, cumDistance: 146, shortLabel: '[199]', detailNote: '关键特征：即使外侧无请求，SCAN 仍必须触达端点 199 再折返！' },
      { from: 199, to: 37, delta: 162, kind: 'service', servicedCount: 7, cumDistance: 308, shortLabel: '37', detailNote: '折返向左，双向服务：先处理 37（+162）' },
      { from: 37, to: 14, delta: 23, kind: 'service', servicedCount: 8, cumDistance: 331, shortLabel: '14', detailNote: '继续向左处理 14（+23），全部 8 个请求完成！' },
    ],
  },
  look: {
    key: 'look',
    name: 'LOOK',
    zhName: 'LOOK 算法（改进电梯）',
    shortTag: '见尾掉头 + 双向',
    color: THEME.look,
    touchesBoundary: '否 (183 折返)',
    returnService: '双向服务',
    totalDistance: 299,
    avgDistance: '37.38',
    verdict: '★ 最短寻道',
    isBest: true,
    formula: '总寻道 = (183 - 53) + (183 - 14) = 130 + 169 = 299  |  比 SCAN 省 32 磁道',
    summaryTip:
      '相比 SCAN，LOOK 在到达最外侧请求 183 后发现前方已无请求，立刻掉头折返，省去往返端点 199 的 2×16=32 磁道！',
    steps: [
      { from: 53, to: 65, delta: 12, kind: 'service', servicedCount: 1, cumDistance: 12, shortLabel: '65', detailNote: '向右顺扫，服务 65（+12）' },
      { from: 65, to: 67, delta: 2, kind: 'service', servicedCount: 2, cumDistance: 14, shortLabel: '67', detailNote: '继续向右，服务 67（+2）' },
      { from: 67, to: 98, delta: 31, kind: 'service', servicedCount: 3, cumDistance: 45, shortLabel: '98', detailNote: '继续向右，服务 98（+31）' },
      { from: 98, to: 122, delta: 24, kind: 'service', servicedCount: 4, cumDistance: 69, shortLabel: '122', detailNote: '继续向右，服务 122（+24）' },
      { from: 122, to: 124, delta: 2, kind: 'service', servicedCount: 5, cumDistance: 71, shortLabel: '124', detailNote: '继续向右，服务 124（+2）' },
      { from: 124, to: 183, delta: 59, kind: 'service', servicedCount: 6, cumDistance: 130, shortLabel: '183', detailNote: '关键改进：183 外侧无更多请求，不去 199，直接在此掉头！' },
      { from: 183, to: 37, delta: 146, kind: 'service', servicedCount: 7, cumDistance: 276, shortLabel: '37', detailNote: '立即反向服务 37（+146），省去 183↔199 往返 32 磁道' },
      { from: 37, to: 14, delta: 23, kind: 'service', servicedCount: 8, cumDistance: 299, shortLabel: '14', detailNote: '服务最后请求 14（+23），总寻道 299 为四者最短！' },
    ],
  },
  cscan: {
    key: 'cscan',
    name: 'C-SCAN',
    zhName: '循环扫描算法',
    shortTag: '触底 + 单向循环',
    color: THEME.cscan,
    touchesBoundary: '是 (199→0)',
    returnService: '单向 (空载回 0)',
    totalDistance: 382,
    avgDistance: '47.75',
    verdict: '响应更均匀',
    formula: '总寻道 = (199 - 53) + (199 - 0) + (37 - 0) = 146 + 199 + 37 = 382',
    summaryTip:
      '规定只在磁道号增加方向（→）提供服务：触达 199 后空载直返 0 号磁道（途中不处理 37、14），再向右依次服务 14、37。',
    steps: [
      { from: 53, to: 65, delta: 12, kind: 'service', servicedCount: 1, cumDistance: 12, shortLabel: '65', detailNote: '单向向右服务 65（+12）' },
      { from: 65, to: 67, delta: 2, kind: 'service', servicedCount: 2, cumDistance: 14, shortLabel: '67', detailNote: '继续向右服务 67（+2）' },
      { from: 67, to: 98, delta: 31, kind: 'service', servicedCount: 3, cumDistance: 45, shortLabel: '98', detailNote: '继续向右服务 98（+31）' },
      { from: 98, to: 122, delta: 24, kind: 'service', servicedCount: 4, cumDistance: 69, shortLabel: '122', detailNote: '继续向右服务 122（+24）' },
      { from: 122, to: 124, delta: 2, kind: 'service', servicedCount: 5, cumDistance: 71, shortLabel: '124', detailNote: '继续向右服务 124（+2）' },
      { from: 124, to: 183, delta: 59, kind: 'service', servicedCount: 6, cumDistance: 130, shortLabel: '183', detailNote: '到达最右请求 183（+59）' },
      { from: 183, to: 199, delta: 16, kind: 'boundary', servicedCount: 6, cumDistance: 146, shortLabel: '[199]', detailNote: 'C-SCAN 仍须触达最外端 199（+16）' },
      { from: 199, to: 0, delta: 199, kind: 'jump', servicedCount: 6, cumDistance: 345, shortLabel: '⇢[0]', detailNote: '核心区别：空载直接返回 0 号磁道（+199），返程绝不服务 37/14！' },
      { from: 0, to: 14, delta: 14, kind: 'service', servicedCount: 7, cumDistance: 359, shortLabel: '14', detailNote: '重新向右单向扫描，先服务 14（+14）' },
      { from: 14, to: 37, delta: 23, kind: 'service', servicedCount: 8, cumDistance: 382, shortLabel: '37', detailNote: '继续向右服务 37（+23），408 默认计入回程总计 382' },
    ],
  },
  clook: {
    key: 'clook',
    name: 'C-LOOK',
    zhName: '循环局部扫描算法',
    shortTag: '不触底 + 单向直跳',
    color: THEME.clook,
    touchesBoundary: '否 (183→14)',
    returnService: '单向 (直跳 14)',
    totalDistance: 322,
    avgDistance: '40.25',
    verdict: '★ 均衡高效',
    formula: '总寻道 = (183 - 53) + (183 - 14) + (37 - 14) = 130 + 169 + 23 = 322',
    summaryTip:
      'C-SCAN 的极致优化：既不走到 199 也不回到 0，从最大请求 183 空载直跳最小请求 14 后向右服务，比 C-SCAN 省 60 磁道！',
    steps: [
      { from: 53, to: 65, delta: 12, kind: 'service', servicedCount: 1, cumDistance: 12, shortLabel: '65', detailNote: '单向向右服务 65（+12）' },
      { from: 65, to: 67, delta: 2, kind: 'service', servicedCount: 2, cumDistance: 14, shortLabel: '67', detailNote: '继续向右服务 67（+2）' },
      { from: 67, to: 98, delta: 31, kind: 'service', servicedCount: 3, cumDistance: 45, shortLabel: '98', detailNote: '继续向右服务 98（+31）' },
      { from: 98, to: 122, delta: 24, kind: 'service', servicedCount: 4, cumDistance: 69, shortLabel: '122', detailNote: '继续向右服务 122（+24）' },
      { from: 122, to: 124, delta: 2, kind: 'service', servicedCount: 5, cumDistance: 71, shortLabel: '124', detailNote: '继续向右服务 124（+2）' },
      { from: 124, to: 183, delta: 59, kind: 'service', servicedCount: 6, cumDistance: 130, shortLabel: '183', detailNote: '到达最大请求 183，外侧无请求，无需触达 199' },
      { from: 183, to: 14, delta: 169, kind: 'jump', servicedCount: 7, cumDistance: 299, shortLabel: '⇢14', detailNote: '核心区别：不回 0，空载直跳最小请求 14 并服务 14（+169）！' },
      { from: 14, to: 37, delta: 23, kind: 'service', servicedCount: 8, cumDistance: 322, shortLabel: '37', detailNote: '向右服务 37（+23），总寻道 322，比 C-SCAN 省 60 磁道！' },
    ],
  },
};

const ALGO_ORDER: AlgoKey[] = ['scan', 'look', 'cscan', 'clook'];

interface ChapterDef {
  id: 'overview' | 'scan' | 'look' | 'cscan' | 'clook';
  indexLabel: string;
  title: string;
  startFrame: number;
  endFrame: number;
}

const CHAPTERS: ChapterDef[] = [
  { id: 'overview', indexLabel: '01 概览与分类', title: '01 问题与四算法概览', startFrame: 0, endFrame: 149 },
  { id: 'scan', indexLabel: '02 SCAN 电梯', title: '02 SCAN 电梯扫描', startFrame: 150, endFrame: 449 },
  { id: 'look', indexLabel: '03 LOOK 局部', title: '03 LOOK 局部扫描', startFrame: 450, endFrame: 749 },
  { id: 'cscan', indexLabel: '04 C-SCAN 循环', title: '04 C-SCAN 循环扫描', startFrame: 750, endFrame: 1049 },
  { id: 'clook', indexLabel: '05 C-LOOK 与对比', title: '05 C-LOOK 与终极对比', startFrame: 1050, endFrame: 1499 },
];

const CLOOK_ANIM_END = 1319; // Frames 1320..1499 are the 408 Final Comparison & Exam Traps

// Helper: map cylinder 0..199 to SVG X coordinate
const mapTrackX = (track: number, leftPad: number, usableWidth: number) =>
  leftPad + ((track - TRACK_MIN) / (TRACK_MAX - TRACK_MIN)) * usableWidth;

// Prevent ruler label collisions for adjacent cylinders (65/67 and 122/124)
const getRulerLabelOffsetX = (track: number): number => {
  if (track === 65) return -10;
  if (track === 67) return 10;
  if (track === 122) return -12;
  if (track === 124) return 12;
  return 0;
};

interface ActiveStepState {
  completedCount: number; // fully completed steps
  activeIndex: number; // currently animating step index, or -1 if finished/idle
  stepProgress: number; // 0..1 progress of active step
  currentHead: number;
  currentCumDist: number;
  servicedTracks: Set<number>;
  servicedCount: number;
  isFinished: boolean;
}

function computeAlgoProgress(
  algo: AlgoSpec,
  localFrame: number,
  introHoldFrames: number,
  framesPerStep: number
): ActiveStepState {
  const steps = algo.steps;
  const servicedTracks = new Set<number>();

  if (localFrame < introHoldFrames) {
    return {
      completedCount: 0,
      activeIndex: -1,
      stepProgress: 0,
      currentHead: INITIAL_HEAD,
      currentCumDist: 0,
      servicedTracks,
      servicedCount: 0,
      isFinished: false,
    };
  }

  const animFrame = localFrame - introHoldFrames;
  const totalAnimFrames = steps.length * framesPerStep;

  if (animFrame >= totalAnimFrames) {
    for (const s of steps) {
      if (s.kind === 'service' || (algo.key === 'clook' && s.kind === 'jump')) {
        servicedTracks.add(s.to);
      }
    }
    return {
      completedCount: steps.length,
      activeIndex: -1,
      stepProgress: 1,
      currentHead: steps[steps.length - 1].to,
      currentCumDist: algo.totalDistance,
      servicedTracks,
      servicedCount: REQUESTS.length,
      isFinished: true,
    };
  }

  const activeIndex = Math.floor(animFrame / framesPerStep);
  const rawP = (animFrame - activeIndex * framesPerStep) / framesPerStep;
  // Smooth ease-in-out cubic for natural head movement
  const stepProgress =
    rawP < 0.5 ? 4 * rawP * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 3) / 2;

  for (let i = 0; i < activeIndex; i++) {
    const s = steps[i];
    if (s.kind === 'service' || (algo.key === 'clook' && s.kind === 'jump')) {
      servicedTracks.add(s.to);
    }
  }

  const activeStep = steps[activeIndex];
  const prevCum = activeIndex > 0 ? steps[activeIndex - 1].cumDistance : 0;
  const currentHead =
    activeStep.from + (activeStep.to - activeStep.from) * stepProgress;
  const currentCumDist = Math.round(prevCum + activeStep.delta * stepProgress);
  const servicedCount =
    activeIndex > 0 ? steps[activeIndex - 1].servicedCount : 0;

  return {
    completedCount: activeIndex,
    activeIndex,
    stepProgress,
    currentHead,
    currentCumDist,
    servicedTracks,
    servicedCount,
    isFinished: false,
  };
}

// Mini trajectory card used in the 2x2 Finale Comparison view
const MiniAlgoTrajectory: React.FC<{
  algo: AlgoSpec;
  highlightBest?: boolean;
}> = ({ algo, highlightBest }) => {
  const svgW = 320;
  const svgH = 148;
  const padL = 18;
  const padW = svgW - 36;
  const topY = 24;
  const stepH = (svgH - 42) / algo.steps.length;

  const points: { x: number; y: number; track: number; kind: string }[] = [
    { x: mapTrackX(INITIAL_HEAD, padL, padW), y: topY, track: INITIAL_HEAD, kind: 'start' },
  ];
  algo.steps.forEach((s, i) => {
    points.push({
      x: mapTrackX(s.to, padL, padW),
      y: topY + (i + 1) * stepH,
      track: s.to,
      kind: s.kind,
    });
  });

  const accent = highlightBest ? THEME.rose : algo.color;

  return (
    <div
      style={{
        background: highlightBest ? '#FFFBFD' : '#FFFFFF',
        border: `1.5px solid ${highlightBest ? THEME.rose.border : algo.color.border}`,
        borderRadius: 10,
        padding: '8px 10px 6px 10px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 2,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              background: algo.color.light,
              color: algo.color.dark,
              border: `1px solid ${algo.color.border}`,
              fontSize: 11,
              fontWeight: 700,
              padding: '1px 7px',
              borderRadius: 999,
            }}
          >
            {algo.name}
          </span>
          <span style={{ fontSize: 11, color: THEME.textSecondary, fontWeight: 600 }}>
            {algo.shortTag}
          </span>
        </div>
        <span
          style={{
            fontFamily: THEME.fontMono,
            fontSize: 12,
            fontWeight: 800,
            color: accent.dark,
          }}
        >
          {algo.totalDistance}
          {highlightBest ? ' ★' : ''}
        </span>
      </div>

      <svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
        {/* Top track ruler */}
        <line x1={padL} y1={14} x2={padL + padW} y2={14} stroke={THEME.borderStrong} strokeWidth={1.5} />
        {[0, 53, 183, 199].map((t) => {
          const x = mapTrackX(t, padL, padW);
          return (
            <g key={t}>
              <line x1={x} y1={11} x2={x} y2={17} stroke={THEME.textMuted} strokeWidth={1} />
              <text
                x={x}
                y={9}
                textAnchor="middle"
                fontSize={8.5}
                fill={t === 0 || t === 199 ? THEME.rose.dark : THEME.textMuted}
                fontFamily={THEME.fontMono}
                fontWeight={t === 0 || t === 199 ? 700 : 500}
              >
                {t}
              </text>
            </g>
          );
        })}

        {/* Boundary guide lines */}
        <line
          x1={mapTrackX(0, padL, padW)}
          y1={18}
          x2={mapTrackX(0, padL, padW)}
          y2={svgH - 8}
          stroke={THEME.border}
          strokeDasharray="3 3"
        />
        <line
          x1={mapTrackX(199, padL, padW)}
          y1={18}
          x2={mapTrackX(199, padL, padW)}
          y2={svgH - 8}
          stroke={THEME.border}
          strokeDasharray="3 3"
        />

        {/* Trajectory segments */}
        {algo.steps.map((s, i) => {
          const p1 = points[i];
          const p2 = points[i + 1];
          const isJump = s.kind === 'jump';
          const isBoundary = s.kind === 'boundary';
          const strokeColor = isJump
            ? THEME.rose.main
            : isBoundary
            ? THEME.rose.main
            : algo.color.main;

          return (
            <line
              key={i}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={strokeColor}
              strokeWidth={isJump ? 2 : 2.2}
              strokeDasharray={isJump ? '5 3' : undefined}
              strokeLinecap="round"
            />
          );
        })}

        {/* Nodes */}
        {points.map((p, i) => {
          const isBoundary = p.kind === 'boundary' || (p.kind === 'jump' && p.track === 0);
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={i === 0 ? 3.5 : isBoundary ? 4 : 3}
              fill={isBoundary ? THEME.rose.light : '#FFFFFF'}
              stroke={isBoundary ? THEME.rose.main : algo.color.main}
              strokeWidth={1.8}
            />
          );
        })}

        {/* Key annotation badge inside mini SVG */}
        {algo.key === 'scan' && (
          <text
            x={mapTrackX(199, padL, padW) - 6}
            y={topY + 7 * stepH - 12}
            textAnchor="end"
            fontSize={9.5}
            fontWeight={800}
            fill={THEME.rose.dark}
            style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3.5 }}
          >
            触底 199
          </text>
        )}
        {algo.key === 'look' && (
          <text
            x={mapTrackX(183, padL, padW) - 6}
            y={topY + 6 * stepH - 12}
            textAnchor="end"
            fontSize={9.5}
            fontWeight={800}
            fill={THEME.look.dark}
            style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3.5 }}
          >
            183 直接掉头
          </text>
        )}
        {algo.key === 'cscan' && (
          <text
            x={svgW / 2}
            y={topY + 7.5 * stepH - 8}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={800}
            fill={THEME.rose.dark}
            style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3.5 }}
          >
            空载直返 199⇢0
          </text>
        )}
        {algo.key === 'clook' && (
          <text
            x={svgW / 2}
            y={topY + 6.5 * stepH - 8}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={800}
            fill={THEME.clook.dark}
            style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3.5 }}
          >
            空载直跳 183⇢14
          </text>
        )}
      </svg>
    </div>
  );
};

// 2x2 Concept Matrix card used in Overview & Finale right-top slot
const Matrix2x2Card: React.FC<{ highlightFinale?: boolean }> = ({
  highlightFinale,
}) => {
  return (
    <div
      style={{
        background: '#FFFFFF',
        border: `1.5px solid ${highlightFinale ? THEME.rose.border : THEME.border}`,
        borderRadius: 12,
        padding: '10px 12px',
        height: 214,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 800, color: THEME.textPrimary }}>
          四大算法 2×2 核心区分矩阵
        </span>
        <span style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
          两维度秒分四算法
        </span>
      </div>

      <table
        style={{
          width: '100%',
          borderCollapse: 'separate',
          borderSpacing: 5,
          flex: 1,
        }}
      >
        <thead>
          <tr>
            <th style={{ width: '24%', fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
              边界 \ 方向
            </th>
            <th
              style={{
                width: '38%',
                fontSize: 11,
                color: THEME.textSecondary,
                fontWeight: 700,
                background: THEME.surfaceSubtle,
                borderRadius: 6,
                padding: '4px 6px',
              }}
            >
              双向服务（去回都扫）
            </th>
            <th
              style={{
                width: '38%',
                fontSize: 11,
                color: THEME.textSecondary,
                fontWeight: 700,
                background: THEME.surfaceSubtle,
                borderRadius: 6,
                padding: '4px 6px',
              }}
            >
              单向循环（返程空载）
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: THEME.rose.dark,
                background: THEME.rose.light,
                borderRadius: 6,
                textAlign: 'center',
                padding: '4px',
              }}
            >
              触达端点
              <div style={{ fontSize: 10, fontWeight: 500 }}>(走到 0/199)</div>
            </td>
            <td
              style={{
                background: THEME.scan.light,
                border: `1.5px solid ${THEME.scan.border}`,
                borderRadius: 8,
                padding: '6px 8px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: THEME.scan.dark }}>
                SCAN
              </div>
              <div style={{ fontSize: 10.5, color: THEME.textSecondary, marginTop: 2 }}>
                电梯算法 · 触 199 折返
              </div>
            </td>
            <td
              style={{
                background: THEME.cscan.light,
                border: `1.5px solid ${THEME.cscan.border}`,
                borderRadius: 8,
                padding: '6px 8px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: THEME.cscan.dark }}>
                C-SCAN
              </div>
              <div style={{ fontSize: 10.5, color: THEME.textSecondary, marginTop: 2 }}>
                循环扫描 · 199 ⇢ 0 空载
              </div>
            </td>
          </tr>
          <tr>
            <td
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: THEME.clook.dark,
                background: THEME.clook.light,
                borderRadius: 6,
                textAlign: 'center',
                padding: '4px',
              }}
            >
              见尾掉头
              <div style={{ fontSize: 10, fontWeight: 500 }}>(不触端点)</div>
            </td>
            <td
              style={{
                background: THEME.look.light,
                border: `1.5px solid ${THEME.look.border}`,
                borderRadius: 8,
                padding: '6px 8px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: THEME.look.dark }}>
                LOOK {highlightFinale ? '★' : ''}
              </div>
              <div style={{ fontSize: 10.5, color: THEME.textSecondary, marginTop: 2 }}>
                改进电梯 · 183 立刻折返
              </div>
            </td>
            <td
              style={{
                background: THEME.clook.light,
                border: `1.5px solid ${THEME.clook.border}`,
                borderRadius: 8,
                padding: '6px 8px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: THEME.clook.dark }}>
                C-LOOK
              </div>
              <div style={{ fontSize: 10.5, color: THEME.textSecondary, marginTop: 2 }}>
                局部循环 · 183 ⇢ 14 直跳
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export interface OsDiskSchedulingLessonProps extends Record<string, unknown> {
  lessonTitle?: string;
}

export const OsDiskSchedulingLesson: React.FC<OsDiskSchedulingLessonProps> = (_props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Determine current chapter & mode
  const isOverview = frame < 150;
  const isFinale = frame > CLOOK_ANIM_END;

  let activeAlgoKey: AlgoKey | null = null;
  let chapterIdx = 0;
  let localFrame = frame;

  if (frame < 150) {
    chapterIdx = 0;
    activeAlgoKey = null;
  } else if (frame < 450) {
    chapterIdx = 1;
    activeAlgoKey = 'scan';
    localFrame = frame - 150;
  } else if (frame < 750) {
    chapterIdx = 2;
    activeAlgoKey = 'look';
    localFrame = frame - 450;
  } else if (frame < 1050) {
    chapterIdx = 3;
    activeAlgoKey = 'cscan';
    localFrame = frame - 750;
  } else if (frame <= CLOOK_ANIM_END) {
    chapterIdx = 4;
    activeAlgoKey = 'clook';
    localFrame = frame - 1050;
  } else {
    chapterIdx = 4;
    activeAlgoKey = null;
    localFrame = frame - (CLOOK_ANIM_END + 1);
  }

  const currentChapter = CHAPTERS[chapterIdx];
  const activeAlgo = activeAlgoKey ? ALGORITHMS[activeAlgoKey] : null;

  // Compute progress for the active algorithm walkthrough
  const algoDuration = activeAlgoKey === 'clook' ? 270 : 300;
  const introHold = 22;
  const outroHold = 36;
  const stepsCount = activeAlgo ? activeAlgo.steps.length : 1;
  const framesPerStep = Math.floor((algoDuration - introHold - outroHold) / stepsCount);

  const progressState: ActiveStepState | null = activeAlgo
    ? computeAlgoProgress(activeAlgo, localFrame, introHold, framesPerStep)
    : null;

  // Which algorithms have already finished (to populate the comparison table progressively)
  const completedAlgos = new Set<AlgoKey>();
  if (frame >= 410) completedAlgos.add('scan');
  if (frame >= 710) completedAlgos.add('look');
  if (frame >= 1010) completedAlgos.add('cscan');
  if (frame >= 1280) completedAlgos.add('clook');

  // Dynamic Explanation Card Content
  let stageBadge = '408 磁盘调度核心框架';
  let stageColor: SemanticColor = THEME.brand;
  let headline = '四大扫描类算法：只看“是否触底”与“是否单向”两个维度';
  let statusText = '● 先看分类 · 建立直觉';
  let explanationText =
    '初始磁头位于 53 号磁道，当前移动方向向右（磁道号增加 →），待服务请求队列：[98, 183, 37, 122, 14, 124, 65, 67]。';
  let formulaText =
    '核心指标：总移动磁道数 = Σ|当前磁道 - 下一磁道|   |   平均寻道长度 = 总移动磁道数 / 8';

  if (activeAlgo && progressState) {
    stageColor = activeAlgo.color;
    stageBadge = `${activeAlgo.name} · ${activeAlgo.shortTag}`;
    if (progressState.activeIndex === -1 && !progressState.isFinished) {
      headline = `准备演练 ${activeAlgo.name}（${activeAlgo.zhName}）`;
      statusText = '● 磁头就位 53';
      explanationText = activeAlgo.summaryTip;
      formulaText = `初始磁头 = 53  |  方向 = 向右(→)  |  待服务请求 = 8 个`;
    } else if (progressState.isFinished) {
      headline = `${activeAlgo.name} 演练完成：总移动 ${activeAlgo.totalDistance} 磁道`;
      statusText = activeAlgo.isBest ? '★ 四者寻道最短!' : '● 计算完成 · 已入表';
      explanationText = activeAlgo.summaryTip;
      formulaText = activeAlgo.formula;
    } else {
      const step = activeAlgo.steps[progressState.activeIndex];
      const isSpecial = step.kind === 'boundary' || step.kind === 'jump';
      if (isSpecial) {
        stageColor = THEME.rose;
      }
      headline = `第 ${progressState.activeIndex + 1} 步：${step.from} → ${step.to}（移动 ${step.delta} 磁道）`;
      statusText =
        step.kind === 'boundary'
          ? '● 触达端点 199!'
          : step.kind === 'jump'
          ? '● 空载回跳 (不服务)'
          : `● 磁头移动中 (${progressState.servicedCount + 1}/8)`;
      explanationText = step.detailNote;
      formulaText = `当前累计移动磁道数 = ${progressState.currentCumDist}   |   已服务请求 = ${progressState.servicedCount}/8   |   本步 |${step.to} - ${step.from}| = ${step.delta}`;
    }
  } else if (isFinale) {
    stageColor = THEME.rose;
    stageBadge = '终极对比 + 408 考场避坑';
    headline = 'LOOK 寻道最短（299），C-LOOK 兼顾公平与效率（322）';
    statusText = '★ 408 真题高频考点';
    explanationText =
      '考场避坑：① 王道与真题中常将 LOOK 简称为“电梯/扫描算法”，务必审题看是否走到端点 0/199；② 408 默认将 C-SCAN/C-LOOK 空载回程计入总寻道数。';
    formulaText =
      '总寻道排序：LOOK (299) < C-LOOK (322) < SCAN (331) < C-SCAN (382)   |   省道：LOOK 比 SCAN 省 32，C-LOOK 比 C-SCAN 省 60';
  }

  // Subtle pulsing animation for active head marker
  const pulse = Math.sin((frame / fps) * Math.PI * 4) * 0.5 + 0.5;
  const finaleFade = isFinale
    ? interpolate(frame, [CLOOK_ANIM_END + 1, CLOOK_ANIM_END + 18], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;

  // Main SVG coordinates for Left Panel
  const svgW = 688;
  const svgH = 408;
  const padL = 34;
  const usableW = 620;
  const rulerY = 44;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.bg,
        fontFamily: THEME.fontSans,
        color: THEME.textPrimary,
        padding: '16px 24px 12px 24px',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
      }}
    >
      {/* 1. TOP BAR (Matching Aqua Blog Canvas Header) */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          height: 52,
          marginBottom: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 5,
              height: 40,
              borderRadius: 3,
              background: THEME.brand.main,
            }}
          />
          <div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: -0.3,
                color: THEME.textPrimary,
                lineHeight: 1.2,
              }}
            >
              408 磁盘调度算法全解（SCAN · LOOK · C-SCAN · C-LOOK 精讲）
            </div>
            <div
              style={{
                fontSize: 12,
                color: THEME.textSecondary,
                marginTop: 3,
                fontWeight: 500,
              }}
            >
              初始磁头 53 · 向磁道号增加方向(→) · 磁道范围 0–199 · 请求序列 [98, 183, 37, 122, 14, 124, 65, 67]
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              background: THEME.brand.light,
              color: THEME.brand.dark,
              border: `1px solid ${THEME.brand.border}`,
              padding: '4px 12px',
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            {currentChapter.title}
          </div>
          <div
            style={{
              fontFamily: THEME.fontMono,
              fontSize: 12,
              color: THEME.textMuted,
              fontWeight: 600,
              minWidth: 74,
              textAlign: 'right',
            }}
          >
            {frame}/{TOTAL_FRAMES}f
          </div>
        </div>
      </div>

      {/* 2. DYNAMIC EXPLANATION & FORMULA CARD */}
      <div
        style={{
          background: THEME.cardBg,
          border: `1.5px solid ${isFinale ? THEME.rose.border : THEME.border}`,
          borderRadius: 12,
          padding: '10px 16px',
          marginBottom: 12,
          minHeight: 102,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box',
        }}
      >
        {/* Row 1: Stage Pill + Headline + Status */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                background: stageColor.light,
                color: stageColor.dark,
                border: `1px solid ${stageColor.border}`,
                fontSize: 12,
                fontWeight: 800,
                padding: '2px 10px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
              }}
            >
              {stageBadge}
            </span>
            <span
              style={{
                fontSize: 15,
                fontWeight: 800,
                color: THEME.textPrimary,
              }}
            >
              {headline}
            </span>
          </div>

          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: stageColor.dark,
              whiteSpace: 'nowrap',
            }}
          >
            {statusText}
          </span>
        </div>

        {/* Row 2: Plain-language explanation */}
        <div
          style={{
            fontSize: 12.8,
            color: THEME.textSecondary,
            lineHeight: 1.45,
            marginTop: 4,
          }}
        >
          {explanationText}
        </div>

        {/* Row 3: Colored Math Formula Bar */}
        <div
          style={{
            marginTop: 5,
            background: stageColor.light,
            border: `1px solid ${stageColor.border}`,
            borderRadius: 7,
            padding: '4px 10px',
            fontFamily: THEME.fontMono,
            fontSize: 12.5,
            fontWeight: 700,
            color: stageColor.dark,
          }}
        >
          {formulaText}
        </div>
      </div>

      {/* 3. DUAL-VIEW CORE AREA (Left Visual Diagram + Right Dual Tables) */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          gap: 14,
          minHeight: 0,
        }}
      >
        {/* LEFT PANEL: Disk Track Axis & Trajectory Diagram (or 2x2 Finale Grid) */}
        <div
          style={{
            width: 716,
            background: '#FFFFFF',
            border: `1.5px solid ${THEME.border}`,
            borderRadius: 12,
            padding: '10px 14px',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13.5, fontWeight: 800, color: THEME.textPrimary }}>
                {isFinale
                  ? '四大算法磁头移动轨迹全景对比（同请求序列）'
                  : activeAlgo
                  ? `${activeAlgo.name} 磁道轴与磁头移动轨迹`
                  : '磁道轴与待服务请求分布（0–199 号磁道）'}
              </span>
            </div>
            <div style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
              {isFinale
                ? '红线 = 触底端点 / 空载回跳差异'
                : '实线 = 服务移动 · 虚线 = 空载回跳'}
            </div>
          </div>

          {isFinale ? (
            <div
              style={{
                flex: 1,
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gridTemplateRows: '1fr 1fr',
                gap: 10,
                opacity: finaleFade,
              }}
            >
              <MiniAlgoTrajectory algo={ALGORITHMS.scan} />
              <MiniAlgoTrajectory algo={ALGORITHMS.look} highlightBest />
              <MiniAlgoTrajectory algo={ALGORITHMS.cscan} />
              <MiniAlgoTrajectory algo={ALGORITHMS.clook} />
            </div>
          ) : (
            <svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`}>
              <defs>
                <marker
                  id="arrow-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path
                    d="M 0 1 L 10 5 L 0 9 z"
                    fill={activeAlgo ? activeAlgo.color.main : THEME.brand.main}
                  />
                </marker>
                <marker
                  id="arrow-rose"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill={THEME.rose.main} />
                </marker>
              </defs>

              {/* Vertical boundary guidelines for 0 and 199 */}
              {[0, 199].map((b) => {
                const bx = mapTrackX(b, padL, usableW);
                return (
                  <line
                    key={b}
                    x1={bx}
                    y1={rulerY}
                    x2={bx}
                    y2={svgH - 16}
                    stroke={THEME.rose.border}
                    strokeWidth={1.2}
                    strokeDasharray="4 4"
                  />
                );
              })}

              {/* Horizontal Track Axis Bar */}
              <line
                x1={padL}
                y1={rulerY}
                x2={padL + usableW}
                y2={rulerY}
                stroke={THEME.borderStrong}
                strokeWidth={3}
                strokeLinecap="round"
              />

              {/* Boundary ticks 0 and 199 */}
              {[0, 199].map((b) => {
                const bx = mapTrackX(b, padL, usableW);
                return (
                  <g key={b}>
                    <rect
                      x={bx - 16}
                      y={8}
                      width={32}
                      height={18}
                      rx={5}
                      fill={THEME.rose.light}
                      stroke={THEME.rose.border}
                    />
                    <text
                      x={bx}
                      y={21}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={800}
                      fontFamily={THEME.fontMono}
                      fill={THEME.rose.dark}
                    >
                      {b}
                    </text>
                    <line
                      x1={bx}
                      y1={28}
                      x2={bx}
                      y2={rulerY + 6}
                      stroke={THEME.rose.main}
                      strokeWidth={2}
                    />
                  </g>
                );
              })}

              {/* Initial Head Marker 53 */}
              {(() => {
                const sx = mapTrackX(INITIAL_HEAD, padL, usableW);
                return (
                  <g>
                    <rect
                      x={sx - 24}
                      y={6}
                      width={48}
                      height={20}
                      rx={6}
                      fill={THEME.brand.light}
                      stroke={THEME.brand.main}
                      strokeWidth={1.5}
                    />
                    <text
                      x={sx}
                      y={20}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight={800}
                      fontFamily={THEME.fontMono}
                      fill={THEME.brand.dark}
                    >
                      始:53
                    </text>
                    <line
                      x1={sx}
                      y1={26}
                      x2={sx}
                      y2={rulerY}
                      stroke={THEME.brand.main}
                      strokeWidth={1.8}
                    />
                    <circle
                      cx={sx}
                      cy={rulerY}
                      r={5.5}
                      fill={THEME.brand.main}
                      stroke="#FFFFFF"
                      strokeWidth={1.8}
                    />
                  </g>
                );
              })()}

              {/* Pending / Serviced Request Ticks along Ruler */}
              {SORTED_REQUESTS.map((req) => {
                const rx = mapTrackX(req, padL, usableW);
                const labelOffset = getRulerLabelOffsetX(req);
                const isServiced = progressState?.servicedTracks.has(req) ?? false;
                const dotColor =
                  isServiced && activeAlgo ? activeAlgo.color.main : '#FFFFFF';
                const strokeColor =
                  isServiced && activeAlgo ? activeAlgo.color.dark : THEME.neutral.main;

                return (
                  <g key={req}>
                    <line
                      x1={rx}
                      y1={rulerY - 5}
                      x2={rx}
                      y2={rulerY + 10}
                      stroke={strokeColor}
                      strokeWidth={1.2}
                    />
                    <circle
                      cx={rx}
                      cy={rulerY}
                      r={4.5}
                      fill={dotColor}
                      stroke={strokeColor}
                      strokeWidth={1.8}
                    />
                    <text
                      x={rx + labelOffset}
                      y={rulerY + 23}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={isServiced ? 800 : 600}
                      fontFamily={THEME.fontMono}
                      fill={
                        isServiced && activeAlgo
                          ? activeAlgo.color.dark
                          : THEME.textSecondary
                      }
                    >
                      {req}
                    </text>
                  </g>
                );
              })}

              {/* OVERVIEW MODE: Show animated direction arrow + 4-algo legend cards inside SVG */}
              {isOverview && (
                <g>
                  {/* Direction callout */}
                  {(() => {
                    const arrowSlide = spring({
                      frame: frame - 10,
                      fps,
                      config: { damping: 16, stiffness: 120 },
                    });
                    const x1 = mapTrackX(53, padL, usableW);
                    const x2 = x1 + 140 * arrowSlide;
                    return (
                      <g>
                        <line
                          x1={x1}
                          y1={96}
                          x2={x2}
                          y2={96}
                          stroke={THEME.brand.main}
                          strokeWidth={3.2}
                          markerEnd="url(#arrow-active)"
                        />
                        <rect
                          x={x1 + 16}
                          y={104}
                          width={168}
                          height={22}
                          rx={6}
                          fill={THEME.brand.light}
                          stroke={THEME.brand.border}
                        />
                        <text
                          x={x1 + 100}
                          y={119}
                          textAnchor="middle"
                          fontSize={11.5}
                          fontWeight={700}
                          fill={THEME.brand.dark}
                        >
                          初始扫描方向：向右 (→)
                        </text>
                      </g>
                    );
                  })()}

                  {/* 4 Algorithm Preview Pills in Overview */}
                  {ALGO_ORDER.map((k, idx) => {
                    const a = ALGORITHMS[k];
                    const appear = interpolate(
                      frame,
                      [28 + idx * 22, 46 + idx * 22],
                      [0, 1],
                      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
                    );
                    const rowY = 152 + idx * 60;
                    return (
                      <g key={k} opacity={appear}>
                        <rect
                          x={24}
                          y={rowY}
                          width={svgW - 48}
                          height={48}
                          rx={10}
                          fill={a.color.light}
                          stroke={a.color.border}
                          strokeWidth={1.5}
                        />
                        <rect
                          x={36}
                          y={rowY + 12}
                          width={76}
                          height={24}
                          rx={999}
                          fill={a.color.main}
                        />
                        <text
                          x={74}
                          y={rowY + 28}
                          textAnchor="middle"
                          fontSize={12}
                          fontWeight={800}
                          fill="#FFFFFF"
                        >
                          {a.name}
                        </text>
                        <text
                          x={126}
                          y={rowY + 22}
                          fontSize={13}
                          fontWeight={800}
                          fill={a.color.dark}
                        >
                          {a.zhName} · {a.shortTag}
                        </text>
                        <text
                          x={126}
                          y={rowY + 39}
                          fontSize={11.5}
                          fill={THEME.textSecondary}
                        >
                          {k === 'scan' && '走到底端 199 再折返，返程顺路服务 37 → 14'}
                          {k === 'look' && '到最远请求 183 立刻掉头（不触 199），返程服务 37 → 14'}
                          {k === 'cscan' && '触底 199 后空载直返 0（返程不服务），再向右服务 14 → 37'}
                          {k === 'clook' && '到 183 后空载直跳最小请求 14（不触 199 也不回 0），再向右服务 37'}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* ALGORITHM WALKTHROUGH MODE: Step-by-step animated trajectory */}
              {activeAlgo && progressState && (() => {
                const startY = 86;
                const totalSteps = activeAlgo.steps.length;
                const stepGapY = Math.min(32, (svgH - startY - 24) / totalSteps);

                // Compute vertex coordinates
                const vertices = [
                  { x: mapTrackX(INITIAL_HEAD, padL, usableW), y: startY, track: INITIAL_HEAD },
                  ...activeAlgo.steps.map((s, idx) => ({
                    x: mapTrackX(s.to, padL, usableW),
                    y: startY + (idx + 1) * stepGapY,
                    track: s.to,
                  })),
                ];

                // Active head interpolated point
                let headX = vertices[0].x;
                let headY = vertices[0].y;
                if (progressState.isFinished) {
                  headX = vertices[vertices.length - 1].x;
                  headY = vertices[vertices.length - 1].y;
                } else if (progressState.activeIndex >= 0) {
                  const v1 = vertices[progressState.activeIndex];
                  const v2 = vertices[progressState.activeIndex + 1];
                  headX = v1.x + (v2.x - v1.x) * progressState.stepProgress;
                  headY = v1.y + (v2.y - v1.y) * progressState.stepProgress;
                }

                // Show LOOK ghost hint ("省去 183→199") once step 5 (124→183) completes
                const showLookGhost =
                  activeAlgo.key === 'look' &&
                  (progressState.completedCount >= 6 || progressState.isFinished);

                // Show C-LOOK ghost hint ("不触 199 / 不回 0") once jump step starts
                const showClookGhost =
                  activeAlgo.key === 'clook' &&
                  (progressState.completedCount >= 6 || progressState.isFinished);

                return (
                  <g>
                    {/* Start vertical connector from ruler 53 to trajectory start */}
                    <line
                      x1={vertices[0].x}
                      y1={rulerY + 6}
                      x2={vertices[0].x}
                      y2={vertices[0].y}
                      stroke={THEME.brand.border}
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                    />

                    {/* LOOK ghost crossed-out path to 199 */}
                    {showLookGhost && (() => {
                      const v183 = vertices[6];
                      const x199 = mapTrackX(199, padL, usableW);
                      return (
                        <g opacity={0.85}>
                          <line
                            x1={v183.x}
                            y1={v183.y}
                            x2={x199}
                            y2={v183.y}
                            stroke={THEME.rose.main}
                            strokeWidth={1.8}
                            strokeDasharray="4 3"
                          />
                          <rect
                            x={v183.x - 134}
                            y={v183.y - 26}
                            width={126}
                            height={20}
                            rx={5}
                            fill={THEME.rose.light}
                            stroke={THEME.rose.border}
                          />
                          <text
                            x={v183.x - 71}
                            y={v183.y - 12}
                            textAnchor="middle"
                            fontSize={10.5}
                            fontWeight={800}
                            fill={THEME.rose.dark}
                          >
                            不去 199! 省 32 磁道
                          </text>
                        </g>
                      );
                    })()}

                    {/* C-LOOK ghost hint */}
                    {showClookGhost && (() => {
                      const v183 = vertices[6];
                      return (
                        <g opacity={0.9}>
                          <rect
                            x={v183.x - 160}
                            y={v183.y - 26}
                            width={152}
                            height={20}
                            rx={5}
                            fill={THEME.clook.light}
                            stroke={THEME.clook.border}
                          />
                          <text
                            x={v183.x - 84}
                            y={v183.y - 12}
                            textAnchor="middle"
                            fontSize={10.5}
                            fontWeight={800}
                            fill={THEME.clook.dark}
                          >
                            不触 199 也不回 0! 省 60
                          </text>
                        </g>
                      );
                    })()}

                    {/* Completed & Active Trajectory Segments */}
                    {activeAlgo.steps.map((s, idx) => {
                      const isDone =
                        progressState.isFinished || idx < progressState.completedCount;
                      const isCurrent = idx === progressState.activeIndex;
                      if (!isDone && !isCurrent) return null;

                      const v1 = vertices[idx];
                      const v2 = vertices[idx + 1];
                      const t = isDone ? 1 : progressState.stepProgress;
                      const ex = v1.x + (v2.x - v1.x) * t;
                      const ey = v1.y + (v2.y - v1.y) * t;

                      const isJump = s.kind === 'jump';
                      const isBoundary = s.kind === 'boundary';
                      const strokeColor =
                        isJump || isBoundary ? THEME.rose.main : activeAlgo.color.main;

                      const midX = (v1.x + v2.x) / 2;
                      const midY = (v1.y + v2.y) / 2;

                      return (
                        <g key={idx}>
                          <line
                            x1={v1.x}
                            y1={v1.y}
                            x2={ex}
                            y2={ey}
                            stroke={strokeColor}
                            strokeWidth={isCurrent ? 3.4 : 2.6}
                            strokeDasharray={isJump ? '7 4' : undefined}
                            strokeLinecap="round"
                            markerEnd={
                              t > 0.2
                                ? isJump || isBoundary
                                  ? 'url(#arrow-rose)'
                                  : 'url(#arrow-active)'
                                : undefined
                            }
                          />

                          {/* Label on long jump / boundary / turnaround segments */}
                          {isDone && (isJump || isBoundary || s.delta >= 55) && (() => {
                            const pillW = isJump ? 132 : isBoundary ? 66 : 48;
                            const py = isBoundary ? midY - 26 : midY - 10;
                            const px = isBoundary ? midX - pillW / 2 - 10 : midX - pillW / 2;
                            return (
                              <g>
                                <rect
                                  x={px}
                                  y={py}
                                  width={pillW}
                                  height={18}
                                  rx={999}
                                  fill={isJump || isBoundary ? THEME.rose.light : activeAlgo.color.light}
                                  stroke={isJump || isBoundary ? THEME.rose.border : activeAlgo.color.border}
                                />
                                <text
                                  x={px + pillW / 2}
                                  y={py + 13}
                                  textAnchor="middle"
                                  fontSize={10}
                                  fontWeight={800}
                                  fontFamily={THEME.fontMono}
                                  fill={isJump || isBoundary ? THEME.rose.dark : activeAlgo.color.dark}
                                >
                                  {isJump
                                    ? `空载回跳 +${s.delta}`
                                    : isBoundary
                                    ? `触底 +${s.delta}`
                                    : `+${s.delta}`}
                                </text>
                              </g>
                            );
                          })()}
                        </g>
                      );
                    })}

                    {/* Visited Nodes */}
                    {vertices.map((v, idx) => {
                      const isVisited =
                        idx === 0 ||
                        progressState.isFinished ||
                        idx <= progressState.completedCount;
                      if (!isVisited) return null;

                      const step = idx > 0 ? activeAlgo.steps[idx - 1] : null;
                      const isBoundaryNode =
                        step?.kind === 'boundary' ||
                        (step?.kind === 'jump' && v.track === 0);
                      const nodeColor = isBoundaryNode
                        ? THEME.rose
                        : idx === 0
                        ? THEME.brand
                        : activeAlgo.color;

                      // Place track label smartly with clean white halo so it never collides with lines
                      const labelOnLeft = v.track >= 170;
                      const lx = labelOnLeft ? v.x - 10 : v.x + 10;
                      const ly = isBoundaryNode ? v.y + 18 : v.y + 4;
                      const anchor = labelOnLeft ? 'end' : 'start';

                      return (
                        <g key={idx}>
                          <circle
                            cx={v.x}
                            cy={v.y}
                            r={isBoundaryNode ? 6 : 5}
                            fill={nodeColor.light}
                            stroke={nodeColor.main}
                            strokeWidth={2.2}
                          />
                          <text
                            x={lx}
                            y={ly}
                            textAnchor={anchor}
                            fontSize={11}
                            fontWeight={800}
                            fontFamily={THEME.fontMono}
                            fill={nodeColor.dark}
                            style={{ paintOrder: 'stroke', stroke: '#FFFFFF', strokeWidth: 3.5 }}
                          >
                            {v.track}
                            {isBoundaryNode ? ' (端点)' : ''}
                          </text>
                        </g>
                      );
                    })}

                    {/* Live Animated Head Marker + Callout */}
                    <g>
                      <circle
                        cx={headX}
                        cy={headY}
                        r={10 + pulse * 4}
                        fill={activeAlgo.color.main}
                        opacity={0.18}
                      />
                      <circle
                        cx={headX}
                        cy={headY}
                        r={6.5}
                        fill={activeAlgo.color.main}
                        stroke="#FFFFFF"
                        strokeWidth={2.2}
                      />
                      {/* Vertical projection line to ruler */}
                      <line
                        x1={headX}
                        y1={rulerY + 6}
                        x2={headX}
                        y2={headY - 8}
                        stroke={activeAlgo.color.main}
                        strokeWidth={1.2}
                        strokeDasharray="2 3"
                        opacity={0.45}
                      />
                    </g>
                  </g>
                );
              })()}
            </svg>
          )}
        </div>

        {/* RIGHT PANEL: Dual Data Cards (Matching AOE's Dual Tables!) */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            minWidth: 0,
          }}
        >
          {/* RIGHT-TOP CARD: 2x2 Matrix (Overview/Finale) OR Live Step Sequence & KPIs (Walkthrough) */}
          {isOverview || isFinale || !activeAlgo || !progressState ? (
            <Matrix2x2Card highlightFinale={isFinale} />
          ) : (
            <div
              style={{
                background: '#FFFFFF',
                border: `1.5px solid ${activeAlgo.color.border}`,
                borderRadius: 12,
                padding: '10px 12px',
                height: 214,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 800, color: THEME.textPrimary }}>
                  {activeAlgo.name} 实时磁头访问序列
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: activeAlgo.color.dark,
                    background: activeAlgo.color.light,
                    padding: '1px 8px',
                    borderRadius: 999,
                  }}
                >
                  {activeAlgo.shortTag}
                </span>
              </div>

              {/* 3 Compact KPI Boxes */}
              <div style={{ display: 'flex', gap: 8 }}>
                <div
                  style={{
                    flex: 1,
                    background: THEME.cardBg,
                    border: `1px solid ${THEME.border}`,
                    borderRadius: 8,
                    padding: '6px 8px',
                  }}
                >
                  <div style={{ fontSize: 10.5, color: THEME.textMuted, fontWeight: 600 }}>
                    当前磁头位置
                  </div>
                  <div
                    style={{
                      fontFamily: THEME.fontMono,
                      fontSize: 17,
                      fontWeight: 800,
                      color: activeAlgo.color.dark,
                      marginTop: 1,
                    }}
                  >
                    {Math.round(progressState.currentHead)}
                  </div>
                </div>
                <div
                  style={{
                    flex: 1,
                    background: THEME.cardBg,
                    border: `1px solid ${THEME.border}`,
                    borderRadius: 8,
                    padding: '6px 8px',
                  }}
                >
                  <div style={{ fontSize: 10.5, color: THEME.textMuted, fontWeight: 600 }}>
                    累计移动磁道
                  </div>
                  <div
                    style={{
                      fontFamily: THEME.fontMono,
                      fontSize: 17,
                      fontWeight: 800,
                      color: THEME.textPrimary,
                      marginTop: 1,
                    }}
                  >
                    {progressState.currentCumDist}
                  </div>
                </div>
                <div
                  style={{
                    flex: 1,
                    background: THEME.cardBg,
                    border: `1px solid ${THEME.border}`,
                    borderRadius: 8,
                    padding: '6px 8px',
                  }}
                >
                  <div style={{ fontSize: 10.5, color: THEME.textMuted, fontWeight: 600 }}>
                    已服务请求
                  </div>
                  <div
                    style={{
                      fontFamily: THEME.fontMono,
                      fontSize: 17,
                      fontWeight: 800,
                      color: THEME.clook.dark,
                      marginTop: 1,
                    }}
                  >
                    {progressState.servicedCount} / 8
                  </div>
                </div>
              </div>

              {/* Step Sequence Pills */}
              <div
                style={{
                  background: THEME.cardBg,
                  border: `1px solid ${THEME.border}`,
                  borderRadius: 8,
                  padding: '8px 10px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 5,
                  minHeight: 74,
                  alignContent: 'flex-start',
                }}
              >
                {/* Start Pill */}
                <span
                  style={{
                    background: THEME.brand.light,
                    color: THEME.brand.dark,
                    border: `1px solid ${THEME.brand.border}`,
                    borderRadius: 6,
                    padding: '2px 7px',
                    fontFamily: THEME.fontMono,
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  53
                </span>

                {activeAlgo.steps.map((s, idx) => {
                  const isDone =
                    progressState.isFinished || idx < progressState.completedCount;
                  const isActive = idx === progressState.activeIndex;
                  const isSpecial = s.kind === 'boundary' || s.kind === 'jump';
                  const pillColor = isSpecial ? THEME.rose : activeAlgo.color;

                  return (
                    <React.Fragment key={idx}>
                      <span
                        style={{
                          fontSize: 11,
                          color: isDone || isActive ? pillColor.main : THEME.borderStrong,
                          fontWeight: 700,
                        }}
                      >
                        {s.kind === 'jump' ? '⇢' : '→'}
                      </span>
                      <span
                        style={{
                          background: isActive
                            ? pillColor.main
                            : isDone
                            ? pillColor.light
                            : '#FFFFFF',
                          color: isActive
                            ? '#FFFFFF'
                            : isDone
                            ? pillColor.dark
                            : THEME.textMuted,
                          border: `1px solid ${
                            isActive || isDone ? pillColor.border : THEME.border
                          }`,
                          borderStyle: s.kind === 'jump' ? 'dashed' : 'solid',
                          borderRadius: 6,
                          padding: '2px 7px',
                          fontFamily: THEME.fontMono,
                          fontSize: 12,
                          fontWeight: isDone || isActive ? 800 : 500,
                        }}
                      >
                        {s.shortLabel}
                      </span>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          {/* RIGHT-BOTTOM CARD: Four-Algorithm Comparison Table */}
          <div
            style={{
              flex: 1,
              background: '#FFFFFF',
              border: `1.5px solid ${THEME.border}`,
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 800, color: THEME.textPrimary }}>
                四大磁盘调度算法核心对比表
              </span>
              <span style={{ fontSize: 11, color: THEME.textMuted, fontWeight: 600 }}>
                408 考研核心指标
              </span>
            </div>

            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: 11.8,
                flex: 1,
              }}
            >
              <thead>
                <tr style={{ background: THEME.surfaceSubtle }}>
                  {['算法', '触达端点', '返程服务', '总寻道', '平均', '结论'].map(
                    (h, i) => (
                      <th
                        key={h}
                        style={{
                          padding: '6px 5px',
                          textAlign: i >= 3 && i <= 4 ? 'right' : 'left',
                          color: THEME.textSecondary,
                          fontWeight: 700,
                          borderBottom: `1.5px solid ${THEME.border}`,
                          fontSize: 11,
                        }}
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {ALGO_ORDER.map((k) => {
                  const a = ALGORITHMS[k];
                  const isCurrentRow = activeAlgoKey === k;
                  const isRevealed = completedAlgos.has(k) || isFinale;
                  const isBestFinale = isFinale && a.isBest;

                  const rowBg = isBestFinale
                    ? THEME.rose.light
                    : isCurrentRow
                    ? a.color.light
                    : '#FFFFFF';

                  return (
                    <tr
                      key={k}
                      style={{
                        background: rowBg,
                        borderBottom: `1px solid ${THEME.border}`,
                      }}
                    >
                      <td style={{ padding: '7px 5px', fontWeight: 800 }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '1px 7px',
                            borderRadius: 6,
                            background: a.color.light,
                            color: a.color.dark,
                            border: `1px solid ${a.color.border}`,
                            fontSize: 11,
                          }}
                        >
                          {a.name}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: '7px 5px',
                          color:
                            isRevealed || isCurrentRow
                              ? THEME.textPrimary
                              : THEME.textMuted,
                          fontWeight: 600,
                          fontSize: 11.2,
                        }}
                      >
                        {isRevealed || isCurrentRow ? a.touchesBoundary : '—'}
                      </td>
                      <td
                        style={{
                          padding: '7px 5px',
                          color:
                            isRevealed || isCurrentRow
                              ? THEME.textSecondary
                              : THEME.textMuted,
                          fontSize: 11.2,
                        }}
                      >
                        {isRevealed || isCurrentRow ? a.returnService : '—'}
                      </td>
                      <td
                        style={{
                          padding: '7px 5px',
                          textAlign: 'right',
                          fontFamily: THEME.fontMono,
                          fontWeight: 800,
                          color: isBestFinale
                            ? THEME.rose.dark
                            : isRevealed
                            ? a.color.dark
                            : THEME.textMuted,
                        }}
                      >
                        {isRevealed ? a.totalDistance : '—'}
                      </td>
                      <td
                        style={{
                          padding: '7px 5px',
                          textAlign: 'right',
                          fontFamily: THEME.fontMono,
                          fontWeight: 600,
                          color: isRevealed ? THEME.textSecondary : THEME.textMuted,
                        }}
                      >
                        {isRevealed ? a.avgDistance : '—'}
                      </td>
                      <td
                        style={{
                          padding: '7px 5px',
                          fontWeight: 700,
                          fontSize: 11,
                          color: isBestFinale
                            ? THEME.rose.dark
                            : isRevealed
                            ? a.color.dark
                            : THEME.textMuted,
                        }}
                      >
                        {isRevealed ? a.verdict : isCurrentRow ? '计算中…' : '待演练'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. BOTTOM FOOTER (Matching Aqua Blog 408 Mnemonic Bar) */}
      <div
        style={{
          marginTop: 10,
          paddingTop: 7,
          borderTop: `1px solid ${THEME.border}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: 11.8,
        }}
      >
        <div style={{ color: THEME.textSecondary }}>
          <span style={{ fontWeight: 800, color: THEME.brand.dark }}>
            408 磁盘调度口诀：
          </span>
          SCAN 触底双向扫，LOOK 见尾就掉头；带 C 单向只顺扫，回跳看是否触头
        </div>
        <div
          style={{
            fontFamily: THEME.fontMono,
            fontSize: 11,
            color: THEME.textMuted,
            fontWeight: 600,
          }}
        >
          Remotion · 408 Disk Scheduling
        </div>
      </div>
    </AbsoluteFill>
  );
};

export default OsDiskSchedulingLesson;
