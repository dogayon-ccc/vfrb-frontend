import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import PanelSleeveSwitch from './PanelSleeveSwitch';

// Pilot assets are hidden by a build-time flag; these tests look up the real registry with pilot assets allowed.
vi.mock('./studioAssets', async (orig) => { const m: any = await orig(); return { ...m, uvBakedAssetFor: (g: any, s: any, f: any) => m.uvBakedAssetFor(g, s, f, true) }; });

afterEach(cleanup);

describe('panel editor sleeve pills', () => {
  it('tag the sleeve that has no flat panels for this fit, and only that one', () => {
    render(<PanelSleeveSwitch garment="Scrub Top" sleeve="Short" fit="male" onPick={() => {}}/>);
    const short = screen.getByRole('button', { name: /^Short sleeve$/ });
    expect(short.textContent).toBe('Short sleeve');
    expect(short.getAttribute('title')).toBeNull();
    const three = screen.getByRole('button', { name: /^3\/4 sleeve Standard$/ });
    expect(three.getAttribute('title')).toMatch(/opens in the standard editor/);
  });
  it('picks another sleeve on a tap and ignores a tap on the current one', () => {
    const onPick = vi.fn();
    render(<PanelSleeveSwitch garment="Scrub Top" sleeve="Short" fit="male" onPick={onPick}/>);
    screen.getByRole('button', { name: /^Short sleeve$/ }).click();
    expect(onPick).not.toHaveBeenCalled();
    screen.getByRole('button', { name: /3\/4 sleeve/ }).click();
    expect(onPick).toHaveBeenCalledWith('3/4');
  });
});
