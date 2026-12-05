// Reference start: a few plain questions about the picture, then the closest catalog garments with the reasons. The image is never read.
import { useState } from 'react';
import { pictureFor } from './traceGuide';
import GarmentThumb from './GarmentThumb';
import { getGarmentPaths } from './garmentPaths';
import { CATALOG, FAMILY_BY_NAME } from './garmentCatalog';
import { closestMatches, catalogNames, needsSleeve, PIECE_QUESTION, SLEEVE_QUESTION, NECK_QUESTION, type Answers } from './referenceMatch';

const THUMB = { body: '#e8ebf2', collar: '#cfd5e1', sleeve: '#dde1ea', pocket: '#cfd5e1' };

export const categoriesOf = (garment: string): string[] =>
  (CATALOG as any[]).filter(c => c.families.some((f: any) => f.id === garment)).map(c => c.id);

function Question({ legend, name, value, options, onPick }: { legend: string; name: string; value: string; options: [string, string][]; onPick: (v: string) => void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="ds-hub-opts">
        {options.map(([v, label]) => (
          <label key={v} className="ds-hub-opt"><input type="radio" name={name} value={v} checked={value === v} onChange={() => onPick(v)}/><span>{label}</span></label>
        ))}
      </div>
    </fieldset>
  );
}

interface Props {
  trace: any;
  onUse: (garment: string, category: string, sleeve: string | null) => void;
  onBrowse: () => void;
}

export default function ReferencePicker({ trace, onUse, onBrowse }: Props) {
  const [where, setWhere] = useState('');
  const [answers, setAnswers] = useState<Answers>({ piece: 'top', sleeve: 'Short', neck: 'collar' });
  const set = (k: keyof Answers) => (v: string) => setAnswers(a => ({ ...a, [k]: v } as Answers));
  const pool = (CATALOG as any[]).filter(c => !where || c.id === where);
  const matches = closestMatches(answers, catalogNames(pool as any));

  return (
    <div className="ds-hub-ask">
      <div className="ds-hub-questions">
        <div className="ds-hub-pics">
          {(['front', 'back'] as const).map(side => {
            const pic = pictureFor(trace, side);
            return pic && <figure key={side}><img src={pic.src} alt={`Your ${side} reference`}/><figcaption>{side === 'front' ? 'Front' : 'Back'}</figcaption></figure>;
          })}
        </div>
        <Question legend="Where will it be worn?" name="where" value={where} onPick={setWhere}
          options={[['', 'Not sure'], ...(CATALOG as any[]).map(c => [c.id, c.id] as [string, string])]}/>
        <Question legend="What kind of garment?" name="piece" value={answers.piece} options={PIECE_QUESTION} onPick={set('piece')}/>
        {needsSleeve(answers.piece) && <>
          <Question legend="Sleeves" name="sleeve" value={answers.sleeve} options={SLEEVE_QUESTION} onPick={set('sleeve')}/>
          <Question legend="Neckline" name="neck" value={answers.neck} options={NECK_QUESTION} onPick={set('neck')}/>
        </>}
      </div>
      <section className="ds-hub-matches" aria-labelledby="ds-match-title">
        <h3 id="ds-match-title">Suggested from your answers</h3>
        <p className="ds-hub-note" role="status">
          {matches.length ? `${matches.length} garment${matches.length === 1 ? '' : 's'} to compare. Your picture is not analysed.` : 'No garment here fits those answers. Change an answer or browse all garments.'}
        </p>
        <ul>
          {matches.map(m => {
            const fam: any = (FAMILY_BY_NAME as any)[m.garment];
            const cats = categoriesOf(m.garment), category = where || cats[0];
            const sleeve = fam.styles.includes(answers.sleeve) ? answers.sleeve : fam.styles[0] ?? null;
            const paths = getGarmentPaths(m.garment, sleeve ?? 'Short', 'front', null);
            return (
              <li key={m.garment} data-match={m.garment}>
                {paths && <GarmentThumb paths={paths} colors={THUMB} size={72}/>}
                <div>
                  <strong>{fam.displayName}</strong>
                  <p>{m.why.join('; ')}.</p>
                  <button type="button" className="ds-btn ds-btn--primary" onClick={() => onUse(m.garment, category, sleeve)}>
                    Use {fam.displayName}<span className="ds-hub-sub"> in {category}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="ds-hub-note">None of these is your garment? Browse the full list. If it is not there, VFRB has no template for it, and a picture cannot make one.</p>
        <button type="button" className="ds-btn" onClick={onBrowse}>Browse all garments</button>
      </section>
    </div>
  );
}
