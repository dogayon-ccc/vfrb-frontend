// Business uniform layouts: name plates, IDs, clinic, hospitality, corporate, school and work-wear compositions. Original artwork made of the
// same ordinary shape and text layers as layoutLibrary, so each one stays editable. Words in capitals are placeholders the customer replaces.
// Nothing here uses a real company, school or hospital name or mark.
import type { Layout, LayoutItem } from './layoutLibrary';

const NAVY = '#1F3A5F', INK = '#1B2A4A', GOLD = '#C9A227', WHITE = '#FFFFFF', RED = '#B3262E', TEAL = '#0F7C8A', CHAR = '#2B2F36', SILVER = '#C9CDD2', HIVIS = '#F2C200', GREEN = '#2E6B4A';
const S = (shape: string, fx: number, fy: number, w: number, color: string, name: string, extra: Partial<LayoutItem> = {}): LayoutItem => ({ kind: 'shape', shape, fx, fy, w, color, name, ...extra });
const T = (text: string, fx: number, fy: number, w: number, color: string, name: string, font: string): LayoutItem => ({ kind: 'text', text, fx, fy, w, color, name, font });
const r2 = (n: number) => Math.round(n * 1000) / 1000;
const row = (n: number, x0: number, dx: number, make: (i: number, fx: number) => LayoutItem): LayoutItem[] => Array.from({ length: n }, (_, i) => make(i, r2(x0 + dx * i)));

export const BUSINESS_CATEGORIES = ['Name & ID', 'Medical', 'Industrial', 'Hospitality', 'Corporate', 'School'] as const;

export const BUSINESS_LAYOUTS: Layout[] = [
  // Name & ID: wearer's left chest (viewer's right), where staff name plates are worn.
  { id: 'name-plate', name: 'Name plate', note: 'Rounded plate with a surname', cat: 'Name & ID', zone: 'body', face: 'front', items: [
    S('roundrect', 0.7, 0.22, 0.3, NAVY, 'Plate', { h: 0.07 }), T('DELA CRUZ', 0.7, 0.22, 0.04, WHITE, 'Surname', 'Montserrat')] },
  { id: 'name-plate-role', name: 'Name and role', note: 'Surname over a job title', cat: 'Name & ID', zone: 'body', face: 'front', items: [
    S('roundrect', 0.7, 0.235, 0.32, CHAR, 'Plate', { h: 0.1 }), T('DELA CRUZ', 0.7, 0.215, 0.042, WHITE, 'Surname', 'Montserrat'), T('SUPERVISOR', 0.7, 0.26, 0.028, GOLD, 'Role', 'Oswald')] },
  { id: 'name-two-line', name: 'Name, no plate', note: 'First name over a surname', cat: 'Name & ID', zone: 'body', face: 'front', items: [
    T('MARIA', 0.7, 0.2, 0.04, INK, 'First name', 'Montserrat'), T('SANTOS', 0.7, 0.245, 0.055, INK, 'Surname', 'Oswald'), S('line', 0.7, 0.285, 0.2, GOLD, 'Rule')] },
  { id: 'id-box', name: 'Employee ID box', note: 'Framed box with an ID number', cat: 'Name & ID', zone: 'body', face: 'front', items: [
    S('rect', 0.7, 0.23, 0.28, INK, 'Frame', { h: 0.09 }), S('rect', 0.7, 0.23, 0.265, WHITE, 'Field', { h: 0.078 }), T('ID NO. 0000', 0.7, 0.23, 0.03, INK, 'ID number', 'JetBrains Mono')] },
  { id: 'name-badge-dept', name: 'Name and department', note: 'Plate with a department stripe', cat: 'Name & ID', zone: 'body', face: 'front', items: [
    S('rect', 0.7, 0.24, 0.3, WHITE, 'Plate', { h: 0.09 }), S('rect', 0.7, 0.2, 0.3, TEAL, 'Stripe', { h: 0.022 }), T('SANTOS', 0.7, 0.235, 0.04, INK, 'Surname', 'Montserrat'), T('FRONT DESK', 0.7, 0.268, 0.024, TEAL, 'Department', 'Oswald')] },

  // Medical: clinic and ward wear. The cross is two ordinary bars, not a protected emblem.
  { id: 'med-cross', name: 'Clinic cross', note: 'Red cross in a white disc', cat: 'Medical', zone: 'body', face: 'front', uw: true, items: [
    S('circle', 0.7, 0.3, 0.2, WHITE, 'Disc'), S('rect', 0.7, 0.3, 0.05, TEAL, 'Upright', { h: 0.13 }), S('rect', 0.7, 0.3, 0.13, TEAL, 'Crossbar', { h: 0.05 })] },
  { id: 'med-ward-plate', name: 'Ward plate', note: 'Teal plate with the ward name', cat: 'Medical', zone: 'body', face: 'front', items: [
    S('roundrect', 0.7, 0.22, 0.32, TEAL, 'Plate', { h: 0.07 }), T('WARD 3', 0.7, 0.22, 0.045, WHITE, 'Ward', 'Montserrat')] },
  { id: 'med-department', name: 'Department and name', note: 'Department over a nurse name', cat: 'Medical', zone: 'body', face: 'front', items: [
    T('PEDIATRICS', 0.7, 0.2, 0.035, TEAL, 'Department', 'Oswald'), S('line', 0.7, 0.232, 0.28, TEAL, 'Rule'), T('RN SANTOS', 0.7, 0.268, 0.045, INK, 'Name', 'Montserrat')] },
  { id: 'med-back-service', name: 'Back: service title', note: 'Hospital and service on the back', cat: 'Medical', zone: 'body', face: 'back', items: [
    T('CITY HOSPITAL', 0.5, 0.16, 0.085, TEAL, 'Hospital', 'Montserrat'), S('line', 0.5, 0.215, 0.6, TEAL, 'Rule'), T('NURSING SERVICE', 0.5, 0.255, 0.05, INK, 'Service', 'Oswald')] },
  { id: 'med-sleeve-stripe', name: 'Sleeve rank stripes', note: 'Two bands for seniority', cat: 'Medical', zone: 'sleeveL', face: 'front', items: [
    S('rect', 0.5, 0.72, 0.85, TEAL, 'Band', { h: 0.06 }), S('rect', 0.5, 0.82, 0.85, TEAL, 'Band', { h: 0.06 })] },

  // Industrial: work wear. Reflective bands are drawn as plain colour; real reflective tape is confirmed with VFRB.
  { id: 'work-hivis-bands', name: 'Hi-vis bands', note: 'Two bands and two shoulder straps', cat: 'Industrial', zone: 'body', face: 'any', items: [
    S('rect', 0.5, 0.62, 0.96, SILVER, 'Band upper', { h: 0.04 }), S('rect', 0.5, 0.72, 0.96, SILVER, 'Band lower', { h: 0.04 }),
    S('rect', 0.27, 0.34, 0.07, SILVER, 'Strap left', { h: 0.5 }), S('rect', 0.73, 0.34, 0.07, SILVER, 'Strap right', { h: 0.5 })] },
  { id: 'work-hem-bands', name: 'Reflective hem bands', note: 'Two bands above the hem', cat: 'Industrial', zone: 'body', face: 'any', items: [
    S('rect', 0.5, 0.84, 0.96, SILVER, 'Band', { h: 0.035 }), S('rect', 0.5, 0.91, 0.96, SILVER, 'Band', { h: 0.035 })] },
  { id: 'work-company', name: 'Company name', note: 'Bold name over a yellow rule', cat: 'Industrial', zone: 'body', face: 'front', items: [
    T('COMPANY', 0.5, 0.2, 0.15, CHAR, 'Name', 'Anton'), S('rect', 0.5, 0.265, 0.55, HIVIS, 'Rule', { h: 0.014 })] },
  { id: 'work-shield', name: 'Safety shield', note: 'Shield with a company word', cat: 'Industrial', zone: 'body', face: 'front', items: [
    S('badge', 0.7, 0.21, 0.22, CHAR, 'Shield'), T('SAFE', 0.7, 0.21, 0.05, HIVIS, 'Word', 'Anton')] },
  { id: 'work-back-crew', name: 'Back: crew title', note: 'Crew name with a department line', cat: 'Industrial', zone: 'body', face: 'back', items: [
    T('CREW', 0.5, 0.2, 0.2, CHAR, 'Crew', 'Anton'), S('rect', 0.5, 0.29, 0.6, HIVIS, 'Rule', { h: 0.014 }), T('MAINTENANCE', 0.5, 0.34, 0.075, CHAR, 'Department', 'Oswald')] },
  { id: 'work-hazard-band', name: 'Hazard band', note: 'Slanted yellow bars on a dark band', cat: 'Industrial', zone: 'body', face: 'any', items: [
    S('rect', 0.5, 0.88, 0.94, CHAR, 'Band', { h: 0.05 }), ...row(9, 0.1, 0.1, (_, fx) => S('rect', fx, 0.88, 0.035, HIVIS, 'Bar', { h: 0.05, angle: -45 }))] },

  // Hospitality: restaurant, hotel and service staff.
  { id: 'hosp-name-plate', name: 'Service name plate', note: 'Dark plate with a gold name', cat: 'Hospitality', zone: 'body', face: 'front', items: [
    S('roundrect', 0.7, 0.22, 0.3, CHAR, 'Plate', { h: 0.07 }), T('MARIA', 0.7, 0.22, 0.045, GOLD, 'Name', 'Cinzel')] },
  { id: 'hosp-venue', name: 'Venue title', note: 'Venue name, rule and year', cat: 'Hospitality', zone: 'body', face: 'front', items: [
    T('THE GRILL ROOM', 0.5, 0.28, 0.07, CHAR, 'Venue', 'Cinzel'), S('line', 0.5, 0.335, 0.5, GOLD, 'Rule'), T('EST. 2010', 0.5, 0.37, 0.035, CHAR, 'Year', 'Montserrat')] },
  { id: 'hosp-service-stars', name: 'Service stars', note: 'Five stars for years of service', cat: 'Hospitality', zone: 'body', face: 'front', items: row(5, 0.56, 0.07, (i, fx) => S('star', fx, 0.2, 0.06, GOLD, `Star ${i + 1}`)) },
  { id: 'hosp-back-kitchen', name: 'Back: kitchen title', note: 'Large word with the year under it', cat: 'Hospitality', zone: 'body', face: 'back', items: [
    T('KITCHEN', 0.5, 0.2, 0.14, CHAR, 'Title', 'Anton'), S('line', 0.5, 0.275, 0.5, GOLD, 'Rule'), T('EST. 2010', 0.5, 0.31, 0.045, CHAR, 'Year', 'Montserrat')] },
  { id: 'hosp-crest', name: 'Hotel crest', note: 'Ring, initial and a title', cat: 'Hospitality', zone: 'body', face: 'front', uw: true, items: [
    S('circle', 0.5, 0.5, 0.3, GOLD, 'Ring'), S('circle', 0.5, 0.5, 0.26, CHAR, 'Disc'), T('H', 0.5, 0.5, 0.15, GOLD, 'Initial', 'Cinzel'), T('GRAND HOTEL', 0.5, 0.78, 0.07, CHAR, 'Title', 'Cinzel')] },

  // Corporate: office and front-of-house.
  { id: 'corp-logo-dept', name: 'Logo and department', note: 'Round logo over a department', cat: 'Corporate', zone: 'body', face: 'front', items: [
    S('circle', 0.7, 0.2, 0.12, NAVY, 'Logo'), T('C', 0.7, 0.2, 0.075, WHITE, 'Initial', 'Montserrat'), T('FINANCE', 0.7, 0.275, 0.038, NAVY, 'Department', 'Montserrat')] },
  { id: 'corp-monogram-rule', name: 'Initials and rule', note: 'Serif initials over a rule', cat: 'Corporate', zone: 'body', face: 'front', items: [
    T('ABC', 0.7, 0.2, 0.075, NAVY, 'Initials', 'Cinzel'), S('line', 0.7, 0.245, 0.22, GOLD, 'Rule')] },
  { id: 'corp-back-company', name: 'Back: company title', note: 'Company name, rule and tagline', cat: 'Corporate', zone: 'body', face: 'back', items: [
    T('COMPANY NAME', 0.5, 0.17, 0.085, NAVY, 'Company', 'Montserrat'), S('line', 0.5, 0.225, 0.6, GOLD, 'Rule'), T('Professional Services', 0.5, 0.265, 0.04, CHAR, 'Tagline', 'Lora')] },
  { id: 'corp-tagline-chest', name: 'Centre tagline', note: 'Company over a one-line tagline', cat: 'Corporate', zone: 'body', face: 'front', items: [
    T('COMPANY', 0.5, 0.28, 0.1, NAVY, 'Company', 'Montserrat'), T('Service you can trust', 0.5, 0.34, 0.038, CHAR, 'Tagline', 'Lora')] },

  // School: grade, batch and section marks. No sports teams.
  { id: 'school-grade', name: 'Grade badge', note: 'Round badge with the grade number', cat: 'School', zone: 'body', face: 'front', uw: true, items: [
    S('circle', 0.7, 0.26, 0.17, RED, 'Badge'), T('10', 0.7, 0.26, 0.09, WHITE, 'Grade', 'Bebas Neue'), T('GRADE', 0.7, 0.4, 0.04, INK, 'Label', 'Montserrat')] },
  { id: 'school-crest', name: 'School crest', note: 'Shield, star and school initials', cat: 'School', zone: 'body', face: 'front', items: [
    S('badge', 0.7, 0.21, 0.2, GREEN, 'Shield'), S('star', 0.7, 0.19, 0.08, GOLD, 'Star'), T('SCHOOL', 0.7, 0.285, 0.035, GREEN, 'Name', 'Oswald')] },
  { id: 'school-back-batch', name: 'Back: batch and section', note: 'Batch year over a section', cat: 'School', zone: 'body', face: 'back', items: [
    T('BATCH 2026', 0.5, 0.2, 0.1, INK, 'Batch', 'Oswald'), S('line', 0.5, 0.26, 0.55, GOLD, 'Rule'), T('SECTION A', 0.5, 0.3, 0.06, INK, 'Section', 'Montserrat')] },
  { id: 'school-sleeve-chevrons', name: 'Sleeve chevrons', note: 'Three stacked chevrons for year level', cat: 'School', zone: 'sleeveL', face: 'front', items: [
    S('triangle', 0.5, 0.5, 0.4, GOLD, 'Chevron 1'), S('triangle', 0.5, 0.64, 0.4, GOLD, 'Chevron 2'), S('triangle', 0.5, 0.78, 0.4, GOLD, 'Chevron 3')] },
];
