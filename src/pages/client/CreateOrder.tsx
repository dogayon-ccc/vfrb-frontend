// The one entry for starting an order: design in the Studio, or upload a reference for VFRB to check.
import { Link } from 'react-router-dom';
import { Palette, Upload, ArrowRight, Check } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import usePageTitle from '../../hooks/usePageTitle';
import AfterSubmit from './order-wizard/AfterSubmit';

export default function CreateOrder() {
  usePageTitle('Create order');
  return (
    <div className="cx-page co-page">
      <PageHeader title="Create an order" subtitle="Choose how to start. Both ways finish with the same steps: sizes, delivery and submit." />

      <div className="co-grid">
        <Card className="co-card" as="section" aria-labelledby="co-studio-h">
          <span className="co-ico" aria-hidden="true"><Palette size={22} strokeWidth={1.9} /></span>
          <div className="co-tag">Recommended</div>
          <h2 id="co-studio-h">Design it in the Studio</h2>
          <p className="co-lead">Choose garments, colours, logos and text, with front and back views. Your design is saved and goes with the order.</p>
          <ul className="co-list">
            <li>Nothing to enter twice at order time</li>
            <li>Find it again in My Designs, or reorder it later</li>
            <li>Your material suggestions are based on the design you made</li>
          </ul>
          <p className="co-note"><strong>About reference photos.</strong> One you add inside the Studio is only a guide while you design. It is not sent with a Studio order, so put any detail that matters in your order notes.</p>
          <Link to="/design-studio" className="ui-btn co-cta" data-v="primary" data-size="lg">Open Design Studio <ArrowRight size={18} aria-hidden="true" /></Link>
        </Card>

        <Card className="co-card" as="section" aria-labelledby="co-upload-h">
          <span className="co-ico" aria-hidden="true"><Upload size={22} strokeWidth={1.9} /></span>
          <div className="co-tag co-tag-soft">VFRB checks the file</div>
          <h2 id="co-upload-h">Upload a garment reference</h2>
          <p className="co-lead">Already have a picture or drawing of the complete uniform, top and bottom? Upload it and order from that.</p>
          <ul className="co-list">
            <li>JPG, PNG or a one-page PDF</li>
            <li>A complete set: a top and a matching bottom</li>
            <li>Approved files continue; the rest are explained</li>
          </ul>
          <p className="co-note"><strong>About the review.</strong> The file you upload here is the one VFRB checks. A file that needs review waits, and it cannot be ordered until VFRB confirms it.</p>
          <Link to="/order/create" className="ui-btn co-cta" data-v="secondary" data-size="lg">Upload a reference <ArrowRight size={18} aria-hidden="true" /></Link>
        </Card>
      </div>

      <div className="co-foot">
        <div className="co-links">
          <h2>Other ways in</h2>
          <ul>
            <li><Link to="/my-designs">Order from a saved design</Link><span>Open My Designs and choose Order this.</span></li>
            <li><Link to="/guides/choose-how-to-start">Not sure which to pick?</Link><span>A two-minute guide to both ways.</span></li>
          </ul>
        </div>
        <AfterSubmit kind="studio" />
      </div>
    </div>
  );
}
