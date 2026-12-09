import { describe, expect, it } from 'vitest';
import {
  getInstanceWorldPins,
  getOrthogonalStrictCrossing,
  localToWorld,
  rotateClockwise,
  screenToWorld,
  snapPoint,
  worldToLocal,
  worldToScreen,
  zoomViewportAtPoint,
} from './geometryEngine';
import { getComponentDefinition } from '../library/symbols';
import { ComponentInstance } from '../model/types';

describe('GeometryEngine', () => {
  it('converts screen <-> world accurately and keeps zoom anchor stationary', () => {
    const vp = { panX: -200, panY: -100, zoom: 1.5 };
    const world = screenToWorld(300, 150, vp);
    const back = worldToScreen(world, vp);
    expect(back.x).toBeCloseTo(300, 6);
    expect(back.y).toBeCloseTo(150, 6);

    const zoomed = zoomViewportAtPoint(vp, 2.5, 300, 150);
    const afterWorld = screenToWorld(300, 150, zoomed);
    expect(afterWorld.x).toBeCloseTo(world.x, 6);
    expect(afterWorld.y).toBeCloseTo(world.y, 6);
  });

  it('snaps coordinates to grid', () => {
    expect(snapPoint({ x: 31, y: -11 }, 20)).toEqual({ x: 40, y: -20 });
    expect(snapPoint({ x: 29, y: -9 }, 20)).toEqual({ x: 20, y: 0 });
  });

  it('transforms local <-> world under all rotations and mirrors', () => {
    const local = { x: 20, y: -40 };
    const pos = { x: 100, y: 200 };
    for (const rot of [0, 90, 180, 270] as const) {
      for (const mx of [false, true]) {
        for (const my of [false, true]) {
          const world = localToWorld(local, pos, rot, mx, my);
          const roundTrip = worldToLocal(world, pos, rot, mx, my);
          expect(roundTrip.x).toBeCloseTo(local.x, 6);
          expect(roundTrip.y).toBeCloseTo(local.y, 6);
        }
      }
    }
  });

  it('maps MOSFET pins accurately after rotation and horizontal/vertical mirroring', () => {
    const nmos4 = getComponentDefinition('nmos4')!;
    const inst: ComponentInstance = {
      id: 'm1',
      name: 'M1',
      componentId: 'nmos4',
      position: { x: 200, y: 200 },
      rotation: 0,
      mirrorX: false,
      mirrorY: false,
      parameters: { ...nmos4.defaultParameters },
      customParameters: [],
    };

    // Unrotated: G=(160,200), D=(220,160), S=(220,240), B=(240,200)
    const p0 = Object.fromEntries(getInstanceWorldPins(inst, nmos4).map((p) => [p.pinName, p]));
    expect(p0.G.position).toEqual({ x: 160, y: 200 });
    expect(p0.D.position).toEqual({ x: 220, y: 160 });
    expect(p0.S.position).toEqual({ x: 220, y: 240 });
    expect(p0.B.position).toEqual({ x: 240, y: 200 });

    // Rotated 90° CW: (x,y)->(-y,x): G=(200,160) north, D=(240,220) east, S=(160,220) west, B=(200,240) south
    const p90 = Object.fromEntries(
      getInstanceWorldPins({ ...inst, rotation: 90 }, nmos4).map((p) => [p.pinName, p]),
    );
    expect(p90.G.position).toEqual({ x: 200, y: 160 });
    expect(p90.G.direction).toBe('north');
    expect(p90.D.position).toEqual({ x: 240, y: 220 });
    expect(p90.D.direction).toBe('east');
    expect(p90.S.position).toEqual({ x: 160, y: 220 });
    expect(p90.S.direction).toBe('west');
    expect(p90.B.position).toEqual({ x: 200, y: 240 });
    expect(p90.B.direction).toBe('south');

    // Mirrored horizontally (mirrorX=true): G flips to east (240,200), D=(180,160), S=(180,240), B=(160,200)
    const pMx = Object.fromEntries(
      getInstanceWorldPins({ ...inst, mirrorX: true }, nmos4).map((p) => [p.pinName, p]),
    );
    expect(pMx.G.position).toEqual({ x: 240, y: 200 });
    expect(pMx.G.direction).toBe('east');
    expect(pMx.D.position).toEqual({ x: 180, y: 160 });
    expect(pMx.S.position).toEqual({ x: 180, y: 240 });
    expect(pMx.B.position).toEqual({ x: 160, y: 200 });
    expect(pMx.B.direction).toBe('west');

    // Clockwise rotation stays visually clockwise when mirrored
    expect(rotateClockwise(0, true, false)).toBe(270);
    expect(rotateClockwise(0, false, false)).toBe(90);
  });

  it('detects strict orthogonal crossings while ignoring endpoint touches', () => {
    expect(
      getOrthogonalStrictCrossing(
        { x: 0, y: 100 },
        { x: 200, y: 100 },
        { x: 100, y: 0 },
        { x: 100, y: 200 },
      ),
    ).toEqual({ x: 100, y: 100 });

    // T-touch at endpoint is NOT a crossing
    expect(
      getOrthogonalStrictCrossing(
        { x: 0, y: 100 },
        { x: 200, y: 100 },
        { x: 100, y: 100 },
        { x: 100, y: 200 },
      ),
    ).toBeNull();
  });
});
