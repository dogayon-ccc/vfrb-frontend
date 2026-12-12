// "What happens next", shared by the Studio and the upload order screens so both read as one journey.
export default function AfterSubmit({ kind }: { kind: 'studio' | 'upload' }) {
  return (
    <aside className="wz-after" aria-labelledby="wz-after-h">
      <h2 id="wz-after-h">What happens next</h2>
      <ol>
        <li><strong>VFRB reviews your order.</strong>{' '}
          {kind === 'upload'
            ? 'Your file is checked first. Only an approved file can be ordered; one that needs review waits for VFRB.'
            : 'Your saved design goes with the order, so there is nothing to enter twice.'}</li>
        <li><strong>You get a proposal.</strong> It includes a delivery date. The bell at the top tells you when it arrives.</li>
        <li><strong>You accept or decline it.</strong> Open the order to read the proposal and any note from VFRB.</li>
        <li><strong>Production, then hand-over.</strong> Follow each stage on the order page.</li>
      </ol>
      <p className="wz-after-note">Orders take at least a week.</p>
    </aside>
  );
}
