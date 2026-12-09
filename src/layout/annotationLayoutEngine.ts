/**
 * Annotation Layout Engine
 *
 * Computes collision-free positions for:
 * - Component names & sizing/parameter annotations
 * - Pin names (when enabled)
 * - Net Labels
 *
 * Detects collisions against Wires, Component bodies, Pins, Junction dots,
 * and other Labels. Preserves manual user offsets (`labelOffset`) verbatim.
 */

import {
  Cell,
  ComponentDefinition,
  ComponentInstance,
  ConnectivityGraph,
  MosfetDisplayMode,
  Point,
  Rect,
} from '../model/types';
import {
  getInstanceWorldBounds,
  getInstanceWorldPins,
  localToWorld,
  rectsIntersect,
  segmentIntersectsRect,
  WorldPin,
} from '../geometry/geometryEngine';
import { resolveComponentGeometry } from '../library/symbols';
import { measureLatexExpression } from '../latex/latexEngine';

export interface PlacedLabelLayout {
  x: number;
  y: number;
  textAnchor: 'start' | 'middle' | 'end';
  bounds: Rect;
  hasCollision: boolean;
  isManual: boolean;
}

export interface PlacedPinLabelLayout {
  instanceId: string;
  pinName: string;
  text: string;
  x: number;
  y: number;
  textAnchor: 'start' | 'middle' | 'end';
  bounds: Rect;
}

export interface AnnotationLayoutResult {
  instanceLabels: Record<string, PlacedLabelLayout>;
  netLabels: Record<string, PlacedLabelLayout>;
  pinLabels: PlacedPinLabelLayout[];
  collisionCount: number;
}

interface ObstacleContext {
  wireSegments: Array<[Point, Point]>;
  instanceBounds: Array<{ id: string; rect: Rect }>;
  junctions: Point[];
  pins: WorldPin[];
  placedLabelRects: Rect[];
}

function inflateRect(r: Rect, pad: number): Rect {
  return {
    x: r.x - pad,
    y: r.y - pad,
    width: r.width + pad * 2,
    height: r.height + pad * 2,
  };
}

function makeTextBox(
  x: number,
  y: number,
  width: number,
  ascent: number,
  descent: number,
  extraBottomHeight: number,
  textAnchor: 'start' | 'middle' | 'end',
): Rect {
  const left =
    textAnchor === 'middle'
      ? x - width / 2
      : textAnchor === 'end'
        ? x - width
        : x;
  return {
    x: left,
    y: y - ascent,
    width: Math.max(8, width),
    height: Math.max(10, ascent + descent + extraBottomHeight),
  };
}

function scoreCandidateBox(
  box: Rect,
  obstacles: ObstacleContext,
  options: { ignoreInstanceId?: string; ignorePoint?: Point },
): number {
  let penalty = 0;
  const padded = inflateRect(box, 1.5);

  // 1. Wire segment collision (highest priority — never cover wires!)
  for (const [a, b] of obstacles.wireSegments) {
    if (segmentIntersectsRect(a, b, padded)) {
      penalty += 1000;
    }
  }

  // 2. Component body collision
  for (const ib of obstacles.instanceBounds) {
    if (ib.id === options.ignoreInstanceId) {
      // Allow slight proximity outside own body, penalize overlap inside own body
      if (rectsIntersect(box, ib.rect)) {
        penalty += 900;
      }
    } else if (rectsIntersect(padded, ib.rect)) {
      penalty += 900;
    }
  }

  // 3. Junction dot collision
  for (const j of obstacles.junctions) {
    const jr: Rect = { x: j.x - 4.5, y: j.y - 4.5, width: 9, height: 9 };
    if (rectsIntersect(padded, jr)) {
      penalty += 850;
    }
  }

  // 4. Other already-placed labels collision
  for (const lr of obstacles.placedLabelRects) {
    if (rectsIntersect(padded, lr)) {
      penalty += 700;
    }
  }

  // 5. Pin endpoints collision
  for (const p of obstacles.pins) {
    if (
      options.ignorePoint &&
      Math.hypot(p.position.x - options.ignorePoint.x, p.position.y - options.ignorePoint.y) < 1
    ) {
      continue;
    }
    const pr: Rect = { x: p.position.x - 4, y: p.position.y - 4, width: 8, height: 8 };
    if (rectsIntersect(padded, pr)) {
      penalty += 350;
    }
  }

  return penalty;
}

/**
 * Format parameter summary text for any device under the 3 MOSFET display modes:
 * - 'minimal': none (Razavi clean name-only)
 * - 'annotated': W/L = 2u/0.18u (or passive value)
 * - 'full': W/L = 2u/0.18u, m=1, nf=1, model + custom params
 */
export function formatDisplayAnnotation(
  inst: ComponentInstance,
  def: ComponentDefinition,
  globalMode: MosfetDisplayMode,
): string {
  // Respect legacy v1 showParameters boolean if displayMode is unset
  const effectiveMode: MosfetDisplayMode =
    inst.displayMode ??
    (inst.showParameters === true
      ? 'annotated'
      : inst.showParameters === false
        ? 'minimal'
        : globalMode);

  if (def.isAnnotation || def.isSupply || def.isPort) return '';

  // Controlled sources (gm*Vgs) always show expression unless explicitly minimal
  if (def.deviceClass === 'controlled_source') {
    return inst.parameters.value?.trim() || '';
  }

  if (effectiveMode === 'minimal') {
    return '';
  }

  if (def.deviceClass === 'mos') {
    const w = inst.parameters.w?.trim();
    const l = inst.parameters.l?.trim();
    const m = inst.parameters.m?.trim();
    const nf = inst.parameters.nf?.trim();
    const model = inst.parameters.model?.trim();

    if (effectiveMode === 'annotated') {
      if (w && l) return `W/L = ${w}/${l}`;
      if (w) return `W = ${w}`;
      return '';
    }

    // Full properties mode
    const parts: string[] = [];
    if (w && l) parts.push(`W/L = ${w}/${l}`);
    else if (w) parts.push(`W = ${w}`);
    if (m && m !== '1') parts.push(`M=${m}`);
    if (nf && nf !== '1') parts.push(`nf=${nf}`);
    if (model) parts.push(model);
    for (const cp of inst.customParameters) {
      if (cp.key.trim() && cp.value.trim()) {
        parts.push(`${cp.key.trim()}=${cp.value.trim()}`);
      }
    }
    return parts.join(', ');
  }

  if (
    def.deviceClass === 'resistor' ||
    def.deviceClass === 'capacitor' ||
    def.deviceClass === 'inductor' ||
    def.deviceClass === 'vsource' ||
    def.deviceClass === 'isource'
  ) {
    const val = inst.parameters.value?.trim() || '';
    if (effectiveMode === 'full') {
      const extras = inst.customParameters
        .filter((cp) => cp.key.trim() && cp.value.trim())
        .map((cp) => `${cp.key.trim()}=${cp.value.trim()}`);
      return [val, ...extras].filter(Boolean).join(', ');
    }
    return val;
  }

  if (def.deviceClass === 'clock') {
    return inst.parameters.freq?.trim() || '';
  }

  if (effectiveMode === 'full') {
    const model = inst.parameters.model?.trim() || '';
    const extras = inst.customParameters
      .filter((cp) => cp.key.trim() && cp.value.trim())
      .map((cp) => `${cp.key.trim()}=${cp.value.trim()}`);
    return [model, ...extras].filter(Boolean).join(', ');
  }

  return '';
}

export function computeAnnotationLayout(
  cell: Pick<Cell, 'instances' | 'wires' | 'junctions' | 'labels'>,
  connectivity: ConnectivityGraph,
  getDef: (componentId: string) => ComponentDefinition | undefined,
  options: {
    displayMode: MosfetDisplayMode;
    showPinNames?: boolean;
  },
): AnnotationLayoutResult {
  const wireSegments: Array<[Point, Point]> = [];
  for (const wire of cell.wires) {
    for (let i = 0; i < wire.points.length - 1; i++) {
      wireSegments.push([wire.points[i], wire.points[i + 1]]);
    }
  }

  const instanceBounds: Array<{ id: string; rect: Rect }> = [];
  const allPins: WorldPin[] = [];

  for (const inst of cell.instances) {
    const def = getDef(inst.componentId);
    if (!def || def.isAnnotation) continue;
    const wb = getInstanceWorldBounds(inst, def);
    // Inset slightly so labels cleanly close to pin tips don't collide with outer pin lead airspace
    const coreRect: Rect = {
      x: wb.x + (wb.width > 36 ? 8 : 2),
      y: wb.y + (wb.height > 36 ? 8 : 2),
      width: Math.max(10, wb.width - (wb.width > 36 ? 16 : 4)),
      height: Math.max(10, wb.height - (wb.height > 36 ? 16 : 4)),
    };
    instanceBounds.push({ id: inst.id, rect: coreRect });
    allPins.push(...getInstanceWorldPins(inst, def));
  }

  const obstacles: ObstacleContext = {
    wireSegments,
    instanceBounds,
    junctions: connectivity.junctionDotPoints,
    pins: allPins,
    placedLabelRects: [],
  };

  const instanceLabels: Record<string, PlacedLabelLayout> = {};
  const netLabels: Record<string, PlacedLabelLayout> = {};
  const pinLabels: PlacedPinLabelLayout[] = [];
  let collisionCount = 0;

  // 1. Place Component Instance Labels
  for (const inst of cell.instances) {
    const def = getDef(inst.componentId);
    if (!def) continue;
    const geo = resolveComponentGeometry(def, inst.parameters);
    const fontSize = inst.labelFontSize ?? (def.isAnnotation ? Number(inst.parameters.fontSize) || 14 : 13.5);

    if (def.isAnnotation) {
      const text = inst.parameters.text || 'Note';
      const metrics = measureLatexExpression(text, fontSize);
      const anchor =
        inst.textAlign === 'left'
          ? 'start'
          : inst.textAlign === 'right'
            ? 'end'
            : 'middle';
      const x = inst.position.x + (inst.labelOffset?.x ?? 0);
      const y = inst.position.y + (inst.labelOffset?.y ?? 0);
      const box = makeTextBox(x, y, metrics.width, metrics.ascent, metrics.descent, 0, anchor);
      instanceLabels[inst.id] = {
        x,
        y,
        textAnchor: anchor,
        bounds: box,
        hasCollision: false,
        isManual: Boolean(inst.labelOffset),
      };
      obstacles.placedLabelRects.push(box);
      continue;
    }

    const displayName = def.isSupply
      ? inst.parameters.netName || def.defaultParameters.netName || def.shortName
      : def.isPort
        ? inst.parameters.netName || inst.name
        : inst.name;

    if (def.isSupply && def.id === 'gnd' && displayName.toUpperCase() === 'GND') {
      continue;
    }

    const summary = formatDisplayAnnotation(inst, def, options.displayMode);
    const nameMetrics = measureLatexExpression(displayName, fontSize);
    const summaryMetrics = summary ? measureLatexExpression(summary, 10.5) : null;
    const totalWidth = Math.max(nameMetrics.width, summaryMetrics?.width ?? 0);
    const extraBottom = summaryMetrics ? 14 : 0;

    const baseAnchor = localToWorld(
      geo.labelAnchor,
      inst.position,
      inst.rotation,
      inst.mirrorX,
      inst.mirrorY,
    );

    const inferAnchor = (pt: Point): 'start' | 'middle' | 'end' => {
      if (def.isSupply) return 'middle';
      if (def.isPort) return pt.x < inst.position.x ? 'end' : 'start';
      if (pt.x > inst.position.x + 4) return 'start';
      if (pt.x < inst.position.x - 4) return 'end';
      return 'middle';
    };

    // Preserve manual user labelOffset verbatim
    if (inst.labelOffset) {
      const mx = baseAnchor.x + inst.labelOffset.x;
      const my = baseAnchor.y + inst.labelOffset.y;
      const anchor = inferAnchor({ x: mx, y: my });
      const yAdj = summary ? my - 6 : my;
      const box = makeTextBox(
        mx,
        yAdj,
        totalWidth,
        nameMetrics.ascent,
        nameMetrics.descent,
        extraBottom,
        anchor,
      );
      const pen = scoreCandidateBox(box, obstacles, { ignoreInstanceId: inst.id });
      instanceLabels[inst.id] = {
        x: mx,
        y: yAdj,
        textAnchor: anchor,
        bounds: box,
        hasCollision: pen > 0,
        isManual: true,
      };
      if (pen > 0) collisionCount += 1;
      obstacles.placedLabelRects.push(box);
      continue;
    }

    const wb = getInstanceWorldBounds(inst, def);
    const midX = wb.x + wb.width / 2;
    const midY = wb.y + wb.height / 2;

    const candidates: Array<{ x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = [
      // Candidate 0: Canonical preferred Razavi anchor
      {
        x: baseAnchor.x,
        y: summary ? baseAnchor.y - 6 : baseAnchor.y,
        anchor: inferAnchor(baseAnchor),
      },
    ];

    if (!def.isPort && !def.isSupply) {
      // Additional clean ring candidates around component world bounding box
      candidates.push(
        { x: wb.x + wb.width + 6, y: midY + 4 - (summary ? 6 : 0), anchor: 'start' },
        { x: wb.x - 6, y: midY + 4 - (summary ? 6 : 0), anchor: 'end' },
        { x: midX, y: wb.y - 6 - extraBottom, anchor: 'middle' },
        { x: midX, y: wb.y + wb.height + 14, anchor: 'middle' },
        { x: wb.x + wb.width + 6, y: wb.y + 12, anchor: 'start' },
        { x: wb.x - 6, y: wb.y + 12, anchor: 'end' },
        { x: wb.x + wb.width + 6, y: wb.y + wb.height - 4, anchor: 'start' },
        { x: wb.x - 6, y: wb.y + wb.height - 4, anchor: 'end' },
      );
    } else if (def.isSupply) {
      candidates.push(
        { x: inst.position.x + 18, y: inst.position.y + 4, anchor: 'start' },
        { x: inst.position.x - 18, y: inst.position.y + 4, anchor: 'end' },
        { x: inst.position.x, y: inst.position.y - 12, anchor: 'middle' },
        { x: inst.position.x, y: inst.position.y + 18, anchor: 'middle' },
      );
    } else if (def.isPort) {
      const oppX =
        baseAnchor.x < inst.position.x ? wb.x + wb.width + 8 : wb.x - 8;
      candidates.push(
        { x: inst.position.x, y: wb.y - 6, anchor: 'middle' },
        { x: inst.position.x, y: wb.y + wb.height + 14, anchor: 'middle' },
        { x: oppX, y: inst.position.y + 4, anchor: oppX < inst.position.x ? 'end' : 'start' },
      );
    }

    let best = candidates[0];
    let bestBox = makeTextBox(
      best.x,
      best.y,
      totalWidth,
      nameMetrics.ascent,
      nameMetrics.descent,
      extraBottom,
      best.anchor,
    );
    let bestPenalty = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const box = makeTextBox(
        c.x,
        c.y,
        totalWidth,
        nameMetrics.ascent,
        nameMetrics.descent,
        extraBottom,
        c.anchor,
      );
      const rawPen = scoreCandidateBox(box, obstacles, { ignoreInstanceId: inst.id });
      const totalScore = rawPen + i * 4; // slight preference for canonical anchor
      if (totalScore < bestPenalty) {
        bestPenalty = totalScore;
        best = c;
        bestBox = box;
        if (rawPen === 0 && i === 0) break; // fast path: canonical anchor is collision-free!
      }
    }

    const hadCollision = scoreCandidateBox(bestBox, obstacles, { ignoreInstanceId: inst.id }) > 0;
    if (hadCollision) collisionCount += 1;

    instanceLabels[inst.id] = {
      x: best.x,
      y: best.y,
      textAnchor: best.anchor,
      bounds: bestBox,
      hasCollision: hadCollision,
      isManual: false,
    };
    obstacles.placedLabelRects.push(bestBox);
  }

  // 2. Place Net Labels (avoiding wires, junctions, components, and other labels!)
  for (const label of cell.labels) {
    const fontSize = label.fontSize ?? 13;
    const metrics = measureLatexExpression(label.name, fontSize);
    const preferredAnchor: 'start' | 'middle' | 'end' =
      label.textAlign === 'left'
        ? 'start'
        : label.textAlign === 'right'
          ? 'end'
          : 'middle';

    if (label.labelOffset) {
      const mx = label.position.x + label.labelOffset.x;
      const my = label.position.y + label.labelOffset.y;
      const box = makeTextBox(
        mx,
        my,
        metrics.width,
        metrics.ascent,
        metrics.descent,
        0,
        preferredAnchor,
      );
      const pen = scoreCandidateBox(box, obstacles, { ignorePoint: label.position });
      netLabels[label.id] = {
        x: mx,
        y: my,
        textAnchor: preferredAnchor,
        bounds: box,
        hasCollision: pen > 0,
        isManual: true,
      };
      if (pen > 0) collisionCount += 1;
      obstacles.placedLabelRects.push(box);
      continue;
    }

    const p = label.position;
    const candidates: Array<{ x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = [
      { x: p.x, y: p.y - 8, anchor: 'middle' }, // Above wire (default)
      { x: p.x + 8, y: p.y + 4, anchor: 'start' }, // Right of vertical wire
      { x: p.x - 8, y: p.y + 4, anchor: 'end' }, // Left of vertical wire
      { x: p.x, y: p.y + 17, anchor: 'middle' }, // Below wire
      { x: p.x + 8, y: p.y - 7, anchor: 'start' }, // Top-right
      { x: p.x - 8, y: p.y - 7, anchor: 'end' }, // Top-left
      { x: p.x + 8, y: p.y + 16, anchor: 'start' }, // Bottom-right
      { x: p.x - 8, y: p.y + 16, anchor: 'end' }, // Bottom-left
    ];

    let best = candidates[0];
    let bestBox = makeTextBox(
      best.x,
      best.y,
      metrics.width,
      metrics.ascent,
      metrics.descent,
      0,
      best.anchor,
    );
    let bestScore = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const box = makeTextBox(
        c.x,
        c.y,
        metrics.width,
        metrics.ascent,
        metrics.descent,
        0,
        c.anchor,
      );
      const rawPen = scoreCandidateBox(box, obstacles, { ignorePoint: p });
      const total = rawPen + i * 3;
      if (total < bestScore) {
        bestScore = total;
        best = c;
        bestBox = box;
        if (rawPen === 0 && i === 0) break;
      }
    }

    const hadCollision = scoreCandidateBox(bestBox, obstacles, { ignorePoint: p }) > 0;
    if (hadCollision) collisionCount += 1;

    netLabels[label.id] = {
      x: best.x,
      y: best.y,
      textAnchor: best.anchor,
      bounds: bestBox,
      hasCollision: hadCollision,
      isManual: false,
    };
    obstacles.placedLabelRects.push(bestBox);
  }

  // 3. Place Optional Pin Names cleanly offset from pin leads (never sitting on wires)
  if (options.showPinNames) {
    const pinFontSize = 9.5;
    for (const inst of cell.instances) {
      const def = getDef(inst.componentId);
      if (!def || def.isAnnotation || def.isSupply || def.isPort) continue;
      const wPins = getInstanceWorldPins(inst, def);
      for (const wp of wPins) {
        const text = wp.label || wp.pinName;
        const m = measureLatexExpression(text, pinFontSize);
        // Position slightly inward along the lead and offset perpendicular to lead axis
        const cands: Array<{ x: number; y: number; anchor: 'start' | 'middle' | 'end' }> =
          wp.direction === 'west'
            ? [
                { x: wp.position.x + 8, y: wp.position.y - 5, anchor: 'start' },
                { x: wp.position.x + 8, y: wp.position.y + 11, anchor: 'start' },
              ]
            : wp.direction === 'east'
              ? [
                  { x: wp.position.x - 8, y: wp.position.y - 5, anchor: 'end' },
                  { x: wp.position.x - 8, y: wp.position.y + 11, anchor: 'end' },
                ]
              : wp.direction === 'north'
                ? [
                    { x: wp.position.x + 6, y: wp.position.y + 11, anchor: 'start' },
                    { x: wp.position.x - 6, y: wp.position.y + 11, anchor: 'end' },
                  ]
                : [
                    { x: wp.position.x + 6, y: wp.position.y - 5, anchor: 'start' },
                    { x: wp.position.x - 6, y: wp.position.y - 5, anchor: 'end' },
                  ];

        let best = cands[0];
        let bestBox = makeTextBox(best.x, best.y, m.width, m.ascent, m.descent, 0, best.anchor);
        let bestPen = Infinity;
        for (let i = 0; i < cands.length; i++) {
          const c = cands[i];
          const box = makeTextBox(c.x, c.y, m.width, m.ascent, m.descent, 0, c.anchor);
          const pen = scoreCandidateBox(box, obstacles, {
            ignoreInstanceId: inst.id,
            ignorePoint: wp.position,
          });
          if (pen + i * 2 < bestPen) {
            bestPen = pen + i * 2;
            best = c;
            bestBox = box;
          }
        }
        pinLabels.push({
          instanceId: inst.id,
          pinName: wp.pinName,
          text,
          x: best.x,
          y: best.y,
          textAnchor: best.anchor,
          bounds: bestBox,
        });
        obstacles.placedLabelRects.push(bestBox);
      }
    }
  }

  return {
    instanceLabels,
    netLabels,
    pinLabels,
    collisionCount,
  };
}
