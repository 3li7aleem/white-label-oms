export const MH_A4_METRICS = {
  pageWidthPx: 794,   // 210mm @ 96 CSS DPI
  pageHeightPx: 1123, // 297mm @ 96 CSS DPI
  headerNaturalWidth: 1089,
  headerNaturalHeight: 218,
  footerNaturalWidth: 1089,
  footerNaturalHeight: 102,
  stampNaturalWidth: 249,
  stampNaturalHeight: 230,
  signatureNaturalWidth: 157,
  signatureNaturalHeight: 78,
  // Scaled height matching original aspect ratios at full 794px A4 width
  headerHeightPx: Math.round(794 * (218 / 1089)), // 159px (~42.04mm)
  footerHeightPx: Math.round(794 * (102 / 1089)), // 74px (~19.67mm)
  safeMarginXPx: 42,   // ~11.1mm left/right padding
  safeTopGapPx: 16,    // clearance below header
  safeBottomGapPx: 16, // clearance above footer
} as const;

export const MH_BODY_BOUNDS = {
  topPx: MH_A4_METRICS.headerHeightPx + MH_A4_METRICS.safeTopGapPx,       // 175px
  bottomPx: MH_A4_METRICS.footerHeightPx + MH_A4_METRICS.safeBottomGapPx, // 90px
  widthPx: MH_A4_METRICS.pageWidthPx - MH_A4_METRICS.safeMarginXPx * 2,   // 710px
  maxHeightPx:
    MH_A4_METRICS.pageHeightPx -
    (MH_A4_METRICS.headerHeightPx + MH_A4_METRICS.safeTopGapPx) -
    (MH_A4_METRICS.footerHeightPx + MH_A4_METRICS.safeBottomGapPx),      // 858px
} as const;

export interface OverlayRect {
  x: number;
  y: number;
  width: number;
}

export interface LetterheadOverlayState {
  stamp: OverlayRect;
  signature: OverlayRect;
}

export const OVERLAY_STORAGE_KEY = 'oms_letterhead_overlays_v1';

// Default placement: bottom of last page above footer, near the right side,
// with the company stamp slightly overlapping the left side of the signature.
export const DEFAULT_OVERLAY_LAYOUT: LetterheadOverlayState = {
  signature: { x: 584, y: 954, width: 156 },
  stamp: { x: 516, y: 904, width: 136 },
};

export function getOverlayHeightPx(width: number, naturalWidth: number, naturalHeight: number): number {
  return Math.max(1, Math.round(width * (naturalHeight / naturalWidth)));
}

export function clampOverlayRect(
  rect: OverlayRect,
  naturalWidth: number,
  naturalHeight: number,
  minWidth = 56,
  maxWidth = 300
): OverlayRect {
  const width = Math.min(maxWidth, Math.max(minWidth, Math.round(rect.width)));
  const height = getOverlayHeightPx(width, naturalWidth, naturalHeight);
  const minX = 16;
  const maxX = Math.max(minX, MH_A4_METRICS.pageWidthPx - width - 16);
  const minY = MH_A4_METRICS.headerHeightPx + 6;
  const maxY = Math.max(minY, MH_A4_METRICS.pageHeightPx - MH_A4_METRICS.footerHeightPx - height - 6);

  return {
    x: Math.min(maxX, Math.max(minX, Math.round(rect.x))),
    y: Math.min(maxY, Math.max(minY, Math.round(rect.y))),
    width,
  };
}

export function loadRememberedOverlays(): LetterheadOverlayState {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_OVERLAY_LAYOUT };
    const raw = localStorage.getItem(OVERLAY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_OVERLAY_LAYOUT };
    const parsed = JSON.parse(raw);
    return {
      stamp: clampOverlayRect(
        parsed?.stamp || DEFAULT_OVERLAY_LAYOUT.stamp,
        MH_A4_METRICS.stampNaturalWidth,
        MH_A4_METRICS.stampNaturalHeight
      ),
      signature: clampOverlayRect(
        parsed?.signature || DEFAULT_OVERLAY_LAYOUT.signature,
        MH_A4_METRICS.signatureNaturalWidth,
        MH_A4_METRICS.signatureNaturalHeight
      ),
    };
  } catch {
    return { ...DEFAULT_OVERLAY_LAYOUT };
  }
}

export function saveRememberedOverlays(state: LetterheadOverlayState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(OVERLAY_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

/**
 * Splits a rendered measurement container into balanced page HTML chunks bounded by `maxHeightPx`.
 * Atomic blocks (`[data-print-block]`) move cleanly onto the next page if they overflow;
 * tables (`table` or `[data-print-table]`) split across pages by row while repeating `<thead>`.
 */
export function paginateMeasuredContent(
  measureRoot: HTMLElement,
  maxHeightPx: number = MH_BODY_BOUNDS.maxHeightPx
): string[] {
  // Descend through any single wrapper container (e.g. `<InvoiceTemplate bodyOnly />`)
  // so individual `[data-print-block]` and table sections paginate independently.
  let container: HTMLElement = measureRoot;
  while (
    container.children.length === 1 &&
    !(container.children[0] as HTMLElement).hasAttribute?.('data-print-block') &&
    !(container.children[0] as HTMLElement).hasAttribute?.('data-print-table') &&
    container.children[0].tagName !== 'TABLE' &&
    container.children[0].children &&
    container.children[0].children.length > 0
  ) {
    container = container.children[0] as HTMLElement;
  }

  const blocks = Array.from(container.children) as HTMLElement[];
  if (blocks.length === 0) {
    return [measureRoot.innerHTML];
  }

  const pages: HTMLElement[][] = [[]];
  let currentHeight = 0;

  const getOuterHeight = (el: HTMLElement): number => {
    const cs = typeof window !== 'undefined' ? window.getComputedStyle(el) : null;
    const mt = cs ? Number.parseFloat(cs.marginTop) || 0 : 0;
    const mb = cs ? Number.parseFloat(cs.marginBottom) || 0 : 0;
    // Account for space-y-3 (12px) between sibling blocks on rendered page
    return Math.ceil(el.getBoundingClientRect().height + Math.max(mt, 12) + mb);
  };

  const startNewPage = () => {
    if (pages[pages.length - 1].length > 0) {
      pages.push([]);
    }
    currentHeight = 0;
  };

  for (const block of blocks) {
    const blockHeight = getOuterHeight(block);

    // Check if this block fits completely on the current page
    if (currentHeight + blockHeight <= maxHeightPx) {
      pages[pages.length - 1].push(block.cloneNode(true) as HTMLElement);
      currentHeight += blockHeight;
      continue;
    }

    // See if the overflowing block is (or wraps) a multi-row table we can split cleanly
    const sourceTable =
      block.tagName === 'TABLE'
        ? (block as HTMLTableElement)
        : (block.querySelector('table[data-print-table], table') as HTMLTableElement | null);

    if (sourceTable && sourceTable.tBodies.length > 0 && sourceTable.tBodies[0].rows.length > 1) {
      const thead = sourceTable.tHead;
      const theadHeight = thead ? Math.ceil(thead.getBoundingClientRect().height) : 0;
      const chromeOverhead = Math.max(12, Math.ceil(block.getBoundingClientRect().height - sourceTable.getBoundingClientRect().height));
      const allRows = Array.from(sourceTable.tBodies[0].rows);

      let rowIndex = 0;
      while (rowIndex < allRows.length) {
        const remaining = maxHeightPx - currentHeight;
        const minNeeded = chromeOverhead + theadHeight + Math.ceil(allRows[rowIndex].getBoundingClientRect().height);

        if (minNeeded > remaining && pages[pages.length - 1].length > 0) {
          startNewPage();
          continue;
        }

        const chunkRows: HTMLElement[] = [];
        let used = chromeOverhead + theadHeight;
        while (rowIndex < allRows.length) {
          const rowHeight = Math.ceil(allRows[rowIndex].getBoundingClientRect().height);
          if (chunkRows.length > 0 && used + rowHeight > maxHeightPx - currentHeight) {
            break;
          }
          chunkRows.push(allRows[rowIndex].cloneNode(true) as HTMLElement);
          used += rowHeight;
          rowIndex++;
        }

        // Build clean sliced table wrapper cloning original wrapper/table styling
        const slicedBlock = block.cloneNode(false) as HTMLElement;
        let targetTable: HTMLTableElement;
        if (block === sourceTable) {
          targetTable = slicedBlock as HTMLTableElement;
        } else {
          // Recreate outer wrapper structure around table cleanly
          const innerClone = block.cloneNode(true) as HTMLElement;
          const oldTbl = innerClone.querySelector('table');
          if (oldTbl) {
            const tblShell = oldTbl.cloneNode(false) as HTMLTableElement;
            if (thead) tblShell.appendChild(thead.cloneNode(true));
            const newTbody = oldTbl.tBodies[0].cloneNode(false) as HTMLElement;
            chunkRows.forEach(r => newTbody.appendChild(r));
            tblShell.appendChild(newTbody);
            oldTbl.replaceWith(tblShell);
          }
          pages[pages.length - 1].push(innerClone);
          currentHeight += used;
          if (rowIndex < allRows.length) startNewPage();
          continue;
        }

        if (thead) targetTable.appendChild(thead.cloneNode(true));
        const tbody = sourceTable.tBodies[0].cloneNode(false) as HTMLElement;
        chunkRows.forEach(r => tbody.appendChild(r));
        targetTable.appendChild(tbody);
        pages[pages.length - 1].push(targetTable);
        currentHeight += used;

        if (rowIndex < allRows.length) {
          startNewPage();
        }
      }
      continue;
    }

    // Atomic non-table block: start on a fresh page unless the current page is empty
    if (pages[pages.length - 1].length > 0) {
      startNewPage();
    }
    pages[pages.length - 1].push(block.cloneNode(true) as HTMLElement);
    currentHeight += blockHeight;
  }

  return pages.map(pageEls => pageEls.map(el => el.outerHTML).join(''));
}
