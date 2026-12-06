import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ModelNotice from './ModelNotice';

const problem = { url: '/models/x.glb', kind: 'missing' as const, garment: 'scrub-top' };

describe('ModelNotice', () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it('renders nothing without problems', () => {
    const { container } = render(<ModelNotice problems={[]} attempt={0} onRetry={() => {}}/>);
    expect(container).toBeEmptyDOMElement();
  });
  it('says the design is safe and offers a retry', () => {
    const onRetry = vi.fn();
    render(<ModelNotice problems={[problem]} attempt={0} onRetry={onRetry}/>);
    expect(screen.getByRole('alert')).toHaveTextContent('Your design is safe');
    screen.getByRole('button', { name: /try the 3d model again/i }).click();
    expect(onRetry).toHaveBeenCalledOnce();
  });
  it('names VITE_MODEL_BASE_URL when it is not configured', () => {
    vi.stubEnv('VITE_MODEL_BASE_URL', '');
    render(<ModelNotice problems={[problem]} attempt={0} onRetry={() => {}}/>);
    expect(screen.getByRole('alert')).toHaveTextContent('VITE_MODEL_BASE_URL');
  });
  it('does not blame the env var when it is configured', () => {
    vi.stubEnv('VITE_MODEL_BASE_URL', 'https://example.invalid/models');
    render(<ModelNotice problems={[problem]} attempt={0} onRetry={() => {}}/>);
    expect(screen.getByRole('alert')).not.toHaveTextContent('VITE_MODEL_BASE_URL');
  });
});
