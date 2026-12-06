import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

let activePrintPortalCount = 0;

interface PrintPortalProps {
  children: React.ReactNode;
}

/**
 * Renders printable content directly under `document.body` (`#oms-print-sheet`) and marks
 * `body.oms-print-isolated` so `@media print` hides clipped dashboard wrappers and prints
 * a clean standalone A4 page.
 */
export const PrintPortal: React.FC<PrintPortalProps> = ({ children }) => {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const existing = document.getElementById('oms-print-sheet');
    if (existing) existing.remove();

    const el = document.createElement('div');
    el.id = 'oms-print-sheet';
    el.className = 'hidden print:block bg-white text-slate-900';
    document.body.appendChild(el);
    activePrintPortalCount += 1;
    document.body.classList.add('oms-print-isolated');
    setMountNode(el);

    return () => {
      activePrintPortalCount = Math.max(0, activePrintPortalCount - 1);
      if (activePrintPortalCount === 0) {
        document.body.classList.remove('oms-print-isolated');
      }
      el.remove();
    };
  }, []);

  if (!mountNode) return null;
  return createPortal(children, mountNode);
};

export default PrintPortal;
