import {
  Cell,
  ComponentDefinition,
  ComponentInstance,
  Junction,
  PinDirection,
  PinRef,
  Point,
  Wire,
  WireRoutingMode,
} from '../model/types';
import { createId } from '../model/id';
import {
  EPSILON,
  getInstanceWorldPins,
  isPointOnSegment,
  isPointStrictlyOnSegment,
  pointKey,
  pointsEqual,
  projectPointToSegment,
  snapValue,
  WorldPin,
} from '../geometry/geometryEngine';

export type CornerMode = 'horizontal-first' | 'vertical-first';

/** Build a clean 1- or 2-segment orthogonal polyline between start and end. */
export function buildOrthogonalPath(
  start: Point,
  end: Point,
  cornerMode: CornerMode = 'horizontal-first',
): Point[] {
  if (pointsEqual(start, end)) {
    return [{ ...start }];
  }
  if (Math.abs(start.x - end.x) <= EPSILON || Math.abs(start.y - end.y) <= EPSILON) {
    return [{ ...start }, { ...end }];
  }
  const bend: Point =
    cornerMode === 'horizontal-first'
      ? { x: end.x, y: start.y }
      : { x: start.x, y: end.y };
  return [{ ...start }, bend, { ...end }];
}

/** Build a clean 45-degree octilinear polyline between start and end. */
export function buildOctilinearPath(
  start: Point,
  end: Point,
  cornerMode: CornerMode = 'horizontal-first',
): Point[] {
  if (pointsEqual(start, end)) return [{ ...start }];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  // Already horizontal, vertical, or exact 45-degree diagonal
  if (adx <= EPSILON || ady <= EPSILON || Math.abs(adx - ady) <= EPSILON) {
    return [{ ...start }, { ...end }];
  }
  const diag = Math.min(adx, ady);
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);

  if (cornerMode === 'vertical-first') {
    // 45° diagonal first, then orthogonal tail
    const bend: Point = { x: start.x + sx * diag, y: start.y + sy * diag };
    return [{ ...start }, bend, { ...end }];
  }
  // Orthogonal first, then 45° diagonal tail
  const bend: Point =
    adx > ady
      ? { x: end.x - sx * diag, y: start.y }
      : { x: start.x, y: end.y - sy * diag };
  return [{ ...start }, bend, { ...end }];
}

/** Build routed polyline for Orthogonal, Straight Line, or 45° Octilinear mode. */
export function buildRoutedPath(
  start: Point,
  end: Point,
  routingMode: WireRoutingMode = 'orthogonal',
  cornerMode: CornerMode = 'horizontal-first',
): Point[] {
  if (pointsEqual(start, end)) return [{ ...start }];
  if (routingMode === 'straight') {
    return [{ ...start }, { ...end }];
  }
  if (routingMode === 'octilinear') {
    return buildOctilinearPath(start, end, cornerMode);
  }
  return buildOrthogonalPath(start, end, cornerMode);
}

/**
 * Remove consecutive duplicates and redundant collinear intermediate vertices
 * (works for horizontal, vertical, 45°, and arbitrary straight-line wires)
 * while preserving the start and end points.
 */
export function simplifyOrthogonalPolyline(rawPoints: Point[]): Point[] {
  if (rawPoints.length <= 1) return rawPoints.map((p) => ({ ...p }));

  const dedup: Point[] = [{ ...rawPoints[0] }];
  for (let i = 1; i < rawPoints.length; i++) {
    if (!pointsEqual(rawPoints[i], dedup[dedup.length - 1], 0.01)) {
      dedup.push({ ...rawPoints[i] });
    }
  }
  if (dedup.length <= 2) return dedup;

  let changed = true;
  let pts = dedup;
  while (changed && pts.length > 2) {
    changed = false;
    const next: Point[] = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = next[next.length - 1];
      const curr = pts[i];
      const after = pts[i + 1];
      const v1x = curr.x - prev.x;
      const v1y = curr.y - prev.y;
      const v2x = after.x - curr.x;
      const v2y = after.y - curr.y;
      const cross = Math.abs(v1x * v2y - v1y * v2x);
      const scale = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
      if (scale <= 1e-4 || cross / scale <= 1e-3) {
        changed = true;
        continue;
      }
      next.push(curr);
    }
    next.push(pts[pts.length - 1]);
    const cleaned: Point[] = [next[0]];
    for (let i = 1; i < next.length; i++) {
      if (!pointsEqual(next[i], cleaned[cleaned.length - 1], 0.01)) {
        cleaned.push(next[i]);
      } else {
        changed = true;
      }
    }
    pts = cleaned;
  }
  return pts;
}

export interface WireHit {
  wireId: string;
  segmentIndex: number;
  projectedPoint: Point;
  distance: number;
  isEndpoint: boolean;
}

/** Find the closest wire segment to a world point within tolerance. */
export function findWireSegmentAtPoint(
  wires: Wire[],
  point: Point,
  tolerance = 8,
): WireHit | null {
  let best: WireHit | null = null;
  for (const wire of wires) {
    for (let i = 0; i < wire.points.length - 1; i++) {
      const a = wire.points[i];
      const b = wire.points[i + 1];
      const proj = projectPointToSegment(point, a, b);
      if (proj.distance <= tolerance && (!best || proj.distance < best.distance)) {
        const isStart = i === 0 && pointsEqual(proj.point, a, 0.5);
        const isEnd = i === wire.points.length - 2 && pointsEqual(proj.point, b, 0.5);
        best = {
          wireId: wire.id,
          segmentIndex: i,
          projectedPoint: proj.point,
          distance: proj.distance,
          isEndpoint: isStart || isEnd,
        };
      }
    }
  }
  return best;
}

/**
 * Split a wire at a point lying strictly inside one of its segments.
 * Returns [wireA, wireB] anchored to junctionId, or null if splitPoint is not strictly interior.
 */
export function splitWireAtPoint(
  wire: Wire,
  splitPoint: Point,
  junctionId: string,
): [Wire, Wire] | null {
  for (let i = 0; i < wire.points.length - 1; i++) {
    const a = wire.points[i];
    const b = wire.points[i + 1];
    if (isPointStrictlyOnSegment(splitPoint, a, b, 0.5)) {
      const leftPts = simplifyOrthogonalPolyline([
        ...wire.points.slice(0, i + 1),
        { ...splitPoint },
      ]);
      const rightPts = simplifyOrthogonalPolyline([
        { ...splitPoint },
        ...wire.points.slice(i + 1),
      ]);
      const wireA: Wire = {
        id: createId('wire'),
        points: leftPts,
        routingMode: wire.routingMode,
        color: wire.color,
        startPin: wire.startPin ? { ...wire.startPin } : undefined,
        startJunctionId: wire.startJunctionId,
        endJunctionId: junctionId,
      };
      const wireB: Wire = {
        id: createId('wire'),
        points: rightPts,
        routingMode: wire.routingMode,
        color: wire.color,
        startJunctionId: junctionId,
        endPin: wire.endPin ? { ...wire.endPin } : undefined,
        endJunctionId: wire.endJunctionId,
      };
      return [wireA, wireB];
    }
  }
  return null;
}

/** Collect all world pins across all instances in a cell. */
export function getAllCellWorldPins(
  instances: ComponentInstance[],
  getDef: (componentId: string) => ComponentDefinition | undefined,
): WorldPin[] {
  const result: WorldPin[] = [];
  for (const inst of instances) {
    const def = getDef(inst.componentId);
    if (!def) continue;
    result.push(...getInstanceWorldPins(inst, def));
  }
  return result;
}

/**
 * Add a newly drawn orthogonal wire to the cell with explicit topology:
 * - Snaps start/end to exact PinRef if touching a pin.
 * - If start or end taps onto the interior of an existing wire, splits the target
 *   wire and creates an explicit T-Junction!
 * - Intermediate crossings over other wires are NEVER joined!
 */
export function addWireWithTopology(
  cell: Pick<Cell, 'instances' | 'wires' | 'junctions'>,
  rawPoints: Point[],
  getDef: (componentId: string) => ComponentDefinition | undefined,
  routingMode: WireRoutingMode = 'orthogonal',
): { wires: Wire[]; junctions: Junction[]; createdWire: Wire } | null {
  const simplified = simplifyOrthogonalPolyline(rawPoints);
  if (simplified.length < 2) return null;
  if (pointsEqual(simplified[0], simplified[simplified.length - 1], 0.5) && simplified.length === 2) {
    return null;
  }

  let wires = cell.wires.map((w) => ({
    ...w,
    points: w.points.map((p) => ({ ...p })),
  }));
  const junctions = cell.junctions.map((j) => ({
    ...j,
    position: { ...j.position },
  }));

  const worldPins = getAllCellWorldPins(cell.instances, getDef);
  const findPinAt = (pt: Point): PinRef | undefined => {
    const match = worldPins.find((p) => pointsEqual(p.position, pt, 0.5));
    return match ? { instanceId: match.instanceId, pinName: match.pinName } : undefined;
  };

  const ensureJunctionAt = (pt: Point): string => {
    const existing = junctions.find((j) => pointsEqual(j.position, pt, 0.5));
    if (existing) return existing.id;
    const j: Junction = {
      id: createId('junc'),
      position: { ...pt },
      explicit: true,
    };
    junctions.push(j);
    return j.id;
  };

  const attachEndpoint = (
    pt: Point,
  ): { pin?: PinRef; junctionId?: string } => {
    const pin = findPinAt(pt);

    // Check if pt hits strictly inside an existing wire (T-junction tap!)
    let tappedAny = false;
    let junctionId: string | undefined;

    const existingJunc = junctions.find((j) => pointsEqual(j.position, pt, 0.5));
    if (existingJunc) {
      junctionId = existingJunc.id;
    }

    const nextWires: Wire[] = [];
    for (const w of wires) {
      let splitResult: [Wire, Wire] | null = null;
      for (let i = 0; i < w.points.length - 1; i++) {
        if (isPointStrictlyOnSegment(pt, w.points[i], w.points[i + 1], 0.5)) {
          junctionId = junctionId ?? ensureJunctionAt(pt);
          splitResult = splitWireAtPoint(w, pt, junctionId);
          break;
        }
      }
      if (splitResult) {
        tappedAny = true;
        nextWires.push(splitResult[0], splitResult[1]);
      } else {
        nextWires.push(w);
      }
    }
    wires = nextWires;

    // Also if pt lands on an existing wire endpoint AND there are already >= 2 wires ending there
    if (!tappedAny && !junctionId) {
      let endpointMatches = 0;
      for (const w of wires) {
        if (pointsEqual(w.points[0], pt, 0.5) || pointsEqual(w.points[w.points.length - 1], pt, 0.5)) {
          endpointMatches += 1;
        }
      }
      if (endpointMatches >= 2) {
        junctionId = ensureJunctionAt(pt);
        for (const w of wires) {
          if (pointsEqual(w.points[0], pt, 0.5)) w.startJunctionId = junctionId;
          if (pointsEqual(w.points[w.points.length - 1], pt, 0.5)) w.endJunctionId = junctionId;
        }
      }
    }

    return { pin, junctionId };
  };

  const startAttach = attachEndpoint(simplified[0]);
  const endAttach = attachEndpoint(simplified[simplified.length - 1]);

  const createdWire: Wire = {
    id: createId('wire'),
    points: simplified,
    routingMode,
    startPin: startAttach.pin,
    endPin: endAttach.pin,
    startJunctionId: startAttach.junctionId,
    endJunctionId: endAttach.junctionId,
  };

  wires.push(createdWire);
  return { wires, junctions, createdWire };
}

/**
 * Explicitly toggle a Junction at `point`:
 * - If a junction already exists there, removes it and merges back collinear 2-way splits.
 * - Otherwise, creates an explicit junction and splits all wires passing through `point`
 *   (turning a non-connecting 4-way crossing into a connected junction!).
 */
export function toggleJunctionAtPoint(
  cell: Pick<Cell, 'wires' | 'junctions'>,
  point: Point,
  tolerance = 8,
): { wires: Wire[]; junctions: Junction[]; action: 'added' | 'removed' } {
  const existingIdx = cell.junctions.findIndex(
    (j) => Math.hypot(j.position.x - point.x, j.position.y - point.y) <= tolerance,
  );

  let wires = cell.wires.map((w) => ({
    ...w,
    points: w.points.map((p) => ({ ...p })),
  }));
  const junctions = cell.junctions.map((j) => ({
    ...j,
    position: { ...j.position },
  }));

  if (existingIdx >= 0) {
    const removed = junctions.splice(existingIdx, 1)[0];
    // Clear junction references on all incident wires
    for (const w of wires) {
      if (w.startJunctionId === removed.id) w.startJunctionId = undefined;
      if (w.endJunctionId === removed.id) w.endJunctionId = undefined;
    }

    // Attempt to re-merge pairs of collinear wires that only met at the removed junction
    // (e.g. un-joining a 4-way crossing back into 2 independent crossing wires!)
    const incident = wires.filter(
      (w) =>
        pointsEqual(w.points[0], removed.position, 0.5) ||
        pointsEqual(w.points[w.points.length - 1], removed.position, 0.5),
    );
    const mergedIds = new Set<string>();
    const mergedReplacements: Wire[] = [];

    const getApproachDir = (w: Wire): { dx: number; dy: number; atStart: boolean } => {
      const atStart = pointsEqual(w.points[0], removed.position, 0.5);
      const other = atStart ? w.points[1] : w.points[w.points.length - 2];
      const rawDx = other.x - removed.position.x;
      const rawDy = other.y - removed.position.y;
      const len = Math.hypot(rawDx, rawDy) || 1;
      return { dx: rawDx / len, dy: rawDy / len, atStart };
    };

    for (let i = 0; i < incident.length; i++) {
      const a = incident[i];
      if (mergedIds.has(a.id)) continue;
      const dirA = getApproachDir(a);
      for (let j = i + 1; j < incident.length; j++) {
        const b = incident[j];
        if (mergedIds.has(b.id)) continue;
        const dirB = getApproachDir(b);
        // Opposite collinear arms (horizontal, vertical, 45°, or arbitrary angle)
        if (
          Math.abs(dirA.dx + dirB.dx) < 0.02 &&
          Math.abs(dirA.dy + dirB.dy) < 0.02
        ) {
          const ptsA = dirA.atStart ? [...a.points].reverse() : [...a.points];
          const ptsB = dirB.atStart ? [...b.points] : [...b.points].reverse();
          const startPin = dirA.atStart ? a.endPin : a.startPin;
          const startJunctionId = dirA.atStart ? a.endJunctionId : a.startJunctionId;
          const endPin = dirB.atStart ? b.endPin : b.startPin;
          const endJunctionId = dirB.atStart ? b.endJunctionId : b.startJunctionId;
          mergedIds.add(a.id);
          mergedIds.add(b.id);
          mergedReplacements.push({
            id: createId('wire'),
            points: simplifyOrthogonalPolyline([...ptsA, ...ptsB.slice(1)]),
            routingMode: a.routingMode ?? b.routingMode,
            color: a.color ?? b.color,
            startPin,
            endPin,
            startJunctionId,
            endJunctionId,
          });
          break;
        }
      }
    }

    if (mergedIds.size > 0) {
      wires = [...wires.filter((w) => !mergedIds.has(w.id)), ...mergedReplacements];
    }

    return { wires, junctions, action: 'removed' };
  }

  // Adding a new explicit junction at `point`
  const newJunction: Junction = {
    id: createId('junc'),
    position: { ...point },
    explicit: true,
  };
  junctions.push(newJunction);

  const nextWires: Wire[] = [];
  for (const w of wires) {
    let wasSplit = false;
    for (let i = 0; i < w.points.length - 1; i++) {
      if (isPointStrictlyOnSegment(point, w.points[i], w.points[i + 1], 0.5)) {
        const res = splitWireAtPoint(w, point, newJunction.id);
        if (res) {
          nextWires.push(res[0], res[1]);
          wasSplit = true;
          break;
        }
      }
    }
    if (!wasSplit) {
      if (pointsEqual(w.points[0], point, 0.5)) {
        w.startJunctionId = newJunction.id;
      }
      if (pointsEqual(w.points[w.points.length - 1], point, 0.5)) {
        w.endJunctionId = newJunction.id;
      }
      nextWires.push(w);
    }
  }

  return { wires: nextWires, junctions, action: 'added' };
}

/**
 * Rubber-band one endpoint of an orthogonal polyline to `newPos`, preserving
 * strict orthogonality and leaving the opposite endpoint stationary.
 */
export function stretchWireEndpoint(
  rawPoints: Point[],
  isStart: boolean,
  newPos: Point,
  outwardDirection?: PinDirection,
  routingMode: WireRoutingMode = 'orthogonal',
): Point[] {
  const pts = rawPoints.map((p) => ({ ...p }));
  if (pts.length < 2) return pts;

  const endIdx = isStart ? 0 : pts.length - 1;
  const oldPos = pts[endIdx];
  if (pointsEqual(oldPos, newPos, 0.01)) {
    return simplifyOrthogonalPolyline(pts);
  }

  // Straight-line wires simply track the moved endpoint directly
  if (routingMode === 'straight') {
    pts[endIdx] = { ...newPos };
    return simplifyOrthogonalPolyline(pts);
  }

  // Octilinear 45-degree wires re-route the stretched 2-point leg cleanly at 45°
  if (routingMode === 'octilinear' && pts.length === 2) {
    const other = isStart ? pts[1] : pts[0];
    const routed = buildOctilinearPath(newPos, other, 'horizontal-first');
    return simplifyOrthogonalPolyline(isStart ? routed : routed.reverse());
  }

  if (pts.length === 2) {
    const other = isStart ? pts[1] : pts[0];
    if (Math.abs(newPos.x - other.x) <= 0.01 || Math.abs(newPos.y - other.y) <= 0.01) {
      pts[endIdx] = { ...newPos };
      return simplifyOrthogonalPolyline(pts);
    }
    const cornerMode: CornerMode =
      outwardDirection === 'east' || outwardDirection === 'west'
        ? 'horizontal-first'
        : outwardDirection === 'north' || outwardDirection === 'south'
          ? 'vertical-first'
          : 'horizontal-first';
    const routed = buildOrthogonalPath(newPos, other, cornerMode);
    return simplifyOrthogonalPolyline(isStart ? routed : routed.reverse());
  }

  const neighborIdx = isStart ? 1 : pts.length - 2;
  const neighbor = pts[neighborIdx];
  const wasHorizontal = Math.abs(oldPos.y - neighbor.y) <= 0.5;
  const wasVertical = Math.abs(oldPos.x - neighbor.x) <= 0.5;

  pts[endIdx] = { ...newPos };
  if (wasHorizontal) {
    pts[neighborIdx] = { x: neighbor.x, y: newPos.y };
  } else if (wasVertical) {
    pts[neighborIdx] = { x: newPos.x, y: neighbor.y };
  } else if (routingMode === 'octilinear') {
    // Diagonal leg: update directly to maintain clean angled exit
    return simplifyOrthogonalPolyline(pts);
  } else {
    const bend: Point = { x: newPos.x, y: neighbor.y };
    if (isStart) {
      pts.splice(1, 0, bend);
    } else {
      pts.splice(pts.length - 1, 0, bend);
    }
  }

  return simplifyOrthogonalPolyline(pts);
}

/**
 * Update all wires and junctions after a set of component instances are moved,
 * rotated, mirrored, or aligned.
 *
 * - Internal wires (both ends attached to moved instances) translate rigidly when `pureDelta` is provided.
 * - Boundary wires (one end attached to a moved/transformed instance) rubber-band orthogonally!
 */
export function updateWiresForTransformedInstances(
  oldInstances: ComponentInstance[],
  newInstances: ComponentInstance[],
  wires: Wire[],
  junctions: Junction[],
  getDef: (componentId: string) => ComponentDefinition | undefined,
  pureTranslation?: { movedIds: Set<string>; dx: number; dy: number },
): { wires: Wire[]; junctions: Junction[] } {
  const oldPinMap = new Map<string, WorldPin>();
  for (const p of getAllCellWorldPins(oldInstances, getDef)) {
    oldPinMap.set(`${p.instanceId}:${p.pinName}`, p);
  }
  const oldPinByCoord = new Map<string, WorldPin>();
  for (const p of oldPinMap.values()) {
    oldPinByCoord.set(pointKey(p.position), p);
  }

  const newPinMap = new Map<string, WorldPin>();
  for (const p of getAllCellWorldPins(newInstances, getDef)) {
    newPinMap.set(`${p.instanceId}:${p.pinName}`, p);
  }

  const changedPins = new Map<string, { oldPin: WorldPin; newPin: WorldPin }>();
  for (const [key, newPin] of newPinMap.entries()) {
    const oldPin = oldPinMap.get(key);
    if (oldPin && !pointsEqual(oldPin.position, newPin.position, 0.01)) {
      changedPins.set(key, { oldPin, newPin });
    }
  }

  if (changedPins.size === 0) {
    return { wires, junctions };
  }

  // Helper to resolve explicit or coincident pin ref on an endpoint
  const resolveEndPin = (explicit: PinRef | undefined, pt: Point): PinRef | undefined => {
    if (explicit) return explicit;
    const match = oldPinByCoord.get(pointKey(pt));
    return match ? { instanceId: match.instanceId, pinName: match.pinName } : undefined;
  };

  // Identify junctions that belong strictly to a rigid translated group
  const movedJunctionIds = new Set<string>();
  if (pureTranslation) {
    for (const j of junctions) {
      const incident = wires.filter(
        (w) =>
          w.startJunctionId === j.id ||
          w.endJunctionId === j.id ||
          pointsEqual(w.points[0], j.position, 0.5) ||
          pointsEqual(w.points[w.points.length - 1], j.position, 0.5),
      );
      if (
        incident.length > 0 &&
        incident.every((w) => {
          const sp = resolveEndPin(w.startPin, w.points[0]);
          const ep = resolveEndPin(w.endPin, w.points[w.points.length - 1]);
          const startMoved = sp ? pureTranslation.movedIds.has(sp.instanceId) : w.startJunctionId === j.id;
          const endMoved = ep ? pureTranslation.movedIds.has(ep.instanceId) : w.endJunctionId === j.id;
          return startMoved && endMoved;
        })
      ) {
        movedJunctionIds.add(j.id);
      }
    }
  }

  const nextJunctions = junctions.map((j) => {
    if (pureTranslation && movedJunctionIds.has(j.id)) {
      return {
        ...j,
        position: {
          x: j.position.x + pureTranslation.dx,
          y: j.position.y + pureTranslation.dy,
        },
      };
    }
    return { ...j, position: { ...j.position } };
  });

  const nextWires = wires.map((wire) => {
    const startRef = resolveEndPin(wire.startPin, wire.points[0]);
    const endRef = resolveEndPin(wire.endPin, wire.points[wire.points.length - 1]);
    const startKey = startRef ? `${startRef.instanceId}:${startRef.pinName}` : null;
    const endKey = endRef ? `${endRef.instanceId}:${endRef.pinName}` : null;

    const startChange = startKey ? changedPins.get(startKey) : undefined;
    const endChange = endKey ? changedPins.get(endKey) : undefined;

    const startRigid =
      !!pureTranslation &&
      ((startRef && pureTranslation.movedIds.has(startRef.instanceId)) ||
        (wire.startJunctionId !== undefined && movedJunctionIds.has(wire.startJunctionId)));
    const endRigid =
      !!pureTranslation &&
      ((endRef && pureTranslation.movedIds.has(endRef.instanceId)) ||
        (wire.endJunctionId !== undefined && movedJunctionIds.has(wire.endJunctionId)));

    // Both ends translate rigidly by the same delta
    if (pureTranslation && startRigid && endRigid) {
      return {
        ...wire,
        startPin: startRef ?? wire.startPin,
        endPin: endRef ?? wire.endPin,
        points: wire.points.map((p) => ({
          x: p.x + pureTranslation.dx,
          y: p.y + pureTranslation.dy,
        })),
      };
    }

    let pts = wire.points.map((p) => ({ ...p }));
    const wireMode = wire.routingMode ?? 'orthogonal';
    if (startChange) {
      pts = stretchWireEndpoint(
        pts,
        true,
        startChange.newPin.position,
        startChange.newPin.direction,
        wireMode,
      );
    }
    if (endChange) {
      pts = stretchWireEndpoint(
        pts,
        false,
        endChange.newPin.position,
        endChange.newPin.direction,
        wireMode,
      );
    }

    return {
      ...wire,
      startPin: startRef ?? wire.startPin,
      endPin: endRef ?? wire.endPin,
      points: pts,
    };
  });

  return { wires: nextWires, junctions: nextJunctions };
}

/**
 * Drag a single orthogonal wire segment perpendicular to itself.
 * Preserves fixed pin/junction endpoints by inserting clean doglegs when dragging an end segment.
 */
export function dragWireSegment(
  wire: Wire,
  segmentIndex: number,
  targetWorldPoint: Point,
  gridSize: number,
): Wire {
  if (segmentIndex < 0 || segmentIndex >= wire.points.length - 1) return wire;
  const pts = wire.points.map((p) => ({ ...p }));
  const a = pts[segmentIndex];
  const b = pts[segmentIndex + 1];

  const isHoriz = Math.abs(a.y - b.y) <= 0.5;
  const isVert = Math.abs(a.x - b.x) <= 0.5;
  if (!isHoriz && !isVert) return wire;

  const isStartFixed =
    segmentIndex === 0 && (wire.startPin !== undefined || wire.startJunctionId !== undefined);
  const isEndFixed =
    segmentIndex === pts.length - 2 &&
    (wire.endPin !== undefined || wire.endJunctionId !== undefined);

  if (isHoriz) {
    const newY = snapValue(targetWorldPoint.y, gridSize);
    if (Math.abs(newY - a.y) <= 0.01) return wire;

    const updated: Point[] = [];
    for (let i = 0; i < pts.length; i++) {
      if (i === segmentIndex) {
        if (isStartFixed) {
          updated.push({ ...a });
          updated.push({ x: a.x, y: newY });
        } else {
          updated.push({ x: a.x, y: newY });
        }
      } else if (i === segmentIndex + 1) {
        if (isEndFixed) {
          updated.push({ x: b.x, y: newY });
          updated.push({ ...b });
        } else {
          updated.push({ x: b.x, y: newY });
        }
      } else {
        updated.push({ ...pts[i] });
      }
    }
    return { ...wire, points: simplifyOrthogonalPolyline(updated) };
  } else {
    const newX = snapValue(targetWorldPoint.x, gridSize);
    if (Math.abs(newX - a.x) <= 0.01) return wire;

    const updated: Point[] = [];
    for (let i = 0; i < pts.length; i++) {
      if (i === segmentIndex) {
        if (isStartFixed) {
          updated.push({ ...a });
          updated.push({ x: newX, y: a.y });
        } else {
          updated.push({ x: newX, y: a.y });
        }
      } else if (i === segmentIndex + 1) {
        if (isEndFixed) {
          updated.push({ x: newX, y: b.y });
          updated.push({ ...b });
        } else {
          updated.push({ x: newX, y: b.y });
        }
      } else {
        updated.push({ ...pts[i] });
      }
    }
    return { ...wire, points: simplifyOrthogonalPolyline(updated) };
  }
}

/** Check if a point lies on any wire segment (helper for label attachment). */
export function findWireContainingPoint(
  wires: Wire[],
  point: Point,
  tol = 1.0,
): Wire | undefined {
  for (const w of wires) {
    for (let i = 0; i < w.points.length - 1; i++) {
      if (isPointOnSegment(point, w.points[i], w.points[i + 1], tol)) {
        return w;
      }
    }
  }
  return undefined;
}
