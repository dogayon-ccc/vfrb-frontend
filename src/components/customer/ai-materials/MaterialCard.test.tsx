import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MaterialCard } from './MaterialCard';
import type { MaterialLine } from '../../../utils/aiMaterials';

const line = (over: Partial<MaterialLine> = {}): MaterialLine => ({
  key: 'k', recId: 1, materialId: 2, name: 'Cotton-Poly Blend Fabric (Navy)', category: 'Fabric', unit: 'yard', reason: 'Durable.', description: '',
  materialCode: null, imageUrl: null, colourMatch: null, specFit: null, ...over,
});

describe('MaterialCard picture honesty', () => {
  it('seeded stock image is labelled as a reference photo, not VFRB inventory', () => {
    render(<MaterialCard line={line({ imageUrl: 'https://api.test/material-images/MAT-FAB-002.webp' })}/>);
    expect(screen.getByRole('img', { name: /reference photo/i })).toBeInTheDocument();
    expect(screen.getByText('Reference photo')).toBeInTheDocument();
    expect(screen.getByText(/not VFRB’s inventory. Colour and weave may differ/)).toBeInTheDocument();
    expect(screen.queryByText('VFRB photo')).not.toBeInTheDocument();
  });
  it('a /storage upload is labelled as a VFRB photo', () => {
    render(<MaterialCard line={line({ imageUrl: 'https://api.test/storage/materials/navy.jpg' })}/>);
    expect(screen.getByText('VFRB photo')).toBeInTheDocument();
    expect(screen.queryByText(/not VFRB’s inventory/)).not.toBeInTheDocument();
  });
  it('no photo → an illustration that says it is not a photo', () => {
    render(<MaterialCard line={line()}/>);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Illustration')).toBeInTheDocument();
    expect(screen.getByText(/No photo available/)).toBeInTheDocument();
  });
  it('a seeded file that is not a material picture falls back to the illustration', () => {
    render(<MaterialCard line={line({ imageUrl: 'https://api.test/material-images/MAT-FAB-012.webp' })}/>);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Illustration')).toBeInTheDocument();
  });
  it('a photo that fails to load switches to the labelled illustration', () => {
    render(<MaterialCard line={line({ imageUrl: 'https://api.test/material-images/MAT-FAB-002.webp' })}/>);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Illustration')).toBeInTheDocument();
    expect(screen.queryByText('Reference photo')).not.toBeInTheDocument();
  });
  it('shows the material type on the picture', () => {
    render(<MaterialCard line={line({ category: 'Thread', name: 'Navy Thread' })}/>);
    expect(screen.getByText('Thread')).toBeInTheDocument();
  });
});

describe('MaterialCard explanation', () => {
  it('ties the reason to the customer’s garment, hedged', () => {
    render(<MaterialCard line={line()} garment="Polo Shirt"/>);
    expect(screen.getByText('Why it may suit your Polo Shirt')).toBeInTheDocument();
    expect(screen.getByText('Durable.')).toBeInTheDocument();
  });
  it('falls back to a generic heading without a garment', () => {
    render(<MaterialCard line={line()}/>);
    expect(screen.getByText('Why this was suggested')).toBeInTheDocument();
  });
  it('says so when no reason was recorded instead of inventing one', () => {
    render(<MaterialCard line={line({ reason: '' })} garment="Polo Shirt"/>);
    expect(screen.getByText('No reason was recorded for this material.')).toBeInTheDocument();
  });
  it('never renders quantity, price or stock wording', () => {
    const { container } = render(<MaterialCard line={line()} garment="Polo Shirt"/>);
    expect(container.textContent).not.toMatch(/₱|\bPHP\b|in stock|yards? needed|per garment/i);
  });
});
