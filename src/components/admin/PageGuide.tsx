import { useLocation } from 'react-router-dom';
import HowTo from './HowTo';
import { GUIDES, guideFor } from './guides';

// "?" button for the current admin page; pass `k` for a section that has its own guide (e.g. a tab).
export default function PageGuide({ k }: { k?: string }) {
  const { pathname } = useLocation();
  const g = (k && GUIDES[k]) || guideFor(pathname);
  return g ? <HowTo key={k ?? pathname.split('/').slice(0, 3).join('/')} title={g.title} steps={g.steps} footer={g.footer} /> : null;
}
