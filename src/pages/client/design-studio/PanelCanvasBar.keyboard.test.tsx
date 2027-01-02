import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PanelCanvasBar from './PanelCanvasBar';

afterEach(cleanup);

// A focusable control before and after the bar, so entering and leaving the toolbar can be seen.
function mount(over: Partial<React.ComponentProps<typeof PanelCanvasBar>> = {}) {
  const setTool = vi.fn();
  const props: React.ComponentProps<typeof PanelCanvasBar> = { tool: 'select', setTool, zoom: 2, setZoom: vi.fn(), grid: false, setGrid: vi.fn(), onFit: vi.fn(), disabled: false, onImage: vi.fn(), onText: vi.fn(), onShape: vi.fn(), onTrim: vi.fn(), ...over };
  render(<><button type="button">before</button><PanelCanvasBar {...props} /><button type="button">after</button></>);
  return { setTool, user: userEvent.setup(), rail: screen.getByRole('toolbar', { name: 'Panel tools' }) };
}
const toolButtons = (rail: HTMLElement) => [...rail.querySelectorAll<HTMLButtonElement>(':scope > button, :scope > .ps-bar-menu > button')];
const names = (rail: HTMLElement) => toolButtons(rail).map(b => b.textContent);
const inTabOrder = (rail: HTMLElement) => toolButtons(rail).filter(b => !b.disabled && b.tabIndex === 0).map(b => b.textContent);
const focused = () => document.activeElement?.textContent;

describe('tool rail is one tab stop with roving focus', () => {
  it('exactly one enabled tool is in the Tab sequence: the selected one', () => {
    const { rail } = mount();
    expect(names(rail)).toEqual(['Select', 'Pan', 'Image', 'Text', 'Shapes', 'Trims']);
    expect(inTabOrder(rail)).toEqual(['Select']);
    expect(toolButtons(rail).filter(b => b.tabIndex === -1)).toHaveLength(5);
  });

  it('Tab enters the toolbar once, and the next Tab leaves it', async () => {
    const { user, rail } = mount();
    await user.click(screen.getByText('before')); await user.tab();
    expect(focused()).toBe('Select');
    await user.tab();
    expect(rail.contains(document.activeElement)).toBe(false);
  });

  it('Arrow Down and Up move focus and the Tab stop; they wrap at the ends', async () => {
    const { user, rail } = mount();
    await user.click(screen.getByText('before')); await user.tab();
    await user.keyboard('{ArrowDown}'); expect(focused()).toBe('Pan'); expect(inTabOrder(rail)).toEqual(['Pan']);
    await user.keyboard('{ArrowDown}'); expect(focused()).toBe('Image');
    await user.keyboard('{ArrowUp}{ArrowUp}'); expect(focused()).toBe('Select');
    await user.keyboard('{ArrowUp}'); expect(focused()).toBe('Trims'); // wraps to the last tool
    await user.keyboard('{ArrowDown}'); expect(focused()).toBe('Select'); // and back to the first
  });

  it('Home and End reach the first and last enabled tools', async () => {
    const { user } = mount();
    await user.click(screen.getByText('before')); await user.tab();
    await user.keyboard('{End}'); expect(focused()).toBe('Trims');
    await user.keyboard('{Home}'); expect(focused()).toBe('Select');
  });

  it('disabled tools are never keyboard targets: Home, End and the arrows skip them', async () => {
    const { user, rail } = mount({ disabled: true }); // Image, Text, Shapes and Trims are disabled
    await user.click(screen.getByText('before')); await user.tab();
    expect(inTabOrder(rail)).toEqual(['Select']);
    await user.keyboard('{ArrowDown}'); expect(focused()).toBe('Pan');
    await user.keyboard('{ArrowDown}'); expect(focused()).toBe('Select'); // Image to Trims are skipped
    await user.keyboard('{End}'); expect(focused()).toBe('Pan');
    await user.keyboard('{Home}'); expect(focused()).toBe('Select');
    expect(toolButtons(rail).filter(b => b.disabled && b.tabIndex === 0)).toEqual([]);
  });

  it('Shift+Tab from the next control returns to the active tool, not the first', async () => {
    const { user, rail } = mount();
    await user.click(screen.getByText('before')); await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}'); expect(focused()).toBe('Image');
    await user.tab(); expect(rail.contains(document.activeElement)).toBe(false);
    await user.tab({ shift: true });
    expect(focused()).toBe('Image');
    await user.tab({ shift: true });
    expect(focused()).toBe('before');
  });

  it('a clicked tool becomes the Tab stop, and the pressed tool is the stop when the bar first appears', async () => {
    const { user, rail } = mount({ tool: 'pan' });
    expect(inTabOrder(rail)).toEqual(['Pan']);
    await user.click(screen.getByRole('button', { name: /^Select$/ }));
    expect(inTabOrder(rail)).toEqual(['Select']);
  });

  it('the Shapes menu keeps its own buttons; arrows inside it do not move the rail', async () => {
    const { user, rail } = mount();
    await user.click(screen.getByRole('button', { name: /^Shapes$/ }));
    const first = rail.querySelector<HTMLButtonElement>('.ps-bar-pop button')!;
    first.focus(); await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(first);
  });
});
