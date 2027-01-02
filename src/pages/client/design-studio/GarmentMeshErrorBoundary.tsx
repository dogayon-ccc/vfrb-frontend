import { Component, type ReactNode } from 'react';

// A missing or corrupt GLB throws during render. The boundary shows `fallback` (a real model or nothing, never a stand-in shape)
// and reports it, so the viewer can say what happened outside the WebGL canvas.
export default class GarmentMeshErrorBoundary extends Component<{ fallback?: ReactNode; onFail?: (failed: boolean) => void; children?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail?.(true); }
  componentWillUnmount() { if (this.state.failed) this.props.onFail?.(false); }
  render() { return this.state.failed ? this.props.fallback ?? null : this.props.children; }
}
