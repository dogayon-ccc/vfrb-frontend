import { useEffect, useState } from 'react';
import axios from 'axios';
import { COMPANY } from '../utils/company';
import { mergeCompany } from '../utils/companyProfile';

let cached: any = null;

// Company details saved under Settings > Company; the built-in defaults fill whatever is still empty.
export default function useCompany() {
  const [saved, setSaved] = useState<any>(cached);
  useEffect(() => {
    if (cached) return undefined;
    let off = false;
    axios.get('/api/admin/settings/company').then((r) => { cached = r.data; if (!off) setSaved(r.data); }).catch(() => {});
    return () => { off = true; };
  }, []);
  return mergeCompany(COMPANY, saved);
}
