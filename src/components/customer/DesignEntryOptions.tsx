// The ways to begin a design, as plain choices. Every option opens something that exists today.
import { Link, useNavigate } from 'react-router-dom';
import { Shirt, LayoutTemplate, ImageUp } from 'lucide-react';
import { entryOptions, startBlankStudio } from '../../utils/designEntry';
import '../../styles/customer-entry.css';

const ICON = { studio: Shirt, template: LayoutTemplate, reference: ImageUp };

export default function DesignEntryOptions({ hasTemplates = false, id, onPick }: any) {
  const nav = useNavigate();
  const opts = entryOptions(hasTemplates);
  return (
    <div className="de" id={id}>
      <ul className="de-list" aria-label="Ways to start a design">
        {opts.map((o) => {
          const Icon = ICON[o.id];
          const inner = <><span className="de-ico" aria-hidden="true"><Icon size={22} strokeWidth={1.9} /></span><span className="de-txt"><strong>{o.title}</strong><small>{o.body}</small></span></>;
          return (
            <li key={o.id}>
              {o.to
                ? <Link to={o.to} className="de-opt" onClick={onPick}>{inner}</Link>
                : <button type="button" className="de-opt" onClick={() => { onPick?.(); startBlankStudio(nav); }}>{inner}</button>}
            </li>
          );
        })}
      </ul>
      <p className="de-note">A 3D preview appears in the Studio for garments marked “2D + 3D” or “2D + approx. 3D”. Other garments are designed in 2D only.</p>
    </div>
  );
}
