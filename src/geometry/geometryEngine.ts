import {
  ComponentDefinition,
  ComponentInstance,
  PinDefinition,
  PinDirection,
  Point,
  Rect,
  Rotation,
  ViewportState,
} from '../model/types';

export const EPSILON = 1e-6;
export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 5.0;

/** Canonical string key for grid-aligned coordinates. */
export function pointKey(p: Point): string {
  const rx = Math.round(p.x * 100) / 100;
  const ry = Math.round(p.y * 100) / 100;
  return `${rx},${ry}`;
}

export function pointsEqual(a: Point, b: Point, tol = EPSILON): boolean {
  return Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function snapValue(value: number, gridSize: number): number {
  if (gridSize <= 0) return value === 0 ? 0 : value;
  const snapped = Math.round(value / gridSize) * gridSize;
  return snapped === 0 ? 0 : snapped;
}

export function snapPoint(p: Point, gridSize: number): Point {
  return {
    x: snapValue(p.x, gridSize),
    y: snapValue(p.y, gridSize),
  };
}

/** Convert client/canvas-local pixel coordinates to schematic world coordinates. */
export function screenToWorld(
  screenX: number,
  screenY: number,
  viewport: ViewportState,
): Point {
  return {
    x: viewport.panX + screenX / viewport.zoom,
    y: viewport.panY + screenY / viewport.zoom,
  };
}

/** Convert schematic world coordinates to canvas-local pixel coordinates. */
export function worldToScreen(
  world: Point,
  viewport: ViewportState,
): Point {
  return {
    x: (world.x - viewport.panX) * viewport.zoom,
    y: (world.y - viewport.panY) * viewport.zoom,
  };
}

/** Zoom viewport keeping the world point under (anchorScreenX, anchorScreenY) stationary. */
export function zoomViewportAtPoint(
  viewport: ViewportState,
  newZoomRaw: number,
  anchorScreenX: number,
  anchorScreenY: number,
): ViewportState {
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoomRaw));
  const worldAnchor = screenToWorld(anchorScreenX, anchorScreenY, viewport);
  return {
    zoom,
    panX: worldAnchor.x - anchorScreenX / zoom,
    panY: worldAnchor.y - anchorScreenY / zoom,
  };
}

/** Normalize any degree increment to 0 | 90 | 180 | 270. */
export function normalizeRotation(deg: number): Rotation {
  const norm = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (norm === 90 || norm === 180 || norm === 270) return norm;
  return 0;
}

/**
 * Rotate clockwise by 90 degrees in screen space.
 * When an instance has an odd number of mirrors (mirrorX XOR mirrorY),
 * flipping the internal angle delta ensures visual rotation stays clockwise!
 */
export function rotateClockwise(
  rotation: Rotation,
  mirrorX: boolean,
  mirrorY: boolean,
): Rotation {
  const flipped = mirrorX !== mirrorY;
  return normalizeRotation(rotation + (flipped ? -90 : 90));
}

/**
 * Transform a local symbol point into world coordinates.
 * Order matches SVG transform attribute:
 *   translate(pos.x, pos.y) scale(mx, my) rotate(rotation)
 * So applied to point p: rotate(p) -> mirror -> translate(pos).
 */
export function localToWorld(
  local: Point,
  position: Point,
  rotation: Rotation,
  mirrorX: boolean,
  mirrorY: boolean,
): Point {
  let rx = local.x;
  let ry = local.y;

  switch (rotation) {
    case 90:
      rx = -local.y;
      ry = local.x;
      break;
    case 180:
      rx = -local.x;
      ry = -local.y;
      break;
    case 270:
      rx = local.y;
      ry = -local.x;
      break;
    case 0:
    default:
      break;
  }

  if (mirrorX) rx = -rx;
  if (mirrorY) ry = -ry;

  const wx = position.x + rx;
  const wy = position.y + ry;
  return {
    x: wx === 0 ? 0 : wx,
    y: wy === 0 ? 0 : wy,
  };
}

/** Inverse transform: world coordinates -> local symbol coordinates. */
export function worldToLocal(
  world: Point,
  position: Point,
  rotation: Rotation,
  mirrorX: boolean,
  mirrorY: boolean,
): Point {
  let dx = world.x - position.x;
  let dy = world.y - position.y;

  if (mirrorX) dx = -dx;
  if (mirrorY) dy = -dy;

  switch (rotation) {
    case 90:
      return { x: dy, y: -dx };
    case 180:
      return { x: -dx, y: -dy };
    case 270:
      return { x: -dy, y: dx };
    case 0:
    default:
      return { x: dx, y: dy };
  }
}

/** Transform a local pin outward direction into world cardinal direction. */
export function transformPinDirection(
  dir: PinDirection,
  rotation: Rotation,
  mirrorX: boolean,
  mirrorY: boolean,
): PinDirection {
  const vec: Point =
    dir === 'east'
      ? { x: 1, y: 0 }
      : dir === 'west'
        ? { x: -1, y: 0 }
        : dir === 'south'
          ? { x: 0, y: 1 }
          : { x: 0, y: -1 };
  const t = localToWorld(vec, { x: 0, y: 0 }, rotation, mirrorX, mirrorY);
  if (t.x > 0.5) return 'east';
  if (t.x < -0.5) return 'west';
  if (t.y > 0.5) return 'south';
  return 'north';
}

export function directionToVector(dir: PinDirection): Point {
  switch (dir) {
    case 'east':
      return { x: 1, y: 0 };
    case 'west':
      return { x: -1, y: 0 };
    case 'south':
      return { x: 0, y: 1 };
    case 'north':
      return { x: 0, y: -1 };
  }
}

export interface WorldPin {
  instanceId: string;
  pinName: string;
  position: Point;
  direction: PinDirection;
  label?: string;
}

/** Resolve active pins for a component definition (respecting parameterized geometry). */
export function resolveDefinitionPins(
  def: ComponentDefinition,
  parameters: Record<string, string>,
): PinDefinition[] {
  if (def.resolveGeometry) {
    return def.resolveGeometry(parameters).pins;
  }
  return def.pins;
}

/** Resolve active local bounding box for a component definition. */
export function resolveDefinitionBounds(
  def: ComponentDefinition,
  parameters: Record<string, string>,
): Rect {
  if (def.resolveGeometry) {
    return def.resolveGeometry(parameters).bounds;
  }
  return def.bounds;
}

/** Compute world-space coordinates and directions for every pin on an instance. */
export function getInstanceWorldPins(
  instance: ComponentInstance,
  def: ComponentDefinition,
): WorldPin[] {
  const pins = resolveDefinitionPins(def, instance.parameters);
  return pins.map((pin) => ({
    instanceId: instance.id,
    pinName: pin.name,
    position: localToWorld(
      pin.position,
      instance.position,
      instance.rotation,
      instance.mirrorX,
      instance.mirrorY,
    ),
    direction: transformPinDirection(
      pin.direction,
      instance.rotation,
      instance.mirrorX,
      instance.mirrorY,
    ),
    label: pin.label,
  }));
}

/** Compute world-space axis-aligned bounding box of a placed instance. */
export function getInstanceWorldBounds(
  instance: ComponentInstance,
  def: ComponentDefinition,
): Rect {
  const b = resolveDefinitionBounds(def, instance.parameters);
  const corners: Point[] = [
    { x: b.x, y: b.y },
    { x: b.x + b.width, y: b.y },
    { x: b.x + b.width, y: b.y + b.height },
    { x: b.x, y: b.y + b.height },
  ].map((c) =>
    localToWorld(
      c,
      instance.position,
      instance.rotation,
      instance.mirrorX,
      instance.mirrorY,
    ),
  );
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/** Build SVG transform string matching localToWorld exactly. */
export function instanceSvgTransform(
  position: Point,
  rotation: Rotation,
  mirrorX: boolean,
  mirrorY: boolean,
): string {
  const parts: string[] = [`translate(${position.x} ${position.y})`];
  if (mirrorX || mirrorY) {
    parts.push(`scale(${mirrorX ? -1 : 1} ${mirrorY ? -1 : 1})`);
  }
  if (rotation !== 0) {
    parts.push(`rotate(${rotation})`);
  }
  return parts.join(' ');
}

/** Distance from point p to line segment [a, b], plus closest point on segment and parameter t in [0,1]. */
export function projectPointToSegment(
  p: Point,
  a: Point,
  b: Point,
): { point: Point; distance: number; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= EPSILON) {
    return { point: { ...a }, distance: distance(p, a), t: 0 };
  }
  const rawT = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  const t = Math.max(0, Math.min(1, rawT));
  const proj = { x: a.x + t * dx, y: a.y + t * dy };
  return { point: proj, distance: distance(p, proj), t };
}

/** True if point p lies strictly in the interior of segment [a, b] (excluding endpoints). */
export function isPointStrictlyOnSegment(
  p: Point,
  a: Point,
  b: Point,
  tol = 0.5,
): boolean {
  if (pointsEqual(p, a, tol) || pointsEqual(p, b, tol)) return false;
  const { distance: dist, t } = projectPointToSegment(p, a, b);
  return dist <= tol && t > EPSILON && t < 1 - EPSILON;
}

/** True if point p lies anywhere on segment [a, b] (including endpoints). */
export function isPointOnSegment(
  p: Point,
  a: Point,
  b: Point,
  tol = 0.5,
): boolean {
  const { distance: dist } = projectPointToSegment(p, a, b);
  return dist <= tol;
}

/**
 * Returns the strict interior crossing point of any two 2D line segments
 * (orthogonal, 45-degree, or arbitrary straight lines), or null if they are
 * parallel, disjoint, or only touch at an endpoint.
 */
export function getGeneralStrictCrossing(
  a1: Point,
  a2: Point,
  b1: Point,
  b2: Point,
  tol = 0.5,
): Point | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) <= 1e-6) return null; // parallel or collinear

  const t = ((b1.x - a1.x) * dby - (b1.y - a1.y) * dbx) / denom;
  const u = ((b1.x - a1.x) * day - (b1.y - a1.y) * dax) / denom;

  const lenA = Math.hypot(dax, day);
  const lenB = Math.hypot(dbx, dby);
  if (lenA <= tol || lenB <= tol) return null;

  const epsA = tol / lenA;
  const epsB = tol / lenB;
  if (t > epsA && t < 1 - epsA && u > epsB && u < 1 - epsB) {
    const cx = a1.x + t * dax;
    const cy = a1.y + t * day;
    return {
      x: Math.round(cx * 100) / 100 === 0 ? 0 : Math.round(cx * 100) / 100,
      y: Math.round(cy * 100) / 100 === 0 ? 0 : Math.round(cy * 100) / 100,
    };
  }
  return null;
}

/**
 * Returns the strict interior crossing point of two orthogonal segments
 * (one horizontal, one vertical), or null if they do not strictly cross.
 * Endpoints touching do NOT count as a crossing.
 */
export function getOrthogonalStrictCrossing(
  a1: Point,
  a2: Point,
  b1: Point,
  b2: Point,
  tol = 0.5,
): Point | null {
  const aHoriz = Math.abs(a1.y - a2.y) <= tol && Math.abs(a1.x - a2.x) > tol;
  const aVert = Math.abs(a1.x - a2.x) <= tol && Math.abs(a1.y - a2.y) > tol;
  const bHoriz = Math.abs(b1.y - b2.y) <= tol && Math.abs(b1.x - b2.x) > tol;
  const bVert = Math.abs(b1.x - b2.x) <= tol && Math.abs(b1.y - b2.y) > tol;

  if (aHoriz && bVert) {
    const minAx = Math.min(a1.x, a2.x);
    const maxAx = Math.max(a1.x, a2.x);
    const minBy = Math.min(b1.y, b2.y);
    const maxBy = Math.max(b1.y, b2.y);
    const cx = b1.x;
    const cy = a1.y;
    if (cx > minAx + tol && cx < maxAx - tol && cy > minBy + tol && cy < maxBy - tol) {
      return { x: cx, y: cy };
    }
  } else if (aVert && bHoriz) {
    const minBx = Math.min(b1.x, b2.x);
    const maxBx = Math.max(b1.x, b2.x);
    const minAy = Math.min(a1.y, a2.y);
    const maxAy = Math.max(a1.y, a2.y);
    const cx = a1.x;
    const cy = b1.y;
    if (cx > minBx + tol && cx < maxBx - tol && cy > minAy + tol && cy < maxAy - tol) {
      return { x: cx, y: cy };
    }
  }
  return null;
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function pointInRect(p: Point, r: Rect): boolean {
  return (
    p.x >= r.x &&
    p.x <= r.x + r.width &&
    p.y >= r.y &&
    p.y <= r.y + r.height
  );
}

export function segmentIntersectsRect(a: Point, b: Point, r: Rect): boolean {
  if (pointInRect(a, r) || pointInRect(b, r)) return true;
  const segRect: Rect = {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
  if (!rectsIntersect(segRect, r)) return false;

  // Orthogonal fast-path + general Liang-Barsky
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const checks: Array<[number, number]> = [
    [-dx, a.x - r.x],
    [dx, r.x + r.width - a.x],
    [-dy, a.y - r.y],
    [dy, r.y + r.height - a.y],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) <= EPSILON) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

export function normalizeRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

export function unionRects(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.width);
    maxY = Math.max(maxY, r.y + r.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Fit viewport to a target world-space bounding rectangle inside a screen canvas of (width x height). */
export function fitViewportToBounds(
  bounds: Rect,
  canvasWidth: number,
  canvasHeight: number,
  paddingPx = 64,
): ViewportState {
  const safeW = Math.max(120, canvasWidth - paddingPx * 2);
  const safeH = Math.max(120, canvasHeight - paddingPx * 2);
  const contentW = Math.max(bounds.width, 80);
  const contentH = Math.max(bounds.height, 80);
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(2.2, Math.min(safeW / contentW, safeH / contentH)),
  );
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  return {
    zoom,
    panX: centerX - canvasWidth / (2 * zoom),
    panY: centerY - canvasHeight / (2 * zoom),
  };
}

/** Find nearest component pin within snapRadius world units. */
export function findNearestPin(
  worldPoint: Point,
  pins: WorldPin[],
  snapRadius = 16,
): WorldPin | null {
  let best: WorldPin | null = null;
  let bestDist = snapRadius;
  for (const pin of pins) {
    const d = distance(worldPoint, pin.position);
    if (d <= bestDist) {
      bestDist = d;
      best = pin;
    }
  }
  return best;
}
