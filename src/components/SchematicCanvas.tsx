import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEditorStore } from '../store/editorStore';
import {
  Cell,
  ComponentInstance,
  Point,
  Rect,
  SelectionItem,
  Wire,
} from '../model/types';
import {
  getComponentDefinition,
  resolveComponentGeometry,
  resolveInstanceSymbolStyle,
} from '../library/symbols';
import {
  findNearestPin,
  getInstanceWorldBounds,
  localToWorld,
  normalizeRect,
  pointInRect,
  pointsEqual,
  rectsIntersect,
  rotateClockwise,
  screenToWorld,
  segmentIntersectsRect,
  snapPoint,
  WorldPin,
  zoomViewportAtPoint,
} from '../geometry/geometryEngine';
import {
  buildRoutedPath,
  findWireSegmentAtPoint,
  getAllCellWorldPins,
} from '../wire/wireEngine';
import { computeAnnotationLayout } from '../layout/annotationLayoutEngine';
import {
  getCanvasThemeColors,
  resolveInstanceColors,
  resolveNetLabelColor,
  resolveWireColor,
} from '../styles/colorThemes';
import { cloneSnapshot } from '../history/historyEngine';
import {
  ArrowUpLeft,
  Eye,
  Grid3x3,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { InstanceGraphic, LatexSvg } from './SymbolGraphic';

interface SchematicCanvasProps {
  canvasSizeRef: React.MutableRefObject<{ width: number; height: number }>;
}

interface SnapTarget {
  point: Point;
  kind: 'pin' | 'wire' | 'crossing' | 'grid';
  pin?: WorldPin;
}

interface InlineEditState {
  targetKind: 'instance-name' | 'instance-text' | 'instance-net' | 'net-label';
  id: string;
  value: string;
  worldPos: Point;
}

const SELECTED_BLUE = '#1D4ED8';
const NET_HIGHLIGHT = '#059669';

function buildWireSvgPath(
  points: Point[],
  crossings: Point[],
  showHops: boolean,
): string {
  if (points.length < 2) return '';
  if (!showHops || crossings.length === 0) {
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  }
  const R = 4.5;
  const cmds: string[] = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const isHoriz = Math.abs(a.y - b.y) <= 0.5 && Math.abs(a.x - b.x) > R * 2.5;
    if (!isHoriz) {
      cmds.push(`L ${b.x} ${b.y}`);
      continue;
    }
    const dir = b.x > a.x ? 1 : -1;
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const hits = crossings
      .filter((c) => Math.abs(c.y - a.y) <= 0.5 && c.x > minX + R + 1 && c.x < maxX - R - 1)
      .sort((u, v) => (u.x - v.x) * dir);
    for (const c of hits) {
      cmds.push(`L ${c.x - dir * R} ${a.y}`);
      cmds.push(`A ${R} ${R} 0 0 ${dir > 0 ? 1 : 0} ${c.x + dir * R} ${a.y}`);
    }
    cmds.push(`L ${b.x} ${b.y}`);
  }
  return cmds.join(' ');
}

export const SchematicCanvas: React.FC<SchematicCanvasProps> = ({ canvasSizeRef }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const [size, setSize] = useState({ width: 1000, height: 700 });

  const project = useEditorStore((s) => s.project);
  const connectivity = useEditorStore((s) => s.connectivity);
  const selection = useEditorStore((s) => s.selection);
  const mode = useEditorStore((s) => s.mode);
  const armedVerb = useEditorStore((s) => s.armedVerb);
  const cellStack = useEditorStore((s) => s.cellStack);
  const cancelNonce = useEditorStore((s) => s.cancelNonce);
  const placingComponentId = useEditorStore((s) => s.placingComponentId);
  const placingRotation = useEditorStore((s) => s.placingRotation);
  const placingMirrorX = useEditorStore((s) => s.placingMirrorX);
  const placingMirrorY = useEditorStore((s) => s.placingMirrorY);
  const placingLabelName = useEditorStore((s) => s.placingLabelName);
  const wireDraft = useEditorStore((s) => s.wireDraft);
  const moveSession = useEditorStore((s) => s.moveSession);
  const copySession = useEditorStore((s) => s.copySession);
  const cursorWorld = useEditorStore((s) => s.cursorWorld);
  const highlightedNetId = useEditorStore((s) => s.highlightedNetId);

  const cell =
    project.cells.find((c) => c.id === project.activeCellId) ?? project.cells[0];
  const vp = cell.viewport;
  const gridSize = cell.page.gridSize;
  const settings = project.settings;
  const pubMode = settings.publicationMode;

  const canvasColors = useMemo(
    () => getCanvasThemeColors(settings.canvasTheme, pubMode),
    [settings.canvasTheme, pubMode],
  );

  // Local transient drag & inline edit states
  const [marquee, setMarquee] = useState<{ start: Point; end: Point } | null>(null);
  const [panState, setPanState] = useState<{
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const [directDrag, setDirectDrag] = useState<{
    startWorld: Point;
    baseCell: Cell;
    items: SelectionItem[];
    moved: boolean;
  } | null>(null);
  const [wireSegDrag, setWireSegDrag] = useState<{
    wireId: string;
    segmentIndex: number;
    baseCell: Cell;
    moved: boolean;
  } | null>(null);
  const [labelDrag, setLabelDrag] = useState<{
    kind: 'instance' | 'label';
    id: string;
    startWorld: Point;
    initialOffset: Point;
    currentOffset: Point;
    moved: boolean;
  } | null>(null);
  const [inlineEdit, setInlineEdit] = useState<InlineEditState | null>(null);
  // Guards against double commit (Enter commits, then the input's blur fires on unmount)
  const inlineCommittedRef = useRef(false);
  const [spacePressed, setSpacePressed] = useState(false);

  // Keep refs to active transient drags so Escape cancellation restores cleanly without stale closures
  const directDragRef = useRef(directDrag);
  directDragRef.current = directDrag;
  const wireSegDragRef = useRef(wireSegDrag);
  wireSegDragRef.current = wireSegDrag;

  // Bulletproof Escape cancellation: abort EVERY local drag / marquee / pan / inline edit cleanly!
  useEffect(() => {
    if (cancelNonce === 0) return;
    if (directDragRef.current) {
      if (directDragRef.current.moved) {
        useEditorStore.getState().restoreTransientCell(directDragRef.current.baseCell);
      }
      setDirectDrag(null);
    }
    if (wireSegDragRef.current) {
      if (wireSegDragRef.current.moved) {
        useEditorStore.getState().restoreTransientCell(wireSegDragRef.current.baseCell);
      }
      setWireSegDrag(null);
    }
    setLabelDrag(null);
    setMarquee(null);
    setPanState(null);
    setInlineEdit(null);
  }, [cancelNonce]);

  useEffect(() => {
    if (inlineEdit) {
      inlineCommittedRef.current = false;
      const t = setTimeout(() => {
        inlineInputRef.current?.focus();
        inlineInputRef.current?.select();
      }, 15);
      return () => clearTimeout(t);
    }
  }, [inlineEdit]);

  // Track container dimensions cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
        canvasSizeRef.current = { width: rect.width, height: rect.height };
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasSizeRef]);

  // Track Spacebar for draw.io-style Space+Drag pan (when NOT in wire mode)
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && useEditorStore.getState().mode === 'select') {
        const target = e.target as HTMLElement | null;
        if (!target || (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA')) {
          setSpacePressed(true);
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // Derived pin, layout & selection lookup sets
  const allWorldPins = useMemo(
    () => getAllCellWorldPins(cell.instances, getComponentDefinition),
    [cell.instances],
  );

  // Apply transient labelDrag preview offset smoothly before committing on pointer up
  const effectiveCellForLayout = useMemo(() => {
    if (!labelDrag || !labelDrag.moved) return cell;
    if (labelDrag.kind === 'instance') {
      return {
        ...cell,
        instances: cell.instances.map((i) =>
          i.id === labelDrag.id ? { ...i, labelOffset: labelDrag.currentOffset } : i,
        ),
      };
    }
    return {
      ...cell,
      labels: cell.labels.map((l) =>
        l.id === labelDrag.id ? { ...l, labelOffset: labelDrag.currentOffset } : l,
      ),
    };
  }, [cell, labelDrag]);

  const annotationLayout = useMemo(
    () =>
      computeAnnotationLayout(effectiveCellForLayout, connectivity, getComponentDefinition, {
        displayMode: settings.displayMode,
        showPinNames: settings.showPinNames,
      }),
    [effectiveCellForLayout, connectivity, settings.displayMode, settings.showPinNames],
  );

  const selectedSet = useMemo(() => {
    const set = new Set<string>();
    for (const s of selection) set.add(`${s.kind}:${s.id}`);
    return set;
  }, [selection]);

  const connectedPins = useMemo(() => {
    const set = new Set<string>();
    for (const net of connectivity.nets) {
      if (net.wireIds.length > 0 || net.pinRefs.length > 1 || net.labelIds.length > 0 || net.isNamed) {
        for (const pr of net.pinRefs) {
          set.add(`${pr.instanceId}:${pr.pinName}`);
        }
      }
    }
    return set;
  }, [connectivity]);

  // Identify dangling wire endpoints (for distinct visual grammar in edit mode)
  const danglingWireEndpoints = useMemo(() => {
    if (pubMode || !settings.showPinMarkers) return [];
    const endpointCounts = new Map<string, { pt: Point; count: number }>();
    const ptKey = (p: Point) => `${Math.round(p.x * 2)},${Math.round(p.y * 2)}`;
    for (const w of cell.wires) {
      if (w.points.length < 2) continue;
      for (const ep of [w.points[0], w.points[w.points.length - 1]]) {
        const k = ptKey(ep);
        const cur = endpointCounts.get(k);
        if (cur) cur.count += 1;
        else endpointCounts.set(k, { pt: ep, count: 1 });
      }
    }
    const out: Point[] = [];
    for (const { pt, count } of endpointCounts.values()) {
      if (count > 1) continue;
      const onPin = allWorldPins.some((p) => pointsEqual(p.position, pt, 1.5));
      if (onPin) continue;
      const onJunction = connectivity.junctionDotPoints.some((j) => pointsEqual(j, pt, 1.5));
      if (onJunction) continue;
      const onLabel = cell.labels.some((l) => pointsEqual(l.position, pt, 1.5));
      if (onLabel) continue;
      out.push(pt);
    }
    return out;
  }, [pubMode, settings.showPinMarkers, cell.wires, cell.labels, allWorldPins, connectivity.junctionDotPoints]);

  const highlightedNet = useMemo(
    () => (highlightedNetId ? connectivity.nets.find((n) => n.id === highlightedNetId) : undefined),
    [connectivity, highlightedNetId],
  );

  const highlightedWireIds = useMemo(
    () => new Set(highlightedNet?.wireIds ?? []),
    [highlightedNet],
  );

  const highlightedPinKeys = useMemo(() => {
    const s = new Set<string>();
    for (const pr of highlightedNet?.pinRefs ?? []) {
      s.add(`${pr.instanceId}:${pr.pinName}`);
    }
    return s;
  }, [highlightedNet]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return screenToWorld(clientX - rect.left, clientY - rect.top, vp);
    },
    [vp],
  );

  const computeSnapTarget = useCallback(
    (rawWorld: Point): SnapTarget => {
      if (mode === 'wire') {
        const nearestPin = findNearestPin(rawWorld, allWorldPins, 15 / Math.sqrt(vp.zoom));
        if (nearestPin) {
          return { point: nearestPin.position, kind: 'pin', pin: nearestPin };
        }
        const wireHit = findWireSegmentAtPoint(cell.wires, rawWorld, 10 / Math.sqrt(vp.zoom));
        if (wireHit) {
          const snappedProj = cell.page.snapToGrid
            ? snapPoint(wireHit.projectedPoint, gridSize)
            : wireHit.projectedPoint;
          return { point: snappedProj, kind: 'wire' };
        }
      }
      if (mode === 'place-junction') {
        for (const c of connectivity.crossings) {
          if (Math.hypot(c.x - rawWorld.x, c.y - rawWorld.y) <= 14) {
            return { point: c, kind: 'crossing' };
          }
        }
      }
      return {
        point: cell.page.snapToGrid ? snapPoint(rawWorld, gridSize) : rawWorld,
        kind: 'grid',
      };
    },
    [mode, allWorldPins, vp.zoom, cell.wires, cell.page.snapToGrid, gridSize, connectivity.crossings],
  );

  const snapTarget = useMemo(
    () => computeSnapTarget(cursorWorld),
    [computeSnapTarget, cursorWorld],
  );

  // Wheel zoom anchored at pointer
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextVp = zoomViewportAtPoint(
        vp,
        vp.zoom * factor,
        e.clientX - rect.left,
        e.clientY - rect.top,
      );
      useEditorStore.getState().setViewport(nextVp);
    },
    [vp],
  );

  const commitInlineEdit = useCallback(() => {
    if (!inlineEdit || inlineCommittedRef.current) return;
    inlineCommittedRef.current = true;
    const store = useEditorStore.getState();
    const val = inlineEdit.value.trim();
    // Skip no-op commits so they do not create empty undo steps
    const currentValue = (() => {
      if (inlineEdit.targetKind === 'net-label') {
        return cell.labels.find((l) => l.id === inlineEdit.id)?.name ?? '';
      }
      const inst = cell.instances.find((i) => i.id === inlineEdit.id);
      if (!inst) return '';
      if (inlineEdit.targetKind === 'instance-name') return inst.name;
      if (inlineEdit.targetKind === 'instance-text') return inst.parameters.text ?? '';
      return inst.parameters.netName ?? inst.name;
    })();
    if (val && val !== currentValue) {
      if (inlineEdit.targetKind === 'net-label') {
        store.updateLabelProperties(inlineEdit.id, { name: val });
      } else if (inlineEdit.targetKind === 'instance-name') {
        store.updateInstanceProperties(inlineEdit.id, { name: val });
      } else if (inlineEdit.targetKind === 'instance-text') {
        const inst = cell.instances.find((i) => i.id === inlineEdit.id);
        if (inst) {
          store.updateInstanceProperties(inlineEdit.id, {
            parameters: { ...inst.parameters, text: val },
          });
        }
      } else if (inlineEdit.targetKind === 'instance-net') {
        const inst = cell.instances.find((i) => i.id === inlineEdit.id);
        if (inst) {
          store.updateInstanceProperties(inlineEdit.id, {
            parameters: { ...inst.parameters, netName: val },
          });
        }
      }
    }
    setInlineEdit(null);
  }, [inlineEdit, cell.instances, cell.labels]);

  const handleBackgroundPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (inlineEdit) {
      commitInlineEdit();
    }

    const store = useEditorStore.getState();

    // Middle-button or Space+Left pan
    if (e.button === 1 || (e.button === 0 && spacePressed)) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setPanState({
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: vp.panX,
        startPanY: vp.panY,
      });
      return;
    }

    // Right-click finishes wire or cancels active modal cleanly
    if (e.button === 2) {
      e.preventDefault();
      if (store.mode === 'wire' && store.wireDraft.length >= 2) {
        store.finishWireDraft();
      } else {
        store.cancelCurrentCommand();
      }
      return;
    }

    if (e.button !== 0) return;

    const rawWorld = clientToWorld(e.clientX, e.clientY);
    const snap = computeSnapTarget(rawWorld);

    if (mode === 'place-instance') {
      store.placeInstanceAt(snap.point);
      return;
    }
    if (mode === 'place-label') {
      store.placeLabelAt(snap.point);
      return;
    }
    if (mode === 'place-junction') {
      store.toggleJunctionAt(snap.point);
      return;
    }
    if (mode === 'wire') {
      const autoFinish =
        store.wireDraft.length > 0 && (snap.kind === 'pin' || snap.kind === 'wire');
      store.addWirePoint(snap.point, autoFinish);
      return;
    }
    if (mode === 'move' && moveSession) {
      const dx = snap.point.x - moveSession.anchorWorld.x;
      const dy = snap.point.y - moveSession.anchorWorld.y;
      store.commitMoveDelta(moveSession.items, dx, dy, moveSession.originCell);
      return;
    }
    if (mode === 'copy' && copySession) {
      store.stampCopyAt(snap.point);
      return;
    }

    if (mode === 'select' && !armedVerb) {
      if (!e.shiftKey) {
        store.clearSelection();
      }
      store.setHighlightedNetId(null);
      e.currentTarget.setPointerCapture(e.pointerId);
      setMarquee({ start: rawWorld, end: rawWorld });
    }
  };

  const handleEntityPointerDown = (
    item: SelectionItem,
    e: React.PointerEvent<SVGElement>,
    wireSegIndex?: number,
  ) => {
    if (
      e.button !== 0 ||
      spacePressed ||
      mode === 'wire' ||
      mode === 'place-instance' ||
      mode === 'place-label' ||
      mode === 'place-junction' ||
      (mode === 'move' && moveSession !== null) ||
      (mode === 'copy' && copySession !== null)
    ) {
      return;
    }

    e.stopPropagation();
    const store = useEditorStore.getState();
    const rawWorld = clientToWorld(e.clientX, e.clientY);
    const snapped = cell.page.snapToGrid ? snapPoint(rawWorld, gridSize) : rawWorld;

    if (mode === 'move' && armedVerb === 'move') {
      store.startMoveSessionWith([item], snapped);
      return;
    }
    if (mode === 'copy' && armedVerb === 'copy') {
      store.startCopySessionWith([item], snapped);
      return;
    }
    if (armedVerb === 'rotate') {
      store.rotateItemDirectly(item);
      return;
    }
    if (armedVerb === 'delete') {
      store.deleteItemDirectly(item);
      return;
    }

    const isAlreadySelected = selectedSet.has(`${item.kind}:${item.id}`);
    if (e.shiftKey) {
      store.toggleSelectionItem(item);
      return;
    }

    const activeSelection = isAlreadySelected ? selection : [item];
    if (!isAlreadySelected) {
      store.setSelection([item]);
    }

    if (item.kind === 'wire' && wireSegIndex !== undefined && activeSelection.length === 1) {
      setWireSegDrag({
        wireId: item.id,
        segmentIndex: wireSegIndex,
        baseCell: cloneSnapshot(cell),
        moved: false,
      });
      return;
    }

    setDirectDrag({
      startWorld: snapped,
      baseCell: cloneSnapshot(cell),
      items: activeSelection,
      moved: false,
    });
  };

  const startManualLabelDrag = (
    kind: 'instance' | 'label',
    id: string,
    e: React.PointerEvent<SVGGElement>,
  ) => {
    if (e.button !== 0 || mode !== 'select' || armedVerb || spacePressed || pubMode) return;
    e.stopPropagation();
    const rawWorld = clientToWorld(e.clientX, e.clientY);
    let initOffset: Point = { x: 0, y: 0 };
    if (kind === 'instance') {
      const inst = cell.instances.find((i) => i.id === id);
      if (!inst) return;
      const def = getComponentDefinition(inst.componentId);
      if (!def) return;
      const geo = resolveComponentGeometry(def, inst.parameters);
      const baseAnchor = localToWorld(
        geo.labelAnchor,
        inst.position,
        inst.rotation,
        inst.mirrorX,
        inst.mirrorY,
      );
      const placed = annotationLayout.instanceLabels[id];
      initOffset = inst.labelOffset
        ? { ...inst.labelOffset }
        : placed
          ? { x: placed.x - baseAnchor.x, y: placed.y - baseAnchor.y }
          : { x: 0, y: 0 };
      useEditorStore.getState().setSelection([{ kind: 'instance', id }]);
    } else {
      const lbl = cell.labels.find((l) => l.id === id);
      if (!lbl) return;
      const placed = annotationLayout.netLabels[id];
      initOffset = lbl.labelOffset
        ? { ...lbl.labelOffset }
        : placed
          ? { x: placed.x - lbl.position.x, y: placed.y - lbl.position.y }
          : { x: 0, y: -8 };
      useEditorStore.getState().setSelection([{ kind: 'label', id }]);
    }

    setLabelDrag({
      kind,
      id,
      startWorld: rawWorld,
      initialOffset: initOffset,
      currentOffset: initOffset,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const store = useEditorStore.getState();

    if (panState) {
      const dxPx = e.clientX - panState.startClientX;
      const dyPx = e.clientY - panState.startClientY;
      store.setViewport({
        zoom: vp.zoom,
        panX: panState.startPanX - dxPx / vp.zoom,
        panY: panState.startPanY - dyPx / vp.zoom,
      });
      return;
    }

    const rawWorld = clientToWorld(e.clientX, e.clientY);
    store.setCursorWorld(rawWorld);

    if (labelDrag) {
      const dx = Math.round(rawWorld.x - labelDrag.startWorld.x);
      const dy = Math.round(rawWorld.y - labelDrag.startWorld.y);
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2 || labelDrag.moved) {
        setLabelDrag({
          ...labelDrag,
          moved: true,
          currentOffset: {
            x: Math.round(labelDrag.initialOffset.x + dx),
            y: Math.round(labelDrag.initialOffset.y + dy),
          },
        });
      }
      return;
    }

    if (marquee) {
      setMarquee({ ...marquee, end: rawWorld });
      return;
    }

    if (wireSegDrag) {
      store.previewWireSegmentDrag(
        wireSegDrag.wireId,
        wireSegDrag.segmentIndex,
        rawWorld,
        wireSegDrag.baseCell,
      );
      if (!wireSegDrag.moved) setWireSegDrag({ ...wireSegDrag, moved: true });
      return;
    }

    if (directDrag) {
      const snapped = cell.page.snapToGrid ? snapPoint(rawWorld, gridSize) : rawWorld;
      const dx = snapped.x - directDrag.startWorld.x;
      const dy = snapped.y - directDrag.startWorld.y;
      if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
        store.previewMoveDelta(directDrag.items, dx, dy, directDrag.baseCell);
        if (!directDrag.moved) setDirectDrag({ ...directDrag, moved: true });
      }
      return;
    }

    if (mode === 'move' && moveSession) {
      const snapped = cell.page.snapToGrid ? snapPoint(rawWorld, gridSize) : rawWorld;
      const dx = snapped.x - moveSession.anchorWorld.x;
      const dy = snapped.y - moveSession.anchorWorld.y;
      store.previewMoveDelta(moveSession.items, dx, dy, moveSession.originCell);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const store = useEditorStore.getState();

    if (panState) {
      setPanState(null);
      return;
    }

    if (labelDrag) {
      if (labelDrag.moved) {
        if (labelDrag.kind === 'instance') {
          store.updateInstanceProperties(labelDrag.id, {
            labelOffset: labelDrag.currentOffset,
          });
        } else {
          store.updateLabelProperties(labelDrag.id, {
            labelOffset: labelDrag.currentOffset,
          });
        }
      }
      setLabelDrag(null);
      return;
    }

    if (marquee) {
      const box: Rect = normalizeRect(marquee.start, marquee.end);
      setMarquee(null);
      if (box.width > 3 || box.height > 3) {
        const hitItems: SelectionItem[] = [];
        for (const inst of cell.instances) {
          const def = getComponentDefinition(inst.componentId);
          if (!def) continue;
          if (rectsIntersect(getInstanceWorldBounds(inst, def), box)) {
            hitItems.push({ kind: 'instance', id: inst.id });
          }
        }
        for (const w of cell.wires) {
          for (let i = 0; i < w.points.length - 1; i++) {
            if (segmentIntersectsRect(w.points[i], w.points[i + 1], box)) {
              hitItems.push({ kind: 'wire', id: w.id });
              break;
            }
          }
        }
        for (const j of cell.junctions) {
          if (pointInRect(j.position, box)) {
            hitItems.push({ kind: 'junction', id: j.id });
          }
        }
        for (const l of cell.labels) {
          if (pointInRect(l.position, box)) {
            hitItems.push({ kind: 'label', id: l.id });
          }
        }
        if (e.shiftKey) {
          const merged = [...selection];
          for (const item of hitItems) {
            if (!merged.some((m) => m.kind === item.kind && m.id === item.id)) {
              merged.push(item);
            }
          }
          store.setSelection(merged);
        } else {
          store.setSelection(hitItems);
        }
      }
      return;
    }

    if (wireSegDrag) {
      const rawWorld = clientToWorld(e.clientX, e.clientY);
      if (wireSegDrag.moved) {
        store.commitWireSegmentDrag(
          wireSegDrag.wireId,
          wireSegDrag.segmentIndex,
          rawWorld,
          wireSegDrag.baseCell,
        );
      }
      setWireSegDrag(null);
      return;
    }

    if (directDrag) {
      const rawWorld = clientToWorld(e.clientX, e.clientY);
      const snapped = cell.page.snapToGrid ? snapPoint(rawWorld, gridSize) : rawWorld;
      const dx = snapped.x - directDrag.startWorld.x;
      const dy = snapped.y - directDrag.startWorld.y;
      if (directDrag.moved && (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01)) {
        store.commitMoveDelta(directDrag.items, dx, dy, directDrag.baseCell);
      }
      setDirectDrag(null);
    }
  };

  const handleDoubleClick = () => {
    const store = useEditorStore.getState();
    if (store.mode === 'wire' && store.wireDraft.length >= 2) {
      store.finishWireDraft();
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('application/x-analog-component')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const compId = e.dataTransfer.getData('application/x-analog-component');
    if (!compId) return;
    e.preventDefault();
    const rawWorld = clientToWorld(e.clientX, e.clientY);
    const snapped = cell.page.snapToGrid ? snapPoint(rawWorld, gridSize) : rawWorld;
    const store = useEditorStore.getState();
    if (compId === '__net_label__') {
      store.startPlaceLabel();
      store.placeLabelAt(snapped);
      store.setMode('select');
    } else {
      store.startPlaceInstance(compId);
      store.placeInstanceAt(snapped);
      store.setMode('select');
    }
  };

  // Preview ghost component during Place Instance mode
  const placingGhostInstance: ComponentInstance | null = useMemo(() => {
    if (mode !== 'place-instance' || !placingComponentId) return null;
    const def = getComponentDefinition(placingComponentId);
    if (!def) return null;
    return {
      id: '__ghost__',
      name: `${def.referencePrefix}?`,
      componentId: def.id,
      position: snapTarget.point,
      rotation: placingRotation,
      mirrorX: placingMirrorX,
      mirrorY: placingMirrorY,
      parameters: { ...def.defaultParameters },
      customParameters: [],
    };
  }, [
    mode,
    placingComponentId,
    snapTarget.point,
    placingRotation,
    placingMirrorX,
    placingMirrorY,
  ]);

  // Live routed wire preview (Orthogonal 90° / Octilinear 45° / Straight)
  const wirePreviewPoints = useMemo(() => {
    if (mode !== 'wire' || wireDraft.length === 0) return [];
    const last = wireDraft[wireDraft.length - 1];
    const nextLeg = buildRoutedPath(
      last,
      snapTarget.point,
      settings.wireRoutingMode,
      settings.wireCornerMode,
    );
    return [...wireDraft, ...nextLeg.slice(1)];
  }, [mode, wireDraft, snapTarget.point, settings.wireRoutingMode, settings.wireCornerMode]);

  const routingModeLabel =
    settings.wireRoutingMode === 'orthogonal'
      ? 'Orthogonal 90°'
      : settings.wireRoutingMode === 'octilinear'
        ? '45° Octilinear'
        : 'Straight Line';

  const commandBanner = useMemo(() => {
    if (pubMode) return null;
    if (mode === 'wire') {
      return wireDraft.length === 0
        ? `WIRE (W) [${routingModeLabel}] — Click pin, wire, or grid to start · Shift+W: mode · Space: flip corner · Esc: exit`
        : `WIRE (W) [${routingModeLabel}] — Click to add vertex, click pin/wire or double-click to finish · Backspace: undo · Shift+W: mode · Esc: cancel`;
    }
    if (mode === 'place-instance' && placingComponentId) {
      const def = getComponentDefinition(placingComponentId);
      return `INSTANCE (I): ${def?.displayName ?? placingComponentId} — Click to place · R: rotate · Shift+R/V: flip · Esc: cancel`;
    }
    if (mode === 'place-label') {
      return `NET LABEL (L): "${placingLabelName}" (LaTeX supported) — Click wire or pin · R: rotate · Esc: cancel`;
    }
    if (mode === 'place-junction') {
      return 'JUNCTION (J) — Click a wire crossing to connect or click an existing junction to remove · Esc: exit';
    }
    if (mode === 'move') {
      return moveSession
        ? 'MOVE (M) — Click destination to place (wires update automatically) · Esc: cancel & restore'
        : 'MOVE (M) — Click an object on the canvas to pick up and move · Esc: cancel';
    }
    if (mode === 'copy') {
      return copySession
        ? 'COPY (C) — Click to stamp copy · R: rotate · Shift+R/V: flip · Esc: finish'
        : 'COPY (C) — Click an object on the canvas to copy · Esc: cancel';
    }
    if (armedVerb === 'rotate') {
      return 'ROTATE (R) — Click any component to rotate 90° clockwise · Esc: exit';
    }
    return null;
  }, [
    pubMode,
    mode,
    wireDraft.length,
    routingModeLabel,
    placingComponentId,
    placingLabelName,
    moveSession,
    copySession,
    armedVerb,
  ]);

  const viewBox = `${vp.panX} ${vp.panY} ${size.width / vp.zoom} ${size.height / vp.zoom}`;
  const majorGrid = gridSize * 5;
  const cursorStyle = panState
    ? 'grabbing'
    : spacePressed
      ? 'grab'
      : mode === 'wire' || mode === 'place-instance' || mode === 'place-label' || mode === 'place-junction'
        ? 'crosshair'
        : mode === 'move' || mode === 'copy'
          ? 'move'
          : 'default';

  const netNameById = useMemo(
    () => new Map(connectivity.nets.map((n) => [n.id, n.name])),
    [connectivity],
  );

  // Screen position for floating inline LaTeX editor
  const inlineScreenPos = useMemo(() => {
    if (!inlineEdit) return null;
    const sx = (inlineEdit.worldPos.x - vp.panX) * vp.zoom;
    const sy = (inlineEdit.worldPos.y - vp.panY) * vp.zoom;
    return {
      left: Math.max(12, Math.min(size.width - 230, sx - 90)),
      top: Math.max(12, Math.min(size.height - 96, sy - 46)),
    };
  }, [inlineEdit, vp.panX, vp.panY, vp.zoom, size.width, size.height]);

  const hasPageSheet = cell.page.preset !== 'free';

  return (
    <div
      ref={containerRef}
      className={`canvas-container ${canvasColors.isDark ? 'dark-canvas' : ''} ${pubMode ? 'publication-mode' : ''}`}
      style={{ background: canvasColors.background }}
      onWheel={handleWheel}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Hierarchy Breadcrumb Bar when editing a subcircuit cell */}
      {cellStack.length > 0 && !pubMode && (
        <div className="hierarchy-bar" role="navigation" aria-label="Cell Hierarchy">
          <button
            type="button"
            className="hier-back-btn"
            onClick={() => useEditorStore.getState().returnToParentCell()}
            title="Return to parent schematic (Shift+E)"
          >
            <ArrowUpLeft size={13} />
            <span>Return (Shift+E)</span>
          </button>
          <div className="hier-crumbs">
            {cellStack.map((cid) => {
              const parentCell = project.cells.find((c) => c.id === cid);
              return (
                <React.Fragment key={cid}>
                  <button
                    type="button"
                    className="hier-crumb-link"
                    onClick={() => useEditorStore.getState().switchToCell(cid)}
                  >
                    {parentCell?.name ?? cid}
                  </button>
                  <span className="hier-sep">›</span>
                </React.Fragment>
              );
            })}
            <span className="hier-crumb-current">{cell.name}</span>
          </div>
        </div>
      )}

      {/* Publication Mode unobtrusive exit pill */}
      {pubMode && (
        <button
          type="button"
          className="pub-mode-pill"
          onClick={() => useEditorStore.getState().togglePublicationMode()}
          title="Exit Publication Mode (Shift+P or Esc)"
        >
          <Eye size={13} />
          <span>
            Publication Mode {settings.publicationMonochrome ? '(B&W)' : '(Color)'} — Click or Esc to exit
          </span>
        </button>
      )}

      {commandBanner && (
        <div className="command-banner" role="status" aria-live="polite">
          <span>{commandBanner}</span>
          {mode === 'place-label' && (
            <input
              type="text"
              className="banner-label-input"
              value={placingLabelName}
              onChange={(e) => useEditorStore.getState().setPlacingLabelName(e.target.value)}
              aria-label="Net label name"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      )}

      <svg
        className="schematic-svg"
        width={size.width}
        height={size.height}
        viewBox={viewBox}
        style={{ cursor: cursorStyle }}
        onPointerDown={handleBackgroundPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
      >
        <defs>
          <pattern
            id="sch-grid-minor"
            width={gridSize}
            height={gridSize}
            patternUnits="userSpaceOnUse"
          >
            <circle cx={0} cy={0} r={0.85} fill={canvasColors.minorGrid} />
          </pattern>
          <pattern
            id="sch-grid-major"
            width={majorGrid}
            height={majorGrid}
            patternUnits="userSpaceOnUse"
          >
            <rect width={majorGrid} height={majorGrid} fill="url(#sch-grid-minor)" />
            <circle cx={0} cy={0} r={1.35} fill={canvasColors.majorGrid} />
          </pattern>
        </defs>

        {/* Drawing Page Preset Sheet (A4 / A3 / Letter / Custom) */}
        {hasPageSheet && (
          <g id="canvas-page-sheet" pointerEvents="none">
            <rect
              x={0}
              y={0}
              width={cell.page.width}
              height={cell.page.height}
              fill={canvasColors.sheetFill}
              stroke={canvasColors.sheetBorder}
              strokeWidth={1.5 / vp.zoom}
            />
            {!pubMode && (
              <text
                x={cell.page.width - 8}
                y={-8}
                fill={canvasColors.subtleInk}
                fontSize={11 / Math.min(1.4, Math.max(0.65, vp.zoom))}
                textAnchor="end"
                fontFamily="system-ui, sans-serif"
              >
                {cell.page.preset.toUpperCase()} {cell.page.orientation} ·{' '}
                {cell.page.physicalWidthMm}×{cell.page.physicalHeightMm} mm
              </text>
            )}
          </g>
        )}

        {/* Drafting Grid Background (hidden in Publication Mode) */}
        {cell.page.showGrid && !pubMode && (
          <rect
            x={hasPageSheet ? 0 : vp.panX - majorGrid * 2}
            y={hasPageSheet ? 0 : vp.panY - majorGrid * 2}
            width={hasPageSheet ? cell.page.width : size.width / vp.zoom + majorGrid * 4}
            height={hasPageSheet ? cell.page.height : size.height / vp.zoom + majorGrid * 4}
            fill="url(#sch-grid-major)"
            pointerEvents="none"
          />
        )}

        {/* Origin subtle crosshair */}
        {cell.page.showGrid && !pubMode && !hasPageSheet && (
          <g pointerEvents="none" opacity={0.35}>
            <line x1={-12} y1={0} x2={12} y2={0} stroke={canvasColors.originCross} strokeWidth={1} />
            <line x1={0} y1={-12} x2={0} y2={12} stroke={canvasColors.originCross} strokeWidth={1} />
          </g>
        )}

        {/* Layer 1: Wires */}
        <g id="canvas-wires">
          {cell.wires.map((wire: Wire) => {
            if (wire.points.length < 2) return null;
            const isSel = selectedSet.has(`wire:${wire.id}`) && !pubMode;
            const isNetHi = highlightedWireIds.has(wire.id) && !pubMode;
            const wireColor = resolveWireColor(wire, settings);
            const strokeColor = isNetHi ? NET_HIGHLIGHT : wireColor;
            const d = buildWireSvgPath(
              wire.points,
              connectivity.crossings,
              settings.showWireCrossHops,
            );
            const wireNetId = connectivity.wireToNet[wire.id];
            const wireNetName = wireNetId ? netNameById.get(wireNetId) : undefined;
            const midSeg = Math.floor((wire.points.length - 1) / 2);
            const midA = wire.points[midSeg];
            const midB = wire.points[midSeg + 1];

            return (
              <g key={wire.id} data-wire-id={wire.id}>
                {isSel && (
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(37, 99, 235, 0.28)"
                    strokeWidth={6.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pointerEvents="none"
                  />
                )}
                <path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isSel || isNetHi ? 2.2 : 1.55}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
                {wire.points.slice(0, -1).map((a, idx) => {
                  const b = wire.points[idx + 1];
                  const isHoriz = Math.abs(a.y - b.y) <= 0.5;
                  const isVert = Math.abs(a.x - b.x) <= 0.5;
                  return (
                    <line
                      key={idx}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="transparent"
                      strokeWidth={10}
                      style={{
                        cursor:
                          mode === 'select'
                            ? isHoriz
                              ? 'ns-resize'
                              : isVert
                                ? 'ew-resize'
                                : 'pointer'
                            : undefined,
                      }}
                      onPointerDown={(ev) =>
                        handleEntityPointerDown({ kind: 'wire', id: wire.id }, ev, idx)
                      }
                    />
                  );
                })}
                {settings.showNetNamesOnWires && !pubMode && wireNetName && midA && midB && (
                  <text
                    x={(midA.x + midB.x) / 2}
                    y={(midA.y + midB.y) / 2 - 5}
                    fontSize={9.5}
                    fill="#0369A1"
                    textAnchor="middle"
                    pointerEvents="none"
                    className="sch-text"
                  >
                    {wireNetName}
                  </text>
                )}
              </g>
            );
          })}

          {/* Dangling Wire Endpoints (distinct hollow amber circle in Edit Mode) */}
          {!pubMode &&
            danglingWireEndpoints.map((pt, idx) => (
              <circle
                key={`dangle_${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={2.9}
                fill={canvasColors.sheetFill}
                stroke="#D97706"
                strokeWidth={1.3}
                pointerEvents="none"
              />
            ))}
        </g>

        {/* Layer 2: Component Instances */}
        <g id="canvas-instances">
          {cell.instances.map((inst) => {
            const def = getComponentDefinition(inst.componentId);
            if (!def) return null;
            const instColors = resolveInstanceColors(inst, def, settings);
            const placed = annotationLayout.instanceLabels[inst.id];
            const isEditingThis =
              inlineEdit !== null &&
              inlineEdit.id === inst.id &&
              inlineEdit.targetKind !== 'net-label';

            return (
              <InstanceGraphic
                key={inst.id}
                instance={inst}
                definition={def}
                selected={selectedSet.has(`instance:${inst.id}`)}
                showPinMarkers={settings.showPinMarkers}
                displayMode={settings.displayMode}
                pmosStyle={resolveInstanceSymbolStyle(inst.symbolStyle, settings.pmosStyle)}
                colors={instColors}
                surfaceFill={canvasColors.sheetFill}
                publicationMode={pubMode}
                placedLabel={placed}
                editingLabel={isEditingThis}
                connectedPins={connectedPins}
                highlightedPins={highlightedPinKeys}
                onPointerDown={(ev) =>
                  handleEntityPointerDown({ kind: 'instance', id: inst.id }, ev)
                }
                onDoubleClick={(ev) => {
                  ev.stopPropagation();
                  if (mode !== 'select') return;
                  if (def.subcircuitTemplateId || inst.subcircuitCellId) {
                    useEditorStore.getState().descendIntoInstance(inst.id);
                  } else if (def.isAnnotation) {
                    setInlineEdit({
                      targetKind: 'instance-text',
                      id: inst.id,
                      value: inst.parameters.text || '',
                      worldPos: placed ? { x: placed.x, y: placed.y } : inst.position,
                    });
                  }
                }}
                onLabelPointerDown={(ev) => startManualLabelDrag('instance', inst.id, ev)}
                onLabelDoubleClick={() => {
                  if (mode !== 'select') return;
                  if (def.isAnnotation) {
                    setInlineEdit({
                      targetKind: 'instance-text',
                      id: inst.id,
                      value: inst.parameters.text || '',
                      worldPos: placed ? { x: placed.x, y: placed.y } : inst.position,
                    });
                  } else if (def.isSupply || def.isPort) {
                    setInlineEdit({
                      targetKind: 'instance-net',
                      id: inst.id,
                      value: inst.parameters.netName || inst.name,
                      worldPos: placed ? { x: placed.x, y: placed.y } : inst.position,
                    });
                  } else {
                    setInlineEdit({
                      targetKind: 'instance-name',
                      id: inst.id,
                      value: inst.name,
                      worldPos: placed ? { x: placed.x, y: placed.y } : inst.position,
                    });
                  }
                }}
              />
            );
          })}
        </g>

        {/* Layer 2.5: Optional Pin Names (collision-free from AnnotationLayoutEngine) */}
        {settings.showPinNames && annotationLayout.pinLabels.length > 0 && (
          <g id="canvas-pin-labels" pointerEvents="none">
            {annotationLayout.pinLabels.map((pl, idx) => {
              const inst = cell.instances.find((i) => i.id === pl.instanceId);
              const def = inst ? getComponentDefinition(inst.componentId) : undefined;
              const col =
                inst && def
                  ? resolveInstanceColors(inst, def, settings).pinLabel
                  : canvasColors.subtleInk;
              return (
                <LatexSvg
                  key={`${pl.instanceId}_${pl.pinName}_${idx}`}
                  x={pl.x}
                  y={pl.y}
                  text={pl.text}
                  color={col}
                  fontSize={9.5}
                  textAnchor={pl.textAnchor}
                />
              );
            })}
          </g>
        )}

        {/* Layer 3: Derived & Explicit Solid Junction Dots */}
        <g id="canvas-junctions">
          {connectivity.junctionDotPoints.map((pt, idx) => {
            const explicitJunc = cell.junctions.find((j) => pointsEqual(j.position, pt, 0.5));
            const isSel =
              explicitJunc && !pubMode ? selectedSet.has(`junction:${explicitJunc.id}`) : false;
            return (
              <g key={`${pt.x}_${pt.y}_${idx}`}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSel ? 4.4 : 3.2}
                  fill={isSel ? SELECTED_BLUE : canvasColors.defaultInk}
                  pointerEvents={explicitJunc ? 'auto' : 'none'}
                  onPointerDown={
                    explicitJunc
                      ? (ev) =>
                          handleEntityPointerDown({ kind: 'junction', id: explicitJunc.id }, ev)
                      : undefined
                  }
                />
                {explicitJunc && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={8}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onPointerDown={(ev) =>
                      handleEntityPointerDown({ kind: 'junction', id: explicitJunc.id }, ev)
                    }
                  />
                )}
              </g>
            );
          })}
          {mode === 'place-junction' &&
            !pubMode &&
            connectivity.crossings.map((pt, idx) => (
              <circle
                key={`cross_${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={5.5}
                fill="rgba(217, 119, 6, 0.2)"
                stroke="#D97706"
                strokeWidth={1.4}
                pointerEvents="none"
              />
            ))}
        </g>

        {/* Layer 4: Net Labels (Pure Vector LaTeX + Auto Collision Avoidance + Manual Drag) */}
        <g id="canvas-labels">
          {cell.labels.map((label) => {
            const isSel = selectedSet.has(`label:${label.id}`) && !pubMode;
            const isNetHi = (highlightedNet?.labelIds.includes(label.id) ?? false) && !pubMode;
            const color = isNetHi ? NET_HIGHLIGHT : resolveNetLabelColor(label, settings);
            const placed = annotationLayout.netLabels[label.id];
            const lx = placed ? placed.x : label.position.x;
            const ly = placed ? placed.y : label.position.y - 8;
            const anchor = placed?.textAnchor ?? 'middle';
            const isEditing =
              inlineEdit?.targetKind === 'net-label' && inlineEdit.id === label.id;

            return (
              <g key={label.id} data-label-id={label.id}>
                {/* Attachment anchor dot on wire/pin */}
                <circle
                  cx={label.position.x}
                  cy={label.position.y}
                  r={2.3}
                  fill={color}
                  style={{ cursor: 'pointer' }}
                  onPointerDown={(ev) =>
                    handleEntityPointerDown({ kind: 'label', id: label.id }, ev)
                  }
                />
                {!isEditing && (
                  <g
                    style={{ cursor: 'grab' }}
                    onPointerDown={(ev) => {
                      if (ev.altKey || mode !== 'select' || armedVerb) {
                        handleEntityPointerDown({ kind: 'label', id: label.id }, ev);
                      } else {
                        startManualLabelDrag('label', label.id, ev);
                      }
                    }}
                    onDoubleClick={(ev) => {
                      ev.stopPropagation();
                      if (mode !== 'select') return;
                      setInlineEdit({
                        targetKind: 'net-label',
                        id: label.id,
                        value: label.name,
                        worldPos: { x: lx, y: ly },
                      });
                    }}
                  >
                    {placed && (
                      <rect
                        x={placed.bounds.x - 3}
                        y={placed.bounds.y - 2}
                        width={placed.bounds.width + 6}
                        height={placed.bounds.height + 4}
                        fill={isSel ? 'rgba(37, 99, 235, 0.08)' : 'transparent'}
                        stroke={isSel ? SELECTED_BLUE : 'none'}
                        strokeDasharray={isSel ? '3 2' : undefined}
                        rx={3}
                      />
                    )}
                    <LatexSvg
                      x={lx}
                      y={ly}
                      text={label.name}
                      color={color}
                      fontSize={label.fontSize ?? 13}
                      textAnchor={anchor}
                    />
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Layer 5: Interactive Ghosts, Wire Preview, Snap Reticle & Marquee */}
        {!pubMode && (
          <g id="canvas-overlays" pointerEvents="none">
            {placingGhostInstance && (() => {
              const def = getComponentDefinition(placingGhostInstance.componentId);
              if (!def) return null;
              return (
                <InstanceGraphic
                  instance={placingGhostInstance}
                  definition={def}
                  selected={false}
                  ghost
                  showPinMarkers={false}
                  displayMode={settings.displayMode}
                pmosStyle={settings.pmosStyle}
                  colors={resolveInstanceColors(placingGhostInstance, def, settings)}
                  surfaceFill={canvasColors.sheetFill}
                />
              );
            })()}

            {mode === 'place-label' && (
              <g
                transform={`translate(${snapTarget.point.x} ${snapTarget.point.y})${
                  placingRotation ? ` rotate(${placingRotation})` : ''
                }`}
                opacity={0.72}
              >
                <circle cx={0} cy={0} r={2.6} fill={SELECTED_BLUE} />
                <LatexSvg
                  x={0}
                  y={-8}
                  text={placingLabelName || 'V_{out}'}
                  color={SELECTED_BLUE}
                  fontSize={13}
                  textAnchor="middle"
                />
              </g>
            )}

            {mode === 'copy' && copySession && (() => {
              const dx = snapTarget.point.x - copySession.anchorWorld.x;
              const dy = snapTarget.point.y - copySession.anchorWorld.y;
              return (
                <g opacity={0.55}>
                  {copySession.wires.map((w) => (
                    <polyline
                      key={w.id}
                      points={w.points.map((p) => `${p.x + dx},${p.y + dy}`).join(' ')}
                      fill="none"
                      stroke={SELECTED_BLUE}
                      strokeWidth={1.6}
                      strokeDasharray="4 2"
                    />
                  ))}
                  {copySession.instances.map((src) => {
                    const def = getComponentDefinition(src.componentId);
                    if (!def) return null;
                    let rot = src.rotation;
                    for (let r = 0; r < copySession.rotationSteps; r++) {
                      rot = rotateClockwise(
                        rot,
                        src.mirrorX !== copySession.mirrorX,
                        src.mirrorY !== copySession.mirrorY,
                      );
                    }
                    const ghostInst: ComponentInstance = {
                      ...src,
                      position: { x: src.position.x + dx, y: src.position.y + dy },
                      rotation: rot,
                      mirrorX: src.mirrorX !== copySession.mirrorX,
                      mirrorY: src.mirrorY !== copySession.mirrorY,
                    };
                    return (
                      <InstanceGraphic
                        key={src.id}
                        instance={ghostInst}
                        definition={def}
                        selected
                        ghost
                        showPinMarkers={false}
                        displayMode={settings.displayMode}
                        pmosStyle={resolveInstanceSymbolStyle(
                          ghostInst.symbolStyle,
                          settings.pmosStyle,
                        )}
                        colors={resolveInstanceColors(ghostInst, def, settings)}
                        surfaceFill={canvasColors.sheetFill}
                      />
                    );
                  })}
                </g>
              );
            })()}

            {mode === 'wire' && wirePreviewPoints.length >= 2 && (
              <polyline
                points={wirePreviewPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke={SELECTED_BLUE}
                strokeWidth={1.8}
                strokeDasharray="5 3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {mode === 'wire' && (
              <g transform={`translate(${snapTarget.point.x} ${snapTarget.point.y})`}>
                {snapTarget.kind === 'pin' ? (
                  <>
                    <circle
                      r={6}
                      fill="rgba(13, 148, 136, 0.18)"
                      stroke="#0D9488"
                      strokeWidth={1.6}
                    />
                    {snapTarget.pin && (
                      <text x={9} y={-8} fontSize={10} fontWeight={600} fill="#0F766E">
                        {cell.instances.find((i) => i.id === snapTarget.pin?.instanceId)?.name}.
                        {snapTarget.pin.pinName}
                      </text>
                    )}
                  </>
                ) : snapTarget.kind === 'wire' ? (
                  <polygon
                    points="0,-5.5 5.5,0 0,5.5 -5.5,0"
                    fill="rgba(217, 119, 6, 0.2)"
                    stroke="#D97706"
                    strokeWidth={1.5}
                  />
                ) : (
                  <circle r={3} fill="none" stroke="#2563EB" strokeWidth={1.1} />
                )}
              </g>
            )}

            {marquee && (() => {
              const r = normalizeRect(marquee.start, marquee.end);
              return (
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.width}
                  height={r.height}
                  fill="rgba(37, 99, 235, 0.08)"
                  stroke="#2563EB"
                  strokeWidth={1 / vp.zoom}
                  strokeDasharray={`${4 / vp.zoom} ${3 / vp.zoom}`}
                />
              );
            })()}
          </g>
        )}
      </svg>

      {/* Inline Double-Click LaTeX Label Editor with Live Vector Preview */}
      {inlineEdit && inlineScreenPos && (
        <div
          className="inline-latex-popover"
          style={{ left: inlineScreenPos.left, top: inlineScreenPos.top }}
          onClick={(e) => e.stopPropagation()}
        >
          <input
            ref={inlineInputRef}
            type="text"
            className="inline-latex-input"
            value={inlineEdit.value}
            placeholder="e.g. V_{DD}, \Delta V_{th}"
            aria-label="Edit label (LaTeX supported)"
            onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.preventDefault();
                commitInlineEdit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                inlineCommittedRef.current = true;
                setInlineEdit(null);
              }
            }}
            onBlur={commitInlineEdit}
          />
          <div className="inline-latex-preview" aria-label="LaTeX preview">
            <svg width={180} height={28} viewBox="-90 -18 180 28">
              <LatexSvg
                x={0}
                y={0}
                text={inlineEdit.value || ' '}
                color="#111827"
                fontSize={13.5}
                textAnchor="middle"
              />
            </svg>
          </div>
        </div>
      )}

      {/* Sleek Floating Canvas HUD (hidden in Publication Mode) */}
      {!pubMode && (
        <div className="canvas-hud" aria-label="Canvas Quick Controls">
          <button
            type="button"
            className="hud-btn"
            title="Zoom Out"
            onClick={() => useEditorStore.getState().zoomBy(0.82, size.width, size.height)}
          >
            <ZoomOut size={13} />
          </button>
          <button
            type="button"
            className="hud-zoom-val"
            title="Fit to Screen (F)"
            onClick={() => useEditorStore.getState().fitToScreen(size.width, size.height)}
          >
            {Math.round(vp.zoom * 100)}%
          </button>
          <button
            type="button"
            className="hud-btn"
            title="Zoom In"
            onClick={() => useEditorStore.getState().zoomBy(1.22, size.width, size.height)}
          >
            <ZoomIn size={13} />
          </button>
          <div className="hud-sep" />
          <button
            type="button"
            className="hud-btn"
            title="Fit to Screen (F)"
            onClick={() => useEditorStore.getState().fitToScreen(size.width, size.height)}
          >
            <Maximize2 size={13} />
          </button>
          <button
            type="button"
            className={`hud-btn ${cell.page.showGrid ? 'active' : ''}`}
            title="Toggle Grid (G)"
            onClick={() => useEditorStore.getState().toggleGrid()}
          >
            <Grid3x3 size={13} />
          </button>
        </div>
      )}
    </div>
  );
};
