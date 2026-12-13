import React, { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, FileText, Loader2, X } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { usePortfolio } from '../context/usePortfolio';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface CVModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ViewerStatus = 'loading' | 'ready' | 'iframe' | 'unavailable';

function getDownloadUrl(url: string): string {
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.hostname.endsWith('sanity.io')) {
      parsed.searchParams.set('dl', 'Bhumika_Pagaria_CV.pdf');
      return parsed.toString();
    }
  } catch {
    // Fall back to the raw URL if parsing fails.
  }
  return url;
}

// Displays the actual uploaded CV PDF inside a site-themed modal using pdf.js so there's
// no dark browser PDF chrome, with Download CV and Open CV (new tab) actions below.
export const CVModal: React.FC<CVModalProps> = ({ isOpen, onClose }) => {
  const portfolioData = usePortfolio();
  const resumeUrl = (portfolioData.personalInfo as { resumeUrl?: string })?.resumeUrl || '';
  const pagesContainerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<ViewerStatus>('loading');
  const [pageCount, setPageCount] = useState(0);

  useEffect(() => {
    if (!isOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const container = pagesContainerRef.current;
    if (container) container.innerHTML = '';

    if (!resumeUrl) {
      setStatus('unavailable');
      setPageCount(0);
      return;
    }

    let cancelled = false;
    setStatus('loading');
    setPageCount(0);

    const loadingTask = pdfjsLib.getDocument({ url: resumeUrl });

    loadingTask.promise
      .then(async (pdf) => {
        if (cancelled) return;
        setPageCount(pdf.numPages);

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const renderWidth = 820;

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const scale = (renderWidth / baseViewport.width) * dpr;
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.className = 'block w-full h-auto rounded-xl border border-black/15 bg-white shadow-sm';

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          await page.render({ canvasContext: ctx, canvas, viewport }).promise;
          if (cancelled) return;

          pagesContainerRef.current?.appendChild(canvas);
        }

        if (!cancelled) setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const name = (err as { name?: string })?.name;
        const isInvalidOrMissing =
          name === 'InvalidPDFException' || name === 'MissingPDFException';

        // If an external URL blocked CORS for pdf.js, fall back to a clean iframe embed;
        // if no valid PDF exists at all (e.g. missing local fallback), show a friendly notice.
        if (!isInvalidOrMissing && /^https?:\/\//i.test(resumeUrl)) {
          setStatus('iframe');
        } else {
          setStatus('unavailable');
        }
      });

    return () => {
      cancelled = true;
      loadingTask.destroy();
    };
  }, [isOpen, resumeUrl]);

  if (!isOpen) return null;

  const downloadUrl = resumeUrl ? getDownloadUrl(resumeUrl) : '';
  const hasValidActions = status !== 'unavailable' && Boolean(resumeUrl);

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto overscroll-contain"
      onClick={onClose}
    >
      <div
        className="bg-white text-black rounded-3xl sm:rounded-[2.5rem] border-2 border-black w-full max-w-3xl max-h-[90vh] overflow-hidden relative shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] sm:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] my-auto box-border flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between px-6 sm:px-8 pt-5 pb-4 border-b border-black/10">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-black bg-neutral-100 text-black">
              cv
            </span>
            {status === 'ready' && pageCount > 0 && (
              <span className="text-xs font-mono text-neutral-500">
                {pageCount} {pageCount === 1 ? 'page' : 'pages'}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full border border-black hover:bg-black hover:text-white transition-colors cursor-pointer"
            aria-label="Close CV preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable PDF Preview Area */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain cv-scrollbar my-3 mr-2.5 sm:mr-3.5 pl-4 pr-2 sm:pl-6 sm:pr-3 py-1">
          {status === 'loading' && (
            <div className="flex flex-col items-center justify-center py-24 text-neutral-500 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-black" />
              <span className="text-xs font-mono uppercase tracking-wider">Loading CV...</span>
            </div>
          )}

          {status === 'unavailable' && (
            <div className="flex flex-col items-center justify-center text-center py-20 px-6 rounded-2xl border-2 border-dashed border-black/20 bg-neutral-50">
              <FileText className="w-8 h-8 text-neutral-400 mb-3" />
              <p className="font-display font-bold text-lg text-black">CV PDF not loaded</p>
              <p className="text-sm text-neutral-600 mt-1 max-w-md">
                Upload your CV PDF in Sanity Studio under <strong>About Me &amp; Social Links → Resume / CV PDF Document</strong> and make sure localhost is connected to Sanity.
              </p>
            </div>
          )}

          {status === 'iframe' && resumeUrl && (
            <iframe
              src={`${resumeUrl}#toolbar=0&navpanes=0&view=FitH`}
              title="Curriculum Vitae"
              className="w-full h-[64vh] rounded-2xl border border-black/15 bg-white"
            />
          )}

          <div
            ref={pagesContainerRef}
            className={`space-y-4 rounded-2xl bg-neutral-100/80 p-3 sm:p-4 border border-black/10 ${
              status === 'ready' ? 'block' : 'hidden'
            }`}
          />
        </div>

        {/* Bottom Action Buttons */}
        {hasValidActions && (
          <div className="px-6 sm:px-8 py-4 border-t border-black/15 bg-white flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <a
              href={downloadUrl}
              download="Bhumika_Pagaria_CV.pdf"
              className="btn-pill btn-pill-dark py-3 px-6 text-sm inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Download CV</span>
            </a>

            <a
              href={resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-pill btn-pill-light py-3 px-6 text-sm inline-flex items-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open CV</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
