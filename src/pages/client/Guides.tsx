// Guides & Help: a hub of short tutorials, and one article view per guide (/guides/:slug).
import { Link, useParams, Navigate } from 'react-router-dom';
import { Compass, Shirt, Upload, Layers, Route as RouteIcon, ReceiptText, MessageSquare, Phone, Mail, MapPin, ArrowRight, Lightbulb } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import usePageTitle from '../../hooks/usePageTitle';
import { CONTACT } from '../../components/site/config';
import { GUIDES, guideBySlug, type GuideIcon } from './guides/content';

const ICONS: Record<GuideIcon, any> = { start: Compass, designs: Shirt, upload: Upload, sets: Layers, track: RouteIcon, invoice: ReceiptText, chat: MessageSquare };

function Contact() {
  return (
    <Card className="gd-contact" as="section" aria-labelledby="gd-contact-h" title="Talk to VFRB">
      <ul className="gd-contact-list" id="gd-contact-h">
        <li><Phone size={18} aria-hidden="true" /><a href={CONTACT.phoneHref}>{CONTACT.phone}</a><span>Phone</span></li>
        <li><Mail size={18} aria-hidden="true" /><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a><span>Email</span></li>
        <li><MapPin size={18} aria-hidden="true" /><address>{CONTACT.address.join(', ')}</address><span>Address</span></li>
      </ul>
      <p className="gd-contact-more">For a specific order, <Link to="/messages">send a message</Link> so it arrives with the order attached. More in <Link to="/settings?tab=help">Settings, Help and support</Link>.</p>
    </Card>
  );
}

function Hub() {
  usePageTitle('Guides & Help');
  return (
    <div className="cx-page gd-page">
      <PageHeader title="Guides & Help" subtitle="Short, step-by-step answers for ordering with VFRB." />
      <ul className="gd-grid">
        {GUIDES.map(g => { const Icon = ICONS[g.icon]; return (
          <li key={g.slug}>
            <Link to={`/guides/${g.slug}`} className="gd-card">
              <span className="gd-ico" aria-hidden="true"><Icon size={20} strokeWidth={1.9} /></span>
              <strong>{g.title}</strong>
              <span className="gd-sum">{g.summary}</span>
              <span className="gd-meta">{g.minutes} min · {g.steps.length} steps <ArrowRight size={14} aria-hidden="true" /></span>
            </Link>
          </li>); })}
      </ul>
      <div className="gd-bottom">
        <Contact />
        <Card className="gd-extra" as="section" title="Design Studio guide">
          <p>The full how-to for colours, logos, text, layers and sets lives on the public guide.</p>
          <Link to="/guide" className="ui-btn" data-v="secondary">Open the Studio guide <ArrowRight size={16} aria-hidden="true" /></Link>
        </Card>
      </div>
    </div>
  );
}

function Article({ slug }: { slug: string }) {
  const g = guideBySlug(slug);
  usePageTitle(g ? g.title : 'Guides & Help');
  if (!g) return <Navigate to="/guides" replace />;
  const i = GUIDES.findIndex(x => x.slug === slug); const next = GUIDES[(i + 1) % GUIDES.length];
  return (
    <div className="cx-page gd-page">
      <PageHeader back={{ to: '/guides', label: 'Guides & Help' }} title={g.title} subtitle={g.summary} meta={`${g.minutes} min read`} />
      <div className="gd-article">
        <ol className="gd-steps">
          {g.steps.map((s, n) => (
            <li key={s.title} style={{ ['--i' as any]: n }}>
              <span className="gd-n" aria-hidden="true">{n + 1}</span>
              <div><h2>{s.title}</h2><p>{s.body}</p></div>
            </li>
          ))}
        </ol>
        <aside className="gd-side">
          {g.tip && <p className="gd-tip"><Lightbulb size={18} aria-hidden="true" /><span><strong>Tip.</strong> {g.tip}</span></p>}
          {g.cta && <Link to={g.cta.to} className="ui-btn" data-v="primary" data-size="lg">{g.cta.label} <ArrowRight size={18} aria-hidden="true" /></Link>}
          <nav className="gd-next" aria-label="More guides">
            <Link to={`/guides/${next.slug}`}><span>Next guide</span><strong>{next.title}</strong></Link>
            <Link to="/guides">All guides</Link>
          </nav>
        </aside>
      </div>
    </div>
  );
}

export default function Guides() {
  const { slug } = useParams();
  return slug ? <Article slug={slug} /> : <Hub />;
}
