import { describe, it, expect } from 'vitest';
import { withoutFitless } from './fitRules';

describe('withoutFitless', () => {
  it('drops the fitless combo when a real fit exists', () => {
    const l = [{ fit: null, sleeve: 'Short' }, { fit: 'female', sleeve: 'Short' }];
    expect(withoutFitless(l)).toEqual([{ fit: 'female', sleeve: 'Short' }]);
  });
  it('keeps a family that only has fitless combos', () => {
    const l = [{ fit: null, sleeve: 'Long' }];
    expect(withoutFitless(l)).toEqual(l);
  });
});
