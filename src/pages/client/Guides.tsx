// Help & Support: the single help destination — guides, FAQ and policies, contact and feedback. One article view per guide (/guides/:slug).
import { useEffect } from 'react';
import { Link, useParams, Navigate, useLocation } from 'react-router-dom';
import { Compass, Shirt, Upload, Layers, Route as RouteIcon, ReceiptText, MessageSquare, Phone, Mail, MapPin, ArrowRight, Lightbulb, CircleHelp, ScrollText, ShieldCheck, BookOpen } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import usePageTitle from '../../hooks/usePageTitle';
import { CONTACT } from '../../components/site/config';
import FeedbackSection from './settings/FeedbackSection';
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
      <p className="gd-contact-more">For a specific order, <Link to="/messages">send a message</Link> so it arrives with the order attached.</p>
    </Card>
  );
}

// Public guides and policies, previously listed under Settings > Help and support.
const MORE = [
  { to: '/design-studio?help=howto', icon: BookOpen, label: 'Design Studio how-to guides', hint: 'Colour, logos, text, layers, sets and ordering' },
  { to: '/guide', icon: Compass, label: 'How ordering works', hint: 'Design, order, track' },
  { to: '/faq', icon: CircleHelp, label: 'FAQ', hint: 'Common questions' },
  { to: '/terms', icon: ScrollText, label: 'Terms of Service', hint: 'Order and payment terms' },
  { to: '/privacy', icon: ShieldCheck, label: 'Privacy Policy', hint: 'How your data is handled' },
];

function Hub() {
  usePageTitle('Help & Support');
  const { hash } = useLocation();
  useEffect(() => { if (hash === '#feedback') document.getElementById('feedback')?.scrollIntoView({ block: 'start' }); }, [hash]);
  return (
    <div className="cx-page gd-page">
      <PageHeader title="Help & Support" subtitle="Step-by-step guides, answers, policies, and a way to reach VFRB." />
      <h2 className="gd-h">Guides</h2>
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
        <Card className="gd-extra" as="section" title="FAQ, policies and public guides" padding="none">
          <ul className="gd-more">
            {MORE.map(m => (
              <li key={m.to}><Link to={m.to}><m.icon size={18} aria-hidden="true" /><span><b>{m.label}</b><small>{m.hint}</small></span><ArrowRight size={14} aria-hidden="true" /></Link></li>
            ))}
          </ul>
        </Card>
        <section id="feedback" className="gd-feedback" aria-labelledby="gd-feedback-h">
          <h2 id="gd-feedback-h" className="gd-h">Report a problem or suggest an idea</h2>
          <FeedbackSection />
        </section>
      </div>
    </div>
  );
}

function Article({ slug }: { slug: string }) {
  const g = guideBySlug(slug);
  usePageTitle(g ? g.title : 'Help & Support');
  if (!g) return <Navigate to="/guides" replace />;
  const i = GUIDES.findIndex(x => x.slug === slug); const next = GUIDES[(i + 1) % GUIDES.length];
  return (
    <div className="cx-page gd-page">
      <PageHeader back={{ to: '/guides', label: 'Help & Support' }} title={g.title} subtitle={g.summary} meta={`${g.minutes} min read`} />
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
