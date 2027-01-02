import { describe, it, expect } from 'vitest';
import { smoothPath } from './smoothPath';
import { pieceCaptions } from './panelCaptions';

const pts = (d: string) => (d.match(/-?[\d.]+,-?[\d.]+/g) ?? []).map(t => t.split(',').map(Number));

describe('smoothPath', () => {
  it('flattens a saw-tooth edge without shrinking the piece', () => {
    const saw = Array.from({ length: 41 }, (_, i) => `${(i % 2) * 0.03},${(i * 0.025).toFixed(3)}`);
    const out = pts(smoothPath(`M${saw.join(' L')} L0.4,1 L0.4,0 Z`));
    const left = out.filter(([x, y]) => x < 0.2 && y > 0.1 && y < 0.9).map(([x]) => x);
    expect(Math.max(...left) - Math.min(...left)).toBeLessThan(0.012);
    expect(Math.max(...out.map(p => p[0]))).toBeGreaterThan(0.39);
  });
});

describe('pieceCaptions', () => {
  const body = [{ id: 'b', part: 'body', d: 'M-0.5,-0.5 L0.5,-0.5 L0.5,0.5 Z' }] as any;
  const frame = { x0: -1, x1: 1, y0: -1, y1: 1 };
  it('says where the sleeves are when the back has none', () => {
    expect(pieceCaptions(body, frame, 'back', { parts: [{ node: 'sleeve_l' }] })[0].text).toBe('Back (sleeves are on Front)');
    expect(pieceCaptions(body, frame, 'back', { parts: [{ node: 'body' }] })[0].text).toBe('Back');
  });
});
