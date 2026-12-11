import fs from 'node:fs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { StepDesign, StepReview } from './WizardSteps';
import { REFERENCE_NOT_STORED } from './studioSetOrder';
import { INIT } from './orderForm';

vi.mock('axios', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: {} })) } }));

// The server saves no reference file on a Design Studio order, so no Studio screen may promise it was sent.
const read = (p: string) => fs.readFileSync(`src/pages/client/${p}`, 'utf8');

afterEach(cleanup);

describe('Studio order reference file', () => {
  it('the wizard says the attached file is not received', () => {
    const file = new File(['%PDF-1.4'], 'sketch.pdf', { type: 'application/pdf' });
    render(<StepDesign uid="t" studio={{ garment: 'Dress' }} form={{ ...INIT, design_ref_file: file }} set={() => {}} errors={{}} onOpenStudio={() => {}} />);
    expect(screen.getByText(REFERENCE_NOT_STORED)).toBeTruthy();
    expect(screen.queryByText(/Sent with your order/)).toBeNull();
  });
  it('the review step names the file and says it is not sent', () => {
    const file = new File(['%PDF-1.4'], 'sketch.pdf', { type: 'application/pdf' });
    render(<StepReview studio={{ garment: 'Dress' }} form={{ ...INIT, garment_type: 'Dress', design_ref_file: file }} set={() => {}} onEdit={() => {}} />);
    expect(screen.getByText('sketch.pdf')).toBeTruthy();
    expect(screen.getByText(REFERENCE_NOT_STORED)).toBeTruthy();
  });
  it('the Studio upload and picker screens make no sending promise', () => {
    for (const f of ['design-studio/LogoAssets.tsx', 'design-studio/GarmentPicker.tsx']) {
      expect(read(f)).not.toMatch(/goes with your order|Sent with your next order/);
    }
  });
  it('the Studio no longer offers a reference attach that the server would drop', () => {
    for (const f of ['design-studio/LogoAssets.tsx', 'design-studio/GarmentPicker.tsx', 'design-studio/useLogoUpload.ts', 'DesignStudio.tsx']) {
      expect(read(f)).not.toMatch(/Reference for VFRB|Attach a reference|REFERENCE_NOT_STORED|setDesignRef|attachReference|uploadReference|attachRefused|attachPhoto/);
    }
  });
  it('the Order Wizard keeps its own customer-submitted garment reference, validation and approval gate', () => {
    expect(read('order-wizard/studioSetOrder.ts')).toMatch(/design_ref_file/);
    expect(read('order-wizard/WizardSteps.tsx')).toMatch(/design_ref_file/);
    expect(read('OrderWizard.tsx')).toMatch(/peekDesignRef/);
    expect(read('order-wizard/setOrder.ts')).toMatch(/reference_validation_id/); // the uploaded-reference path with its approved-pair check
    expect(read('../../utils/studioHandoff.ts')).toMatch(/peekDesignRef/);
  });
});
