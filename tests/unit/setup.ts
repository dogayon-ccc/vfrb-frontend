import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// React reports a wrong icon prop or bad markup only as a console warning; make those fail the test instead.
const BAD = /is unrecognized in this browser|validateDOMNesting|Invalid DOM property|unique "key" prop/;
let bad: string[] = [];
beforeEach(() => {
  bad = [];
  const real = console.error;
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { const m = a.map(String).join(' '); if (BAD.test(m)) bad.push(m.split('\n')[0]); else real(...a); });
});
afterEach(() => {
  cleanup(); sessionStorage.clear(); vi.restoreAllMocks();
  if (bad.length) throw new Error(`React warning(s) during test:\n${bad.join('\n')}`);
});
