import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Download, Eye, Calendar, X, ExternalLink, AlertCircle, BookOpen, Loader2 } from 'lucide-react';
import type { StudyMaterial } from '../../types/portal';

interface Props {
  material: StudyMaterial;
  facultyName?: string;
  department?: string;
  highlighted?: boolean;
}

function formatDate(dateStr: string) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export function PdfPreviewModal({ material, onClose }: { material: StudyMaterial; onClose: () => void }) {
  const [previewMode, setPreviewMode] = useState<'direct' | 'embed'>('direct');
  const [loading, setLoading] = useState(true);
  const [iframeError, setIframeError] = useState(false);
  const embedUrl = `https://archive.org/embed/${encodeURIComponent(material.archiveIdentifier)}`;
  const activeSrc = previewMode === 'direct' ? material.downloadUrl : embedUrl;

  useEffect(() => {
    setLoading(true);
    setIframeError(false);
    const timer = window.setTimeout(() => {
      setLoading(prev => {
        if (prev) setIframeError(true);
        return false;
      });
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [activeSrc]);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-5xl w-full h-[85vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 bg-navy-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3 className="font-bold font-display text-sm sm:text-base truncate">{material.title}</h3>
            <p className="text-xs text-slate-300 truncate">
              {material.subject} {material.unit ? `• ${material.unit}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewMode(m => (m === 'direct' ? 'embed' : 'direct'))}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-medium bg-white/10 hover:bg-white/20 text-slate-200 px-2.5 py-1.5 rounded-lg transition-colors"
              title="Switch PDF preview mode"
            >
              {previewMode === 'direct' ? 'Archive.org Viewer' : 'Direct PDF'}
            </button>
            <a
              href={material.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-cmr-orange hover:bg-cmr-orange-600 text-white px-3 py-1.5 rounded-lg transition-colors"
            >
              <Download size={13} /> Download PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close preview"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 relative">
          {loading && !iframeError && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-100/90 gap-2 text-navy-900">
              <Loader2 size={28} className="animate-spin text-cmr-orange" />
              <p className="text-xs font-medium text-slate-600">Loading PDF preview…</p>
            </div>
          )}

          {iframeError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-3">
              <AlertCircle size={36} className="text-cmr-orange" />
              <p className="text-sm font-semibold text-navy-950">PDF preview is currently unavailable.</p>
              <p className="text-xs text-slate-500 max-w-md">
                Your browser could not display the inline PDF preview or Internet Archive is still processing this item. You can download or open the PDF directly.
              </p>
              <div className="flex flex-wrap justify-center gap-3 mt-1">
                <a
                  href={material.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-navy-900 text-white text-xs font-semibold rounded-xl hover:bg-navy-800"
                >
                  <Download size={13} /> Download PDF
                </a>
                <a
                  href={material.archiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-300 text-navy-900 text-xs font-semibold rounded-xl hover:bg-slate-50"
                >
                  <ExternalLink size={13} /> Open on Archive.org
                </a>
              </div>
            </div>
          ) : (
            <iframe
              key={activeSrc}
              src={activeSrc}
              title={material.title}
              className="w-full h-full border-0"
              allowFullScreen
              onLoad={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setIframeError(true);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default function StudyMaterialCard({ material, facultyName, department, highlighted = false }: Props) {
  const [showPreview, setShowPreview] = useState(false);

  const badgeStyle =
    material.fileType === 'PDF'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-cmr-orange-50 text-cmr-orange-600 border-cmr-orange/25';

  return (
    <>
      {showPreview && material.fileType === 'PDF' && (
        <PdfPreviewModal material={material} onClose={() => setShowPreview(false)} />
      )}

      <article
        id={`resource-${material.id}`}
        className={`scroll-mt-32 bg-white rounded-2xl border shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between ${
          highlighted ? 'border-cmr-orange ring-2 ring-cmr-orange/25' : 'border-slate-200/80'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${badgeStyle}`}>
                <FileText size={10} /> {material.fileType}
              </span>
              {material.unit && (
                <span className="text-[10px] font-bold bg-navy-50 text-navy-800 px-2.5 py-0.5 rounded-full">
                  {material.unit}
                </span>
              )}
              {department && (
                <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                  {department}
                </span>
              )}
            </div>
            {material.createdAt && (
              <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                <Calendar size={10} /> {formatDate(material.createdAt)}
              </span>
            )}
          </div>

          <h3 className="font-bold text-navy-950 font-display text-base leading-snug mb-1">
            {material.title}
          </h3>
          <div className="text-xs font-semibold text-cmr-green-700 flex items-center gap-1 mb-2">
            <BookOpen size={12} /> {material.subject}
          </div>

          {material.topic && (
            <p className="text-xs font-medium text-slate-700 mb-1">Topic: {material.topic}</p>
          )}
          {material.description && (
            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{material.description}</p>
          )}
        </div>

        <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-500 min-w-0 truncate">
            {facultyName ? (
              <Link to={`/faculty/${material.facultyId}`} className="font-semibold text-navy-800 hover:text-cmr-orange-600 transition-colors">
                {facultyName}
              </Link>
            ) : null}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {material.fileType === 'PDF' && (
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold bg-navy-50 hover:bg-navy-100 text-navy-900 px-3 py-1.5 rounded-lg transition-colors"
              >
                <Eye size={12} /> Preview
              </button>
            )}
            <a
              href={material.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold bg-cmr-orange hover:bg-cmr-orange-600 text-white px-3 py-1.5 rounded-lg transition-colors"
            >
              <Download size={12} /> Download
            </a>
          </div>
        </div>
      </article>
    </>
  );
}
