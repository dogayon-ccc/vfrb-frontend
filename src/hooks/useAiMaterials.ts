// State for one order's AI material list. The server is the only source of a decision: a decision is shown only after
// the API confirmed it (200, or a 409 that names the existing answer), then re-read from GET to reconcile.
import { useCallback, useEffect, useRef, useState } from 'react';
import { cacheClear } from '../utils/cache';
import {
  AiError, EMPTY_SNAPSHOT, fetchRecommendation, recommendMaterials, sendDecision,
  type Decision, type DecisionAction, type Snapshot,
} from '../utils/aiMaterials';

export type Notice = { tone: 'info' | 'success' | 'warning' | 'error'; text: string } | null;
export type LoadState = 'idle' | 'loading' | 'ready' | 'error';
export interface DecideOutcome { ok: boolean; repeated: boolean; error: AiError | null }

const answered = (d: Decision) => (d === 'accepted' ? 'accepted' : 'declined');

export function useAiMaterials(orderId: number | null) {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [load, setLoad] = useState<LoadState>('idle');
  const [loadError, setLoadError] = useState<AiError | null>(null);
  const [generating, setGenerating] = useState(false);
  const [deciding, setDeciding] = useState<DecisionAction | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const epoch = useRef(0);        // bumps when the order changes, so a late answer for another order is dropped
  const lock = useRef(false);     // synchronous: state updates are too late to stop a fast double click
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  // Re-read the stored list and decision. Silent: a failed refresh keeps what is on screen.
  const reconcile = useCallback(async (id: number, mine: number) => {
    try {
      const fresh = await fetchRecommendation(id);
      if (epoch.current !== mine) return null;
      // An empty read straight after a successful write is not trusted over the list we just received.
      setSnapshot((prev) => (fresh.lines.length === 0 && prev.lines.length > 0 ? prev : { ...fresh, summary: prev.summary, source: prev.source ?? fresh.source }));
      return fresh;
    } catch { return null; }
  }, []);

  const loadList = useCallback(async () => {
    if (orderId == null) return;
    const mine = epoch.current;
    setLoad('loading'); setLoadError(null);
    try {
      const fresh = await fetchRecommendation(orderId);
      if (epoch.current !== mine) return;
      setSnapshot(fresh); setLoad('ready');
    } catch (e) {
      if (epoch.current !== mine) return;
      setLoadError(e as AiError); setLoad('error');
    }
  }, [orderId]);

  useEffect(() => {
    epoch.current += 1;
    lock.current = false;
    setSnapshot(EMPTY_SNAPSHOT); setNotice(null); setGenerating(false); setDeciding(null);
    if (orderId == null) { setLoad('idle'); return; }
    void loadList();
  }, [orderId, loadList]);

  const generate = useCallback(async () => {
    if (orderId == null || lock.current) return;
    lock.current = true;
    const mine = epoch.current;
    setGenerating(true); setNotice(null);
    try {
      const next = await recommendMaterials(orderId);
      if (epoch.current !== mine) return;
      if (next.lines.length === 0) {
        setNotice({ tone: 'info', text: 'No materials were suggested for this order. You can choose your own materials instead.' });
        return;
      }
      setSnapshot(next);
      cacheClear('orders_list', 'customer_dashboard');
      void reconcile(orderId, mine);
    } catch (e) {
      if (epoch.current !== mine) return;
      const err = e as AiError;
      setNotice({ tone: err.kind === 'busy' ? 'info' : 'error', text: err.message });
      if (err.kind === 'locked' || err.kind === 'busy') void reconcile(orderId, mine);
    } finally {
      if (epoch.current === mine) setGenerating(false);
      lock.current = false;
    }
  }, [orderId, reconcile]);

  const decide = useCallback(async (action: DecisionAction, notes: string): Promise<DecideOutcome> => {
    if (orderId == null || lock.current) return { ok: false, repeated: false, error: new AiError('busy', 'Another action is still running.') };
    lock.current = true;
    const mine = epoch.current;
    setDeciding(action);
    try {
      const res = await sendDecision(orderId, action, notes);
      if (epoch.current === mine) {
        setSnapshot((p) => ({ ...p, decision: res.decision }));
        setNotice(res.repeated
          ? { tone: 'info', text: `You had already ${answered(res.decision)} these materials. Nothing changed.` }
          : { tone: 'success', text: res.decision === 'accepted'
            ? 'Your answer is recorded and VFRB staff have been told. They review the list and confirm the final materials.'
            : 'Your answer is recorded and VFRB staff have been told. You can ask for new suggestions or choose your own materials.' });
        cacheClear('orders_list', 'customer_dashboard');
        void reconcile(orderId, mine);
      }
      return { ok: true, repeated: res.repeated, error: null };
    } catch (e) {
      const err = e as AiError;
      if (epoch.current === mine) {
        if (err.kind === 'conflict' && err.currentDecision) {
          setSnapshot((p) => ({ ...p, decision: err.currentDecision as Decision }));
          setNotice({ tone: 'warning', text: `These materials were already ${answered(err.currentDecision)}. Nothing was changed, and the current answer is shown.` });
          void reconcile(orderId, mine);
        } else if (err.kind === 'locked' || err.kind === 'invalid') {
          void reconcile(orderId, mine);
        }
      }
      return { ok: false, repeated: false, error: err };
    } finally {
      if (epoch.current === mine) setDeciding(null);
      lock.current = false;
    }
  }, [orderId, reconcile]);

  return { snapshot, load, loadError, generating, deciding, notice, setNotice, reload: loadList, generate, decide };
}
