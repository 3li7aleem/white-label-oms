import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Download, Printer, Stamp, PenTool, RotateCcw, X, ZoomIn, ZoomOut, Edit3 } from 'lucide-react';
import { getBrandAssets } from '../../lib/brandAssets';
import {
  DEFAULT_OVERLAY_LAYOUT,
  LetterheadOverlayState,
  MH_A4_METRICS,
  MH_BODY_BOUNDS,
  OverlayRect,
  clampOverlayRect,
  getOverlayHeightPx,
  loadRememberedOverlays,
  paginateMeasuredContent,
  saveRememberedOverlays,
} from '../../lib/letterheadLayout';
import { exportLetterheadPagesToPdf, printDocumentCleanly } from '../../lib/printExportHelper';
import PrintPortal from '../common/PrintPortal';
import { useTranslation } from '../../contexts/LanguageContext';

interface LetterheadPreviewShellProps {
  isOpen?: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  fileName: string;
  documentTitle?: string;
  direction?: 'rtl' | 'ltr';
  headerActions?: React.ReactNode;
  editableFieldsPanel?: React.ReactNode;
  children: React.ReactNode;
  /** Re-pagination trigger dependencies if body content updates dynamically */
  contentKey?: unknown;
  isPreparingDocument?: boolean;
}

type OverlayKind = 'stamp' | 'signature';

interface DragInteraction {
  kind: OverlayKind;
  mode: 'move' | 'resize';
  startClientX: number;
  startClientY: number;
  startRect: OverlayRect;
}

/**
 * Official A4 Paginated Print Preview + PDF/Print Shell for Business OMS.
 * Pins unmodified `MH_header.png` top & `MH_footer.png` bottom on every page,
 * repeats multi-page table headers cleanly inside safe margins, and supports
 * optional transparent Stamp & Signature overlays on the last page with move/resize memory.
 */
export const LetterheadPreviewShell: React.FC<LetterheadPreviewShellProps> = ({
  isOpen = true,
  onClose,
  title,
  subtitle,
  fileName,
  documentTitle,
  direction,
  headerActions,
  editableFieldsPanel,
  children,
  contentKey,
  isPreparingDocument = false,
}) => {
  const BRAND = getBrandAssets();
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const dir = direction || (isAr ? 'rtl' : 'ltr');

  const measureRef = useRef<HTMLDivElement>(null);
  const previewAreaRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [pages, setPages] = useState<string[]>([]);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // Requirement #3: Stamp and signature toggles default OFF on open
  const [showStamp, setShowStamp] = useState(false);
  const [showSignature, setShowSignature] = useState(false);
  const [showEditor, setShowEditor] = useState(false);

  // Remembered positions & sizes across sessions
  const [overlays, setOverlays] = useState<LetterheadOverlayState>(() => loadRememberedOverlays());
  const [activeOverlay, setActiveOverlay] = useState<OverlayKind | null>(null);
  const [dragState, setDragState] = useState<DragInteraction | null>(null);

  // Clean preview scaling so full 794px A4 page matches final PDF 1:1
  const [zoomMode, setZoomMode] = useState<'fit' | 'actual'>('fit');
  const [fitScale, setFitScale] = useState(0.85);

  const recomputePages = useCallback(() => {
    const el = measureRef.current;
    if (!el) return;
    const chunks = paginateMeasuredContent(el, MH_BODY_BOUNDS.maxHeightPx);
    setPages(chunks.length > 0 ? chunks : ['']);
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    recomputePages();
  }, [isOpen, recomputePages, children, contentKey, direction]);

  useEffect(() => {
    if (!isOpen) return;
    const el = measureRef.current;
    if (!el) return;

    let rafId = 0;
    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(recomputePages);
    };

    const observer = new MutationObserver(schedule);
    observer.observe(el, { childList: true, subtree: true, attributes: true, characterData: true });

    const onImgLoad = () => schedule();
    el.querySelectorAll('img').forEach(img => {
      if (!img.complete) img.addEventListener('load', onImgLoad, { once: true });
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedule).catch(() => {});
    }

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [isOpen, recomputePages]);

  // Fit-to-width preview scale observer
  useEffect(() => {
    if (!isOpen) return;
    const updateScale = () => {
      const container = previewAreaRef.current;
      if (!container) return;
      const available = Math.max(320, container.clientWidth - 48);
      const scale = Math.min(1, available / MH_A4_METRICS.pageWidthPx);
      setFitScale(Number(scale.toFixed(3)));
    };
    updateScale();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScale) : null;
    if (ro && previewAreaRef.current) ro.observe(previewAreaRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [isOpen]);

  const effectiveScale = zoomMode === 'fit' ? fitScale : 1;

  // Pointer drag/resize handlers for Stamp & Signature overlays on last page
  useEffect(() => {
    if (!dragState) return;

    const naturalWidth =
      dragState.kind === 'stamp'
        ? MH_A4_METRICS.stampNaturalWidth
        : MH_A4_METRICS.signatureNaturalWidth;
    const naturalHeight =
      dragState.kind === 'stamp'
        ? MH_A4_METRICS.stampNaturalHeight
        : MH_A4_METRICS.signatureNaturalHeight;

    const handleMove = (e: PointerEvent) => {
      const dx = (e.clientX - dragState.startClientX) / effectiveScale;
      const dy = (e.clientY - dragState.startClientY) / effectiveScale;
      const nextRaw: OverlayRect =
        dragState.mode === 'move'
          ? {
              ...dragState.startRect,
              x: dragState.startRect.x + dx,
              y: dragState.startRect.y + dy,
            }
          : {
              ...dragState.startRect,
              width: dragState.startRect.width + dx,
            };

      const clamped = clampOverlayRect(nextRaw, naturalWidth, naturalHeight);
      setOverlays(prev => {
        const updated = { ...prev, [dragState.kind]: clamped };
        saveRememberedOverlays(updated);
        return updated;
      });
    };

    const handleUp = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragState, effectiveScale]);

  if (!isOpen) return null;

  const handleResetOverlays = () => {
    const reset: LetterheadOverlayState = {
      stamp: { ...DEFAULT_OVERLAY_LAYOUT.stamp },
      signature: { ...DEFAULT_OVERLAY_LAYOUT.signature },
    };
    setOverlays(reset);
    saveRememberedOverlays(reset);
  };

  const handlePrint = () => {
    void printDocumentCleanly();
  };

  const handleDownloadPdf = async () => {
    const activePages = pageRefs.current.filter((p): p is HTMLDivElement => Boolean(p));
    if (activePages.length === 0) return;
    setIsGeneratingPdf(true);
    try {
      await exportLetterheadPagesToPdf(activePages, {
        fileName,
        title: documentTitle || fileName.replace(/\.pdf$/i, ''),
        direction: dir,
      });
    } catch (err) {
      console.error('PDF Generation Error:', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const renderPageOverlays = (interactive: boolean) => {
    const renderItem = (kind: OverlayKind, src: string, rect: OverlayRect, naturalW: number, naturalH: number, zIndex: number, label: string) => {
      const heightPx = getOverlayHeightPx(rect.width, naturalW, naturalH);
      const isSelected = interactive && activeOverlay === kind;
      return (
        <div
          key={kind}
          style={{
            position: 'absolute',
            left: `${rect.x}px`,
            top: `${rect.y}px`,
            width: `${rect.width}px`,
            height: `${heightPx}px`,
            zIndex,
            background: 'transparent',
            touchAction: interactive ? 'none' : undefined,
            cursor: interactive ? 'move' : undefined,
          }}
          onPointerDown={
            interactive
              ? e => {
                  e.stopPropagation();
                  e.preventDefault();
                  setActiveOverlay(kind);
                  setDragState({
                    kind,
                    mode: 'move',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startRect: { ...rect },
                  });
                }
              : undefined
          }
          title={interactive ? (isAr ? 'اسحب لتحريك الموقع' : 'Drag to move') : undefined}
        >
          <img
            src={src}
            alt={label}
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
              background: 'transparent',
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          />
          {interactive && (
            <div
              className={`no-print absolute inset-0 rounded border transition ${
                isSelected
                  ? 'border-amber-500 ring-1 ring-amber-400/70'
                  : 'border-dashed border-sky-400/50 hover:border-amber-500'
              }`}
              data-html2canvas-ignore="true"
            >
              <span className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-slate-900/85 text-white text-[9px] font-bold whitespace-nowrap pointer-events-none">
                {label}
              </span>
              <button
                type="button"
                aria-label={isAr ? 'تغيير الحجم' : 'Resize overlay'}
                onPointerDown={e => {
                  e.stopPropagation();
                  e.preventDefault();
                  setActiveOverlay(kind);
                  setDragState({
                    kind,
                    mode: 'resize',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startRect: { ...rect },
                  });
                }}
                className="no-print absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-amber-500 hover:bg-amber-600 border-2 border-white shadow cursor-nwse-resize"
                data-html2canvas-ignore="true"
              />
            </div>
          )}
        </div>
      );
    };

    return (
      <>
        {showSignature &&
          renderItem(
            'signature',
            BRAND.signature,
            overlays.signature,
            MH_A4_METRICS.signatureNaturalWidth,
            MH_A4_METRICS.signatureNaturalHeight,
            15,
            isAr ? 'التوقيع' : 'Signature'
          )}
        {showStamp &&
          renderItem(
            'stamp',
            BRAND.stamp,
            overlays.stamp,
            MH_A4_METRICS.stampNaturalWidth,
            MH_A4_METRICS.stampNaturalHeight,
            20,
            isAr ? 'ختم الشركة' : 'Company Stamp'
          )}
      </>
    );
  };

  const renderSheet = (htmlChunk: string, pageIdx: number, totalPages: number, interactive: boolean) => (
    <div
      key={`a4-page-${interactive ? 'preview' : 'print'}-${pageIdx}`}
      ref={
        interactive
          ? el => {
              pageRefs.current[pageIdx] = el;
            }
          : undefined
      }
      dir={dir}
      className="mh-a4-page relative bg-white text-slate-900 select-text"
      style={{
        width: `${MH_A4_METRICS.pageWidthPx}px`,
        height: `${MH_A4_METRICS.pageHeightPx}px`,
        backgroundColor: '#ffffff',
        overflow: 'hidden',
        boxShadow: interactive ? '0 10px 30px rgba(15, 23, 42, 0.16)' : 'none',
        direction: dir,
        letterSpacing: '0px',
      }}
      onClick={interactive ? () => setActiveOverlay(null) : undefined}
    >
      {/* Full-width Header PNG pinned at top in exact aspect ratio */}
      <img
        src={BRAND.header}
        alt="Your Company Official Header"
        draggable={false}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: 'auto',
          display: 'block',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      />

      {/* Safe Body Content Zone strictly between Header & Footer */}
      <div
        className="space-y-3 font-sans text-slate-900"
        style={{
          position: 'absolute',
          top: `${MH_BODY_BOUNDS.topPx}px`,
          left: `${MH_A4_METRICS.safeMarginXPx}px`,
          right: `${MH_A4_METRICS.safeMarginXPx}px`,
          bottom: `${MH_BODY_BOUNDS.bottomPx}px`,
          overflow: 'hidden',
          letterSpacing: '0px',
        }}
        dangerouslySetInnerHTML={{ __html: htmlChunk }}
      />

      {/* Transparent Stamp & Signature overlays on bottom of LAST page above footer */}
      {pageIdx === totalPages - 1 && renderPageOverlays(interactive)}

      {/* Subtle page counter when multi-page */}
      {totalPages > 1 && (
        <div
          style={{
            position: 'absolute',
            bottom: `${MH_A4_METRICS.footerHeightPx + 4}px`,
            left: `${MH_A4_METRICS.safeMarginXPx}px`,
            fontSize: '10px',
            color: '#64748b',
            fontWeight: 600,
          }}
        >
          {isAr ? `صفحة ${pageIdx + 1} من ${totalPages}` : `Page ${pageIdx + 1} of ${totalPages}`}
        </div>
      )}

      {/* Full-width Footer PNG pinned at bottom in exact aspect ratio */}
      <img
        src={BRAND.footer}
        alt="Your Company Official Footer"
        draggable={false}
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: 'auto',
          display: 'block',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      />
    </div>
  );

  return (
    <>
      {/* Isolated Native Print Sheet under document.body matching Preview & PDF 1:1 */}
      <PrintPortal>
        <div className="bg-white">
          {pages.map((chunk, idx) => renderSheet(chunk, idx, pages.length, false))}
        </div>
      </PrintPortal>

      {/* Hidden Offscreen Measurement Stage matching exact 710px safe body width */}
      <div
        aria-hidden="true"
        dir={dir}
        ref={measureRef}
        style={{
          position: 'fixed',
          left: '-14000px',
          top: 0,
          width: `${MH_BODY_BOUNDS.widthPx}px`,
          visibility: 'hidden',
          pointerEvents: 'none',
          backgroundColor: '#ffffff',
          color: '#0f172a',
          letterSpacing: '0px',
          direction: dir,
        }}
        className="space-y-4 font-sans text-slate-900"
      >
        {children}
      </div>

      {/* Modal Backdrop & Preview UI */}
      <div
        id="print-modal-backdrop"
        className="fixed inset-0 bg-black/65 backdrop-blur-xs z-[70] flex justify-center items-center p-2 sm:p-4 no-print"
        onClick={onClose}
        aria-modal="true"
        role="dialog"
      >
        <div
          id="print-modal-dialog"
          dir={dir}
          className="bg-card dark:bg-dark-card rounded-2xl shadow-2xl w-full max-w-5xl flex flex-col max-h-[94vh] overflow-hidden border border-border dark:border-dark-border"
          onClick={e => e.stopPropagation()}
        >
          {/* Header & Controls Bar */}
          <div className="px-4 py-3 border-b border-border dark:border-dark-border bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-text-primary dark:text-dark-text-primary">
                  {title}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {subtitle || (isAr ? 'معاينة A4 الرسمية المطابقة لملف PDF والطباعة' : 'Official A4 Print & PDF Preview')}
                  {' • '}
                  <span className="font-bold text-primary dark:text-amber-400">
                    {isAr ? `${pages.length} ${pages.length === 1 ? 'صفحة' : 'صفحات'}` : `${pages.length} page(s)`}
                  </span>
                </p>
              </div>
            </div>

            {/* Stamp / Signature Toggles + Preview Tools */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={showStamp}
                onClick={() => {
                  setShowStamp(v => !v);
                  setActiveOverlay(showStamp ? null : 'stamp');
                }}
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                  showStamp
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                }`}
              >
                <Stamp className="w-3.5 h-3.5" />
                <span>{isAr ? 'ختم الشركة' : 'Stamp'}</span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={showSignature}
                onClick={() => {
                  setShowSignature(v => !v);
                  setActiveOverlay(showSignature ? null : 'signature');
                }}
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                  showSignature
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>{isAr ? 'التوقيع' : 'Signature'}</span>
              </button>

              {(showStamp || showSignature) && (
                <button
                  type="button"
                  onClick={handleResetOverlays}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
                  title={isAr ? 'إعادة موضع وحجم الختم والتوقيع' : 'Reset stamp & signature position'}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? 'إعادة ضبط' : 'Reset'}</span>
                </button>
              )}

              {editableFieldsPanel && (
                <button
                  type="button"
                  onClick={() => setShowEditor(v => !v)}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                    showEditor
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تعديل البيانات' : 'Edit Fields'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setZoomMode(m => (m === 'fit' ? 'actual' : 'fit'))}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
                title={isAr ? 'تكبير/ملاءمة الصفحة' : 'Toggle Fit / 100% Zoom'}
              >
                {zoomMode === 'fit' ? <ZoomIn className="w-3.5 h-3.5" /> : <ZoomOut className="w-3.5 h-3.5" />}
                <span>{zoomMode === 'fit' ? `${Math.round(fitScale * 100)}%` : '100%'}</span>
              </button>

              {headerActions}

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Optional Editable Document Fields Drawer */}
          {showEditor && editableFieldsPanel && (
            <div className="px-4 py-3 bg-amber-50/70 dark:bg-slate-900 border-b border-amber-200 dark:border-slate-800 shrink-0">
              {editableFieldsPanel}
            </div>
          )}

          {/* Helper Hint when Stamp or Signature is ON */}
          {(showStamp || showSignature) && (
            <div className="px-4 py-1.5 bg-blue-50 dark:bg-blue-950/30 border-b border-blue-200/70 dark:border-blue-900/50 text-[11px] text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2 shrink-0">
              <span>
                {isAr
                  ? '💡 اسحب الختم أو التوقيع في الصفحة الأخيرة لتغيير مكانه، أو اسحب النقطة الذهبية لتغيير الحجم (يُحفظ الموضع تلقائياً).'
                  : '💡 Drag Stamp or Signature on the last page to move, or drag the gold corner handle to resize (position is remembered).'}
              </span>
            </div>
          )}

          {/* Scrollable 1:1 Paginated A4 Print Preview Canvas */}
          <div
            ref={previewAreaRef}
            id="printable-invoice-wrapper"
            className="flex-1 overflow-auto bg-slate-200/80 dark:bg-slate-950/80 p-4 sm:p-6 flex flex-col items-center gap-6"
          >
            {pages.map((chunk, idx) => (
              <div
                key={`scaled-wrapper-${idx}`}
                dir="ltr"
                style={{
                  width: `${Math.round(MH_A4_METRICS.pageWidthPx * effectiveScale)}px`,
                  height: `${Math.round(MH_A4_METRICS.pageHeightPx * effectiveScale)}px`,
                  position: 'relative',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: `${MH_A4_METRICS.pageWidthPx}px`,
                    height: `${MH_A4_METRICS.pageHeightPx}px`,
                    transform: `scale(${effectiveScale})`,
                    transformOrigin: 'top left',
                  }}
                >
                  {renderSheet(chunk, idx, pages.length, true)}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Export & Print Actions Bar */}
          <div className="px-3 sm:px-5 py-3 border-t border-border dark:border-dark-border bg-white dark:bg-slate-900 flex items-center justify-end gap-2 shrink-0">
            <button
              onClick={onClose}
              type="button"
              className="min-h-[44px] min-w-[44px] text-slate-600 bg-white hover:bg-slate-100 rounded-xl border border-slate-200 text-sm font-medium px-4 py-2 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>

            <button
              disabled={isGeneratingPdf || isPreparingDocument}
              onClick={handleDownloadPdf}
              type="button"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 text-white bg-amber-600 hover:bg-amber-700 font-semibold rounded-xl text-sm px-5 py-2 shadow-sm transition ${
                isGeneratingPdf ? 'opacity-70 cursor-not-allowed' : ''
              }`}
            >
              <Download className="w-4 h-4" />
              <span>
                {isGeneratingPdf
                  ? (isAr ? 'جاري تصدير PDF عالي الدقة...' : 'Exporting High-DPI PDF...')
                  : (isAr ? 'تحميل PDF' : 'Download PDF')}
              </span>
            </button>

            <button
              onClick={handlePrint}
              disabled={isPreparingDocument}
              type="button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 text-white bg-primary hover:bg-primary-hover font-semibold rounded-xl text-sm px-5 py-2 shadow-sm transition"
            >
              <Printer className="w-4 h-4" />
              <span>{isAr ? 'طباعة' : 'Print'}</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default LetterheadPreviewShell;
