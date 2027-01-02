import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { FabricImage, Rect } from 'fabric';
import PanelArtInspector from './PanelArtInspector';
import { applyAdjust, readArt, NO_ADJUST } from './panelArtOps';

afterEach(cleanup);

function mount(obj: any) {
  const adjust = vi.fn();
  const fn = () => vi.fn();
  render(<PanelArtInspector side="front" sel={readArt(obj, 1000)} count={1} palette={[]} spots={[]} readOnly={false} textEyedropper={null}
    patch={fn()} adjust={adjust} setWidthPct={fn()} placeAt={fn()} alignTo={fn()} onCopy={fn()} onMirror={fn()} onOrder={fn()} onDelete={fn()} onLock={fn()} onArrange={fn()} setCentre={fn()} />);
  return adjust;
}
const image = () => { const o = new FabricImage(document.createElement('canvas')); vi.spyOn(o, 'applyFilters').mockImplementation(() => o as any); return o; };

describe('Adjust image controls', () => {
  it('appear for a selected image and not for other artwork', () => {
    mount(image());
    expect(screen.getByRole('group', { name: 'Adjust image' })).toBeTruthy();
    cleanup();
    mount(new Rect({ width: 10, height: 10 }));
    expect(screen.queryByRole('group', { name: 'Adjust image' })).toBeNull();
  });

  it('a slider sends the whole set of values with that one changed', () => {
    const adjust = mount(image());
    fireEvent.change(screen.getByLabelText('Brightness'), { target: { value: '25' } });
    expect(adjust).toHaveBeenLastCalledWith({ ...NO_ADJUST, b: 25 });
    fireEvent.change(screen.getByLabelText('Blur'), { target: { value: '40' } });
    expect(adjust).toHaveBeenLastCalledWith({ ...NO_ADJUST, blur: 40 });
  });

  it('Greyscale toggles, and shows its state', () => {
    const adjust = mount(image());
    const grey = screen.getByRole('button', { name: 'Greyscale' });
    expect(grey.getAttribute('aria-pressed')).toBe('false');
    grey.click();
    expect(adjust).toHaveBeenLastCalledWith({ ...NO_ADJUST, grey: true });
  });

  it('Reset is disabled until something is adjusted, then sends all zeros', () => {
    mount(image());
    expect((screen.getByRole('button', { name: 'Reset adjustments' }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    const o = image(); applyAdjust(o, { ...NO_ADJUST, c: 30 });
    const adjust = mount(o);
    const reset = screen.getByRole('button', { name: 'Reset adjustments' }) as HTMLButtonElement;
    expect(reset.disabled).toBe(false);
    reset.click();
    expect(adjust).toHaveBeenLastCalledWith(NO_ADJUST);
    expect((screen.getByLabelText('Contrast') as HTMLInputElement).value).toBe('30');
  });
});
