// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { bindUndoKeys } from './panelStage';

const press = (init: KeyboardEventInit, target: EventTarget = document.body) => {
  const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
};

describe('undo and redo keys', () => {
  let off: (() => void) | null = null;
  afterEach(() => { off?.(); off = null; document.body.innerHTML = ''; });
  const bind = () => { const back = vi.fn(), forward = vi.fn(); off = bindUndoKeys(back, forward); return { back, forward }; };

  it('Ctrl+Z and Cmd+Z undo, and the key is claimed from the browser', () => {
    const { back, forward } = bind();
    expect(press({ key: 'z', ctrlKey: true }).defaultPrevented).toBe(true);
    expect(press({ key: 'Z', metaKey: true }).defaultPrevented).toBe(true);
    expect(back).toHaveBeenCalledTimes(2);
    expect(forward).not.toHaveBeenCalled();
  });

  it('Ctrl+Y and Ctrl+Shift+Z redo', () => {
    const { back, forward } = bind();
    press({ key: 'y', ctrlKey: true });
    press({ key: 'Z', ctrlKey: true, shiftKey: true });
    expect(forward).toHaveBeenCalledTimes(2);
    expect(back).not.toHaveBeenCalled();
  });

  it('a bare Z, a bare Y and other Ctrl shortcuts do nothing and are not swallowed', () => {
    const { back, forward } = bind();
    for (const init of [{ key: 'z' }, { key: 'y' }, { key: 'c', ctrlKey: true }, { key: 's', metaKey: true }]) expect(press(init).defaultPrevented).toBe(false);
    expect(back).not.toHaveBeenCalled();
    expect(forward).not.toHaveBeenCalled();
  });

  it('text fields keep their own undo', () => {
    const { back, forward } = bind();
    const area = document.body.appendChild(document.createElement('textarea'));
    const text = Object.assign(document.body.appendChild(document.createElement('input')), { type: 'text' });
    for (const t of [area, text]) { expect(press({ key: 'z', ctrlKey: true }, t).defaultPrevented).toBe(false); press({ key: 'y', ctrlKey: true }, t); }
    expect(back).not.toHaveBeenCalled();
    expect(forward).not.toHaveBeenCalled();
  });

  it('a non-text control such as a button still lets the panel undo', () => {
    const { back } = bind();
    const btn = document.body.appendChild(document.createElement('button'));
    press({ key: 'z', ctrlKey: true }, btn);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('unbinding stops every key, and binding twice does not double-fire after the first is removed', () => {
    const first = bind();
    off!();
    press({ key: 'z', ctrlKey: true });
    expect(first.back).not.toHaveBeenCalled();
    const second = bind();
    press({ key: 'z', ctrlKey: true });
    expect(second.back).toHaveBeenCalledTimes(1);
    expect(first.back).not.toHaveBeenCalled();
  });
});
