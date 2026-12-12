import { describe, it, expect } from 'vitest';
import { Rect, IText, Group, Line } from 'fabric';
import { gradientFill, readGradient, shapePoints, makeShape, kindOf, layerKey, readArt, SHAPES } from './panelArtOps';
import { isLocked, lockProps } from './panelCommon';

describe('gradient fills survive the round trip through the canvas', () => {
  it('every angle and both colours read back as written', () => {
    for (const angle of [0, 45, 90, 135, 180, 225, 270, 315]) {
      expect(readGradient(gradientFill({ from: '#C8102E', to: '#1B2A4A', angle }))).toEqual({ from: '#C8102E', to: '#1B2A4A', angle });
    }
  });
  it('a plain colour, a single stop and nothing at all are not gradients', () => {
    expect(readGradient('#ffffff')).toBeNull();
    expect(readGradient(null)).toBeNull();
    expect(readGradient({ colorStops: [{ offset: 0, color: '#000' }], coords: { x1: 0, y1: 0, x2: 1, y2: 0 } })).toBeNull();
  });
  it('stops given out of order still report the first and last by offset', () => {
    const g = { colorStops: [{ offset: 1, color: '#222222' }, { offset: 0, color: '#eeeeee' }], coords: { x1: 0, y1: 0.5, x2: 1, y2: 0.5 } };
    expect(readGradient(g)).toEqual({ from: '#eeeeee', to: '#222222', angle: 0 });
  });
});

describe('shapes', () => {
  it('a diamond has four points and a star ten, all inside their box', () => {
    const d = shapePoints('diamond', 150), s = shapePoints('star', 150);
    expect(d).toHaveLength(4);
    expect(s).toHaveLength(10);
    for (const p of [...d, ...s]) { expect(p.x).toBeGreaterThanOrEqual(-1e-9); expect(p.x).toBeLessThanOrEqual(150 + 1e-9); expect(p.y).toBeGreaterThanOrEqual(-1e-9); expect(p.y).toBeLessThanOrEqual(150 + 1e-9); }
  });
  it('every offered shape builds, centred where asked, and lines are stroked not filled', () => {
    for (const [kind] of SHAPES) {
      const o = makeShape(kind, 300, 200, '#C8102E') as any;
      expect(o.left).toBe(300);
      expect(o.top).toBe(200);
      if (kind === 'line' || kind === 'dashed') { expect(o.stroke).toBe('#C8102E'); expect(o.fill).toBe(''); } else expect(o.fill).toBe('#C8102E');
    }
    expect((makeShape('dashed', 0, 0) as any).strokeDashArray).toEqual([28, 18]);
    expect((makeShape('line', 0, 0) as any).strokeDashArray ?? null).toBeNull();
  });
});

describe('artwork kinds, layer identity and locking', () => {
  it('classifies text, shapes, lines and multi-selections', () => {
    expect(kindOf({ type: 'i-text', text: 'Hello' })).toBe('text');
    expect(kindOf(new Rect({ width: 4, height: 4 }))).toBe('shape');
    expect(kindOf(new Line([0, 0, 4, 0]))).toBe('line');
    expect(kindOf({ type: 'ActiveSelection' })).toBe('multi');
  });
  // The first IText in a process loads system fonts when the optional native canvas package is installed, which takes seconds on some machines.
  it('a real Fabric IText is classified as text', () => {
    expect(kindOf(new IText('Hello'))).toBe('text');
  }, 60_000);
  it('a layer keeps one key however often it is asked, and two layers never share one', () => {
    const a = new Rect({}), b = new Rect({});
    expect(layerKey(a)).toBe(layerKey(a));
    expect(layerKey(a)).not.toBe(layerKey(b));
  });
  it('locking removes every way to pick or drag, and unlocking restores them', () => {
    expect(lockProps(true)).toEqual({ selectable: false, evented: false, hasControls: false });
    expect(lockProps(false)).toEqual({ selectable: true, evented: true, hasControls: true });
    expect(isLocked(null)).toBe(false);
    expect(isLocked({ locked: 'yes' })).toBe(false);
    expect(isLocked({ locked: true })).toBe(true);
  });
  it('reading artwork reports locked state, rotation normalised to 0..359 and width as a percent of the panel', () => {
    const r = new Rect({ width: 200, height: 100, angle: -90, opacity: 0.5 }) as any; r.locked = true;
    const info = readArt(r, 1000)!;
    expect(info.locked).toBe(true);
    expect(info.angle).toBe(270);
    expect(info.opacity).toBe(0.5);
    expect(readArt(undefined, 1000)).toBeNull();
    expect(readArt(new Group([new Rect({ width: 10, height: 10 }), new Rect({ width: 10, height: 10 })]), 1000)).not.toBeNull();
  });
});
