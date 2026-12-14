export type CompanyView = { name: string; tagline: string; address: string; phone: string; email: string };

// Settings > Company wins when filled in; blank fields keep the defaults.
export function mergeCompany(defaults: { name: string; tagline: string; address: string }, saved: any): CompanyView {
  const pick = (v: unknown, fallback = '') => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
  return {
    name: pick(saved?.company_name, defaults.name),
    tagline: defaults.tagline,
    address: pick(saved?.address, defaults.address),
    phone: pick(saved?.contact_number),
    email: pick(saved?.contact_email),
  };
}
