import { describe, it, expect } from 'vitest';
import { isBlankPixels } from './blankImage';

const px = (...p: number[][]) => Uint8ClampedArray.from(p.flat());

describe('isBlankPixels', () => {
  it('flags a fully transparent canvas export', () => expect(isBlankPixels(px([0, 0, 0, 0], [0, 0, 0, 0], [9, 9, 9, 0]))).toBe(true));
  it('flags a single opaque flat colour', () => expect(isBlankPixels(px([255, 255, 255, 255], [254, 255, 255, 255]))).toBe(true));
  it('keeps a garment shape on a transparent ground', () => expect(isBlankPixels(px([0, 0, 0, 0], [29, 45, 90, 255], [29, 45, 90, 255], [0, 0, 0, 0]))).toBe(false));
  it('keeps an opaque render with detail', () => expect(isBlankPixels(px([255, 255, 255, 255], [29, 45, 90, 255]))).toBe(false));
  it('does not call empty input blank', () => expect(isBlankPixels(new Uint8ClampedArray())).toBe(false));
});
