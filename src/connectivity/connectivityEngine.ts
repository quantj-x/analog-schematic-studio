import {
  Cell,
  ComponentDefinition,
  ConnectivityDiagnostic,
  ConnectivityGraph,
  Net,
  PinRef,
  Point,
} from '../model/types';
import {
  getGeneralStrictCrossing,
  getInstanceWorldPins,
  isPointOnSegment,
  pointKey,
  pointsEqual,
  WorldPin,
} from '../geometry/geometryEngine';

class DisjointSet {
  private parent = new Map<string, string>();

  ensure(x: string): void {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
    }
  }

  find(x: string): string {
    this.ensure(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      // Deterministic lexicographical root
      if (ra < rb) {
        this.parent.set(rb, ra);
      } else {
        this.parent.set(ra, rb);
      }
    }
  }
}

/**
 * Pure Electrical Connectivity Engine.
 *
 * Strictly distinguishes:
 * - Two wires visually crossing (NOT connected!)
 * - Two wires joined at an explicit Junction or shared endpoint (CONNECTED!)
 * - Component Pin <-> Wire attachment & Pin-to-Pin direct abutment (CONNECTED!)
 * - Named nets via NetLabels, Power Supplies (VDD/VSS/GND), and Ports (MERGED into logical Net!)
 */
export function computeConnectivity(
  cell: Pick<Cell, 'instances' | 'wires' | 'junctions' | 'labels'>,
  getDef: (componentId: string) => ComponentDefinition | undefined,
): ConnectivityGraph {
  const ds = new DisjointSet();

  const pinNodeKey = (instanceId: string, pinName: string) =>
    `pin:${instanceId}:${pinName}`;
  const wireNodeKey = (wireId: string) => `wire:${wireId}`;
  const juncNodeKey = (junctionId: string) => `junc:${junctionId}`;
  const labelNodeKey = (labelId: string) => `label:${labelId}`;

  // 1. Collect all electrical pins and register nodes
  const allPins: Array<WorldPin & { def: ComponentDefinition; netClaim?: { name: string; isGlobal: boolean } }> = [];
  const pinsByCoord = new Map<string, Array<{ key: string; pin: WorldPin }>>();

  for (const inst of cell.instances) {
    const def = getDef(inst.componentId);
    if (!def || def.isAnnotation) continue;
    const wPins = getInstanceWorldPins(inst, def);
    for (const wp of wPins) {
      const key = pinNodeKey(wp.instanceId, wp.pinName);
      ds.ensure(key);

      let netClaim: { name: string; isGlobal: boolean } | undefined;
      if (def.isSupply) {
        const netName = (inst.parameters.netName || def.defaultParameters.netName || def.shortName).trim();
        if (netName) netClaim = { name: netName, isGlobal: true };
      } else if (def.isPort) {
        const netName = (inst.parameters.netName || inst.name).trim();
        if (netName) netClaim = { name: netName, isGlobal: false };
      }

      allPins.push({ ...wp, def, netClaim });
      const ck = pointKey(wp.position);
      const list = pinsByCoord.get(ck) ?? [];
      list.push({ key, pin: wp });
      pinsByCoord.set(ck, list);
    }
  }

  // 2. Pin-to-Pin direct abutment (two pins landing on identical grid point)
  for (const group of pinsByCoord.values()) {
    for (let i = 1; i < group.length; i++) {
      ds.union(group[0].key, group[i].key);
    }
  }

  // 3. Register wires, wire endpoints, and explicit pin/junction links
  const wireEndpointsByCoord = new Map<string, string[]>();
  const wireById = new Map(cell.wires.map((w) => [w.id, w]));

  for (const wire of cell.wires) {
    if (wire.points.length < 2) continue;
    const wKey = wireNodeKey(wire.id);
    ds.ensure(wKey);

    const startPt = wire.points[0];
    const endPt = wire.points[wire.points.length - 1];

    // Explicit pin refs
    if (wire.startPin) {
      const pk = pinNodeKey(wire.startPin.instanceId, wire.startPin.pinName);
      if (allPins.some((p) => p.instanceId === wire.startPin!.instanceId && p.pinName === wire.startPin!.pinName)) {
        ds.union(wKey, pk);
      }
    }
    if (wire.endPin) {
      const pk = pinNodeKey(wire.endPin.instanceId, wire.endPin.pinName);
      if (allPins.some((p) => p.instanceId === wire.endPin!.instanceId && p.pinName === wire.endPin!.pinName)) {
        ds.union(wKey, pk);
      }
    }

    // Coincident pin at wire endpoints
    for (const endPoint of [startPt, endPt]) {
      const coordPins = pinsByCoord.get(pointKey(endPoint));
      if (coordPins) {
        for (const cp of coordPins) {
          ds.union(wKey, cp.key);
        }
      }
      const ek = pointKey(endPoint);
      const list = wireEndpointsByCoord.get(ek) ?? [];
      list.push(wKey);
      wireEndpointsByCoord.set(ek, list);
    }

    // Explicit junction refs
    if (wire.startJunctionId && cell.junctions.some((j) => j.id === wire.startJunctionId)) {
      ds.union(wKey, juncNodeKey(wire.startJunctionId));
    }
    if (wire.endJunctionId && cell.junctions.some((j) => j.id === wire.endJunctionId)) {
      ds.union(wKey, juncNodeKey(wire.endJunctionId));
    }
  }

  // 4. Shared wire endpoints connect (endpoint-to-endpoint join; NEVER segment-interior crossing!)
  for (const wKeys of wireEndpointsByCoord.values()) {
    for (let i = 1; i < wKeys.length; i++) {
      ds.union(wKeys[0], wKeys[i]);
    }
  }

  // 5. Explicit Junctions link all wires/pins passing through Junction.position
  const junctionCoordSet = new Set<string>();
  for (const junc of cell.junctions) {
    const jKey = juncNodeKey(junc.id);
    ds.ensure(jKey);
    junctionCoordSet.add(pointKey(junc.position));

    const coordPins = pinsByCoord.get(pointKey(junc.position));
    if (coordPins) {
      for (const cp of coordPins) {
        ds.union(jKey, cp.key);
      }
    }

    for (const wire of cell.wires) {
      for (let i = 0; i < wire.points.length - 1; i++) {
        if (isPointOnSegment(junc.position, wire.points[i], wire.points[i + 1], 0.5)) {
          ds.union(jKey, wireNodeKey(wire.id));
          break;
        }
      }
    }
  }

  // 6. NetLabels attach to their wire / junction / pin at label.position
  for (const label of cell.labels) {
    const lKey = labelNodeKey(label.id);
    ds.ensure(lKey);

    if (label.wireId && wireById.has(label.wireId)) {
      ds.union(lKey, wireNodeKey(label.wireId));
    }

    const coordPins = pinsByCoord.get(pointKey(label.position));
    if (coordPins) {
      for (const cp of coordPins) {
        ds.union(lKey, cp.key);
      }
    }

    for (const junc of cell.junctions) {
      if (pointsEqual(junc.position, label.position, 1.0)) {
        ds.union(lKey, juncNodeKey(junc.id));
      }
    }

    for (const wire of cell.wires) {
      for (let i = 0; i < wire.points.length - 1; i++) {
        if (isPointOnSegment(label.position, wire.points[i], wire.points[i + 1], 1.0)) {
          ds.union(lKey, wireNodeKey(wire.id));
          break;
        }
      }
    }
  }

  // 7. Logical Net Merging: merge distinct physical clusters sharing the same explicit net name
  //    (from NetLabels, Supply symbols like VDD/VSS/GND, or Input/Output Ports)
  const nameToFirstNode = new Map<string, string>();
  const claimName = (name: string, nodeKey: string) => {
    const clean = name.trim();
    if (!clean) return;
    const prev = nameToFirstNode.get(clean);
    if (prev) {
      ds.union(prev, nodeKey);
    } else {
      nameToFirstNode.set(clean, nodeKey);
    }
  };

  for (const pin of allPins) {
    if (pin.netClaim) {
      claimName(pin.netClaim.name, pinNodeKey(pin.instanceId, pin.pinName));
    }
  }
  for (const label of cell.labels) {
    claimName(label.name, labelNodeKey(label.id));
  }

  // 8. Group all entities by final Union-Find root into Net objects
  interface Bucket {
    pinRefs: PinRef[];
    wireIds: string[];
    junctionIds: string[];
    labelIds: string[];
    supplyNames: Set<string>;
    portNames: Set<string>;
    labelNames: Set<string>;
  }
  const buckets = new Map<string, Bucket>();
  const getBucket = (root: string): Bucket => {
    let b = buckets.get(root);
    if (!b) {
      b = {
        pinRefs: [],
        wireIds: [],
        junctionIds: [],
        labelIds: [],
        supplyNames: new Set(),
        portNames: new Set(),
        labelNames: new Set(),
      };
      buckets.set(root, b);
    }
    return b;
  };

  for (const pin of allPins) {
    const root = ds.find(pinNodeKey(pin.instanceId, pin.pinName));
    const b = getBucket(root);
    b.pinRefs.push({ instanceId: pin.instanceId, pinName: pin.pinName });
    if (pin.netClaim) {
      if (pin.netClaim.isGlobal) b.supplyNames.add(pin.netClaim.name);
      else b.portNames.add(pin.netClaim.name);
    }
  }
  for (const wire of cell.wires) {
    if (wire.points.length < 2) continue;
    const root = ds.find(wireNodeKey(wire.id));
    getBucket(root).wireIds.push(wire.id);
  }
  for (const junc of cell.junctions) {
    const root = ds.find(juncNodeKey(junc.id));
    getBucket(root).junctionIds.push(junc.id);
  }
  for (const label of cell.labels) {
    const root = ds.find(labelNodeKey(label.id));
    const b = getBucket(root);
    b.labelIds.push(label.id);
    if (label.name.trim()) b.labelNames.add(label.name.trim());
  }

  // Build deterministic Net list & lookup maps
  const nets: Net[] = [];
  const pinToNet: Record<string, string> = {};
  const wireToNet: Record<string, string> = {};
  const junctionToNet: Record<string, string> = {};
  const labelToNet: Record<string, string> = {};
  const diagnostics: ConnectivityDiagnostic[] = [];

  let unnamedCounter = 1;
  const sortedRoots = [...buckets.keys()].sort();

  for (const root of sortedRoots) {
    const b = buckets.get(root)!;
    // Skip isolated single-pin nets with no wire/label/supply unless needed for pinToNet
    const supplyList = [...b.supplyNames].sort();
    const portList = [...b.portNames].sort();
    const labelList = [...b.labelNames].sort();

    if (supplyList.length > 1) {
      diagnostics.push({
        severity: 'error',
        code: 'SHORTED_SUPPLIES',
        message: `Distinct supplies shorted together: ${supplyList.join(', ')}`,
        entityIds: b.wireIds,
      });
    }

    const explicitName = supplyList[0] ?? portList[0] ?? labelList[0];
    const isNamed = explicitName !== undefined;
    const isGlobal = supplyList.length > 0;
    const netName = explicitName ?? `net${unnamedCounter++}`;
    const netId = `net_${netName.replace(/[^A-Za-z0-9_]/g, '_')}_${nets.length + 1}`;

    const net: Net = {
      id: netId,
      name: netName,
      isNamed,
      isGlobal,
      pinRefs: b.pinRefs,
      wireIds: b.wireIds,
      junctionIds: b.junctionIds,
      labelIds: b.labelIds,
    };
    nets.push(net);

    for (const pr of b.pinRefs) {
      pinToNet[`${pr.instanceId}:${pr.pinName}`] = netId;
    }
    for (const wid of b.wireIds) wireToNet[wid] = netId;
    for (const jid of b.junctionIds) junctionToNet[jid] = netId;
    for (const lid of b.labelIds) labelToNet[lid] = netId;
  }

  // 9. Derive Junction Dots (explicit junctions + points with >= 3 distinct outgoing wire/pin arms)
  const branchDirsAtPoint = new Map<string, { point: Point; dirs: Set<string>; count: number }>();
  const recordBranch = (origin: Point, nextPt: Point) => {
    const rawDx = nextPt.x - origin.x;
    const rawDy = nextPt.y - origin.y;
    const len = Math.hypot(rawDx, rawDy);
    if (len <= 0.01) return;
    const ux = Math.round((rawDx / len) * 100) / 100;
    const uy = Math.round((rawDy / len) * 100) / 100;
    const k = pointKey(origin);
    let entry = branchDirsAtPoint.get(k);
    if (!entry) {
      entry = { point: { ...origin }, dirs: new Set(), count: 0 };
      branchDirsAtPoint.set(k, entry);
    }
    entry.dirs.add(`${ux},${uy}`);
    entry.count += 1;
  };

  for (const wire of cell.wires) {
    if (wire.points.length < 2) continue;
    recordBranch(wire.points[0], wire.points[1]);
    recordBranch(wire.points[wire.points.length - 1], wire.points[wire.points.length - 2]);
  }

  const dotMap = new Map<string, Point>();
  for (const junc of cell.junctions) {
    dotMap.set(pointKey(junc.position), { ...junc.position });
  }
  for (const [k, entry] of branchDirsAtPoint.entries()) {
    const pinCount = pinsByCoord.get(k)?.length ?? 0;
    if (entry.dirs.size >= 3 || (entry.dirs.size >= 2 && pinCount >= 1 && entry.count >= 2 && isTWithPin(entry.dirs))) {
      // Only add implicit dot when 3+ distinct arms meet (T or 4-way), never at 2-arm L-corners
      if (entry.dirs.size >= 3) {
        dotMap.set(k, entry.point);
      }
    }
  }

  // 10. Detect non-connecting wire crossings (orthogonal, 45°, and straight lines)
  const crossingMap = new Map<string, Point>();
  for (let i = 0; i < cell.wires.length; i++) {
    const wa = cell.wires[i];
    for (let j = i + 1; j < cell.wires.length; j++) {
      const wb = cell.wires[j];
      for (let sa = 0; sa < wa.points.length - 1; sa++) {
        for (let sb = 0; sb < wb.points.length - 1; sb++) {
          const cross = getGeneralStrictCrossing(
            wa.points[sa],
            wa.points[sa + 1],
            wb.points[sb],
            wb.points[sb + 1],
          );
          if (cross) {
            const ck = pointKey(cross);
            if (!junctionCoordSet.has(ck)) {
              crossingMap.set(ck, cross);
            }
          }
        }
      }
    }
  }

  // 11. Instance-name duplicate & floating-pin diagnostics
  const nameCounts = new Map<string, string[]>();
  for (const inst of cell.instances) {
    const def = getDef(inst.componentId);
    if (!def || def.isAnnotation || def.isSupply) continue;
    const key = inst.name.trim().toUpperCase();
    const list = nameCounts.get(key) ?? [];
    list.push(inst.id);
    nameCounts.set(key, list);
  }
  for (const [name, ids] of nameCounts.entries()) {
    if (ids.length > 1) {
      diagnostics.push({
        severity: 'warning',
        code: 'DUPLICATE_INSTANCE_NAME',
        message: `Duplicate instance name "${name}" (${ids.length} instances)`,
        entityIds: ids,
      });
    }
  }

  for (const pin of allPins) {
    if (pin.def.isSupply || pin.def.isPort) continue;
    const nid = pinToNet[`${pin.instanceId}:${pin.pinName}`];
    const net = nets.find((n) => n.id === nid);
    if (net && net.pinRefs.length === 1 && net.wireIds.length === 0 && !net.isNamed) {
      diagnostics.push({
        severity: 'info',
        code: 'FLOATING_PIN',
        message: `Unconnected pin ${pin.pinName} on instance`,
        location: pin.position,
        entityIds: [pin.instanceId],
      });
    }
  }

  return {
    nets,
    pinToNet,
    wireToNet,
    junctionToNet,
    labelToNet,
    junctionDotPoints: [...dotMap.values()],
    crossings: [...crossingMap.values()],
    diagnostics,
  };
}

function isTWithPin(dirs: Set<string>): boolean {
  // True if wire passes straight through (opposite directions) rather than an L-bend
  return (dirs.has('1,0') && dirs.has('-1,0')) || (dirs.has('0,1') && dirs.has('0,-1'));
}

/**
 * Future SPICE / Spectre Netlist Intermediate Representation (IR) Adapter Hook.
 * Demonstrates how the structured ConnectivityGraph cleanly supports netlist generation
 * without ever inspecting SVG DOM or visual overlap.
 */
export interface NetlistDeviceIR {
  name: string;
  deviceClass: string;
  model: string;
  terminals: Array<{ pin: string; net: string }>;
  parameters: Record<string, string>;
}

export interface NetlistIR {
  cellName: string;
  ports: string[];
  nets: string[];
  devices: NetlistDeviceIR[];
}

export function extractNetlistIR(
  cell: Cell,
  graph: ConnectivityGraph,
  getDef: (componentId: string) => ComponentDefinition | undefined,
): NetlistIR {
  const netNameById = new Map(graph.nets.map((n) => [n.id, n.name]));
  const ports: string[] = [];
  const devices: NetlistDeviceIR[] = [];

  for (const inst of cell.instances) {
    const def = getDef(inst.componentId);
    if (!def || def.isAnnotation || def.isSupply) continue;
    if (def.isPort) {
      const pName = (inst.parameters.netName || inst.name).trim();
      if (pName && !ports.includes(pName)) ports.push(pName);
      continue;
    }

    const terminals = def.spicePinOrder.map((pinName) => {
      const netId = graph.pinToNet[`${inst.id}:${pinName}`];
      let resolvedNet = netId ? netNameById.get(netId) ?? 'NC' : 'NC';
      // Handle 3-terminal MOSFET implicit bulk net cleanly
      if (pinName === 'B' && resolvedNet === 'NC' && def.implicitBulkNet) {
        resolvedNet = inst.parameters.implicitBulk?.trim() || def.implicitBulkNet;
      }
      return { pin: pinName, net: resolvedNet };
    });

    const allParams: Record<string, string> = { ...inst.parameters };
    for (const cp of inst.customParameters) {
      if (cp.key.trim()) allParams[cp.key.trim()] = cp.value;
    }

    devices.push({
      name: inst.name,
      deviceClass: def.deviceClass,
      model: inst.parameters.model || def.shortName,
      terminals,
      parameters: allParams,
    });
  }

  return {
    cellName: cell.name,
    ports,
    nets: graph.nets.map((n) => n.name),
    devices,
  };
}
