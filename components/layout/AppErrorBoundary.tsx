import React, { Component, type ReactNode } from 'react';
import { isChunkLoadError, reloadOnceForStaleChunk } from '../../lib/lazyWithRetry';

interface State { error: Error | null }

export class AppErrorBoundary extends Component<{ children?: ReactNode }, State> {
  // The project has no @types/react installed, so Component resolves loosely;
  // declare the props field explicitly so this class still typechecks.
  declare props: { children?: ReactNode };
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[AppErrorBoundary]', error);
    if (isChunkLoadError(error)) reloadOnceForStaleChunk();
  }

  render() {
    if (!this.state.error) return this.props.children;
    const message = String(this.state.error.message || this.state.error).slice(0, 300);
    return (
      <div dir="rtl" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', fontFamily: 'Cairo, sans-serif', padding: 24 }}>
        <div style={{ maxWidth: 440, width: '100%', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 24, padding: 28, textAlign: 'center', boxShadow: '0 8px 30px rgba(15,23,42,.08)' }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#0f172a' }}>تعذر عرض هذه الصفحة</h2>
          <p style={{ margin: '10px 0 18px', fontSize: 13, color: '#475569' }}>حدث خطأ أثناء فتح الصفحة. اضغط إعادة التحميل للمتابعة.</p>
          <p dir="ltr" style={{ margin: '0 0 18px', fontSize: 11, color: '#94a3b8', wordBreak: 'break-word' }}>{message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ background: '#0f172a', color: '#fff', border: 0, borderRadius: 14, padding: '10px 22px', fontWeight: 700, cursor: 'pointer' }}
          >
            إعادة التحميل
          </button>
        </div>
      </div>
    );
  }
}
