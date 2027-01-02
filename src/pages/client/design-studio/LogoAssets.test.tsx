import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import LogoAssets from './LogoAssets';

afterEach(cleanup);
const logo = { mode: 'logo', setMode: () => {}, kind: 'logo', setKind: () => {}, status: { phase: 'idle' }, upload: () => {}, dismiss: () => {}, confirm: () => {}, setUseAs: () => {}, preferUseAs: () => {}, addOriginal: () => {}, trace: null };

describe('Logo panel', () => {
  it('offers logo upload and placements, and no reference-for-VFRB card', () => {
    render(<LogoAssets cfg={{ garment: 'Scrub Top', sleeve: '3/4', fit: 'unisex' }} logo={logo}/>);
    expect(screen.getByText(/Drop a logo or click to browse/)).toBeTruthy();
    expect(screen.getByText('Place on')).toBeTruthy();
    expect(screen.queryByText(/Reference for VFRB/)).toBeNull();
    expect(screen.queryByText(/Attach a reference/)).toBeNull();
    expect(screen.queryByText(/does not receive this file/)).toBeNull();
  });
});
