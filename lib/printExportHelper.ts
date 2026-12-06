import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export interface ExportPdfOptions {
  fileName: string;
  title?: string;
  direction?: 'rtl' | 'ltr';
}

const FALLBACK_SVG_PLACEHOLDER =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="10" fill="#f8fafc" stroke="#e2e8f0"/><path d="M24 52l11-13 9 10 7-8 9 11H24z" fill="#cbd5e1"/><circle cx="31" cy="30" r="5" fill="#cbd5e1"/></svg>`
  );

// 794px CSS width across 210mm (8.2677in): 794 * 2.6 / 8.2677 = ~250 DPI (>= 200 DPI)
const PDF_RENDER_SCALE = 2.0;

async function prepareImagesForCapture(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(img => {
      if (img.src.startsWith('data:image/svg+xml')) {
        return new Promise<void>(resolve => {
          const loader = new Image();
          loader.onload = () => {
            try {
              const c = document.createElement('canvas');
              c.width = Math.max(loader.naturalWidth || img.clientWidth || 160, 160) * 2;
              c.height = Math.max(loader.naturalHeight || img.clientHeight || 160, 160) * 2;
              const ctx = c.getContext('2d');
              if (ctx) {
                ctx.drawImage(loader, 0, 0, c.width, c.height);
                img.src = c.toDataURL('image/png');
              }
            } catch {}
            resolve();
          };
          loader.onerror = () => resolve();
          loader.src = img.src;
        });
      }
      if (img.src.startsWith('data:') || img.src.startsWith('blob:')) return Promise.resolve();
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>(resolve => {
        const timer = setTimeout(() => {
          if (!img.complete || img.naturalWidth === 0) {
            img.src = FALLBACK_SVG_PLACEHOLDER;
          }
          resolve();
        }, 1800);
        img.onload = () => {
          clearTimeout(timer);
          resolve();
        };
        img.onerror = () => {
          clearTimeout(timer);
          img.src = FALLBACK_SVG_PLACEHOLDER;
          resolve();
        };
      });
    })
  );
}

function applyPdfCloneStyles(clonedDoc: Document): void {
  clonedDoc.documentElement.classList.remove('dark');
  clonedDoc.body.classList.remove('dark');
  const styleEl = clonedDoc.createElement('style');
  styleEl.textContent = `
    [data-pdf-capture-stage="true"],
    [data-pdf-capture-stage="true"] * {
      letter-spacing: 0px !important;
      word-spacing: normal !important;
      font-variant-ligatures: normal !important;
      font-feature-settings: normal !important;
      text-shadow: none !important;
    }
    [data-pdf-capture-stage="true"] .no-print {
      display: none !important;
    }
  `;
  clonedDoc.head.appendChild(styleEl);
}

async function saveGeneratedPdf(pdf: jsPDF, safeFileName: string): Promise<void> {
  const win = window as any;
  if (win.AndroidPrinter && typeof win.AndroidPrinter.saveBase64Pdf === 'function') {
    const dataUri = pdf.output('datauristring');
    win.AndroidPrinter.saveBase64Pdf(safeFileName, dataUri);
    return;
  }
  pdf.save(safeFileName);
}

/**
 * Triggers native print on Android WebView, Electron Desktop, or browser `window.print()`.
 * When `#oms-print-sheet` isn't already mounted via `<PrintPortal>`, passing `element`
 * temporarily mounts a clean top-level `#oms-print-sheet` clone on `document.body`.
 */
export async function printDocumentCleanly(element?: HTMLElement | null): Promise<void> {
  const win = window as any;
  let tempSheet: HTMLElement | null = null;
  let cleanupScheduled = false;

  const cleanupTemp = () => {
    if (tempSheet) {
      tempSheet.remove();
      tempSheet = null;
      document.body.classList.remove('oms-print-isolated');
    }
  };

  if (element && !document.getElementById('oms-print-sheet')) {
    tempSheet = document.createElement('div');
    tempSheet.id = 'oms-print-sheet';
    tempSheet.className = 'hidden print:block bg-white text-slate-900';
    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.boxShadow = 'none';
    clone.style.margin = '0 auto';
    clone.style.transform = 'none';
    tempSheet.appendChild(clone);
    document.body.appendChild(tempSheet);
    document.body.classList.add('oms-print-isolated');
    window.addEventListener('afterprint', cleanupTemp, { once: true });
    cleanupScheduled = true;
  }

  try {
    if (win.AndroidPrinter && typeof win.AndroidPrinter.printPage === 'function') {
      try {
        win.AndroidPrinter.printPage();
        return;
      } catch (e) {
        console.warn('AndroidPrinter.printPage failed, falling back:', e);
      }
    }

    if (win.omsDesktop && typeof win.omsDesktop.call === 'function') {
      try {
        const res = await win.omsDesktop.call('print');
        if (res && res.ok) return;
      } catch (e) {
        console.warn('Desktop print failed, falling back to window.print:', e);
      }
    }

    window.print();
  } finally {
    if (cleanupScheduled) {
      setTimeout(cleanupTemp, 1500);
    }
  }
}

/**
 * Exports explicit paginated `.mh-a4-page` letterhead sheets at ~250 DPI lossless PNG
 * so Print Preview, browser/desktop print, and PDF match 1:1 with transparent overlays.
 */
export async function exportLetterheadPagesToPdf(
  pageElements: HTMLElement[],
  options: ExportPdfOptions
): Promise<void> {
  if (!pageElements || pageElements.length === 0) return;

  const win = window as any;
  const safeFileName = options.fileName.endsWith('.pdf')
    ? options.fileName
    : `${options.fileName}.pdf`;
  const titleBase = (options.title || safeFileName.replace(/\.pdf$/i, '')).replace(/\s+/g, '_');

  if (win.omsDesktop && typeof win.omsDesktop.call === 'function') {
    try {
      const res = await win.omsDesktop.call('printToPDF', titleBase);
      if (res && (res.ok || res.canceled)) return;
    } catch (e) {
      console.warn('Desktop printToPDF fallback to high-DPI canvas PDF:', e);
    }
  }

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {}
  }

  const direction =
    options.direction ||
    (document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr');

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const stage = document.createElement('div');
  stage.setAttribute('data-pdf-capture-stage', 'true');
  stage.dir = direction;
  stage.style.cssText = [
    'position: fixed',
    'left: -12000px',
    'top: 0',
    'width: 794px',
    'background: #ffffff',
    'color: #0f172a',
    'z-index: -1',
    'padding: 0',
    'margin: 0',
    'letter-spacing: 0px',
    'font-family: Cairo, "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif'
  ].join(';');
  document.body.appendChild(stage);

  try {
    for (let i = 0; i < pageElements.length; i++) {
      stage.innerHTML = '';
      const clone = pageElements[i].cloneNode(true) as HTMLElement;
      clone.style.width = '794px';
      clone.style.height = '1123px';
      clone.style.transform = 'none';
      clone.style.margin = '0';
      clone.style.boxShadow = 'none';
      clone.style.border = 'none';
      stage.appendChild(clone);

      await prepareImagesForCapture(clone);

      const canvas = await html2canvas(clone, {
        scale: PDF_RENDER_SCALE,
        useCORS: true,
        allowTaint: false,
        logging: false,
        backgroundColor: '#ffffff',
        width: 794,
        height: 1123,
        windowWidth: 794,
        windowHeight: 1123,
        onclone: applyPdfCloneStyles
      });

      const imgData = canvas.toDataURL('image/png');
      if (i > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'SLOW');
    }

    await saveGeneratedPdf(pdf, safeFileName);
  } finally {
    stage.remove();
  }
}

/**
 * Fallback single-node A4 PDF exporter for standalone components outside paginated letterhead.
 */
export async function exportElementToPdf(
  element: HTMLElement | null,
  options: ExportPdfOptions
): Promise<void> {
  if (!element) return;

  const pageNodes = Array.from(element.querySelectorAll('.mh-a4-page')) as HTMLElement[];
  if (pageNodes.length > 0) {
    return exportLetterheadPagesToPdf(pageNodes, options);
  }

  const win = window as any;
  const safeFileName = options.fileName.endsWith('.pdf')
    ? options.fileName
    : `${options.fileName}.pdf`;
  const titleBase = (options.title || safeFileName.replace(/\.pdf$/i, '')).replace(/\s+/g, '_');

  if (win.omsDesktop && typeof win.omsDesktop.call === 'function') {
    try {
      const res = await win.omsDesktop.call('printToPDF', titleBase);
      if (res && (res.ok || res.canceled)) return;
    } catch (e) {
      console.warn('Desktop printToPDF fallback to canvas PDF:', e);
    }
  }

  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {}
  }

  const direction =
    options.direction ||
    (document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr');

  const stage = document.createElement('div');
  stage.setAttribute('data-pdf-capture-stage', 'true');
  stage.dir = direction;
  stage.style.cssText = [
    'position: fixed',
    'left: -12000px',
    'top: 0',
    'width: 794px',
    'background: #ffffff',
    'color: #0f172a',
    'z-index: -1',
    'padding: 0',
    'margin: 0',
    'letter-spacing: 0px',
    'font-family: Cairo, "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif'
  ].join(';');

  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.width = '794px';
  clone.style.maxWidth = '794px';
  clone.style.minHeight = clone.style.minHeight || 'auto';
  clone.style.margin = '0';
  clone.style.transform = 'none';
  clone.style.boxShadow = 'none';
  clone.style.opacity = '1';
  clone.setAttribute('dir', direction);

  stage.appendChild(clone);
  document.body.appendChild(stage);

  try {
    await prepareImagesForCapture(clone);

    const canvas = await html2canvas(clone, {
      scale: PDF_RENDER_SCALE,
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      width: 794,
      windowWidth: 794,
      onclone: applyPdfCloneStyles
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgProps = pdf.getImageProperties(imgData);
    const naturalPdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

    if (naturalPdfHeight <= pageHeight * 1.06) {
      const renderHeight = Math.min(naturalPdfHeight, pageHeight);
      const renderWidth =
        renderHeight < naturalPdfHeight
          ? (pdfWidth * renderHeight) / naturalPdfHeight
          : pdfWidth;
      const offsetX = (pdfWidth - renderWidth) / 2;
      pdf.addImage(imgData, 'PNG', offsetX, 0, renderWidth, renderHeight, undefined, 'SLOW');
    } else {
      let heightLeft = naturalPdfHeight;
      let position = 0;
      let page = 1;
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, naturalPdfHeight, undefined, 'SLOW');
      heightLeft -= pageHeight;
      while (heightLeft > 2) {
        position = -pageHeight * page;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, naturalPdfHeight, undefined, 'SLOW');
        heightLeft -= pageHeight;
        page++;
      }
    }

    await saveGeneratedPdf(pdf, safeFileName);
  } finally {
    stage.remove();
  }
}
