import { useState } from 'react';
import { AlertCircle, ExternalLink, RefreshCw } from 'lucide-react';

interface Props {
  embedUrl: string;
  archiveUrl: string;
  title: string;
}

export default function VideoPlayer({ embedUrl, archiveUrl, title }: Props) {
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [key, setKey] = useState(0);

  const handleRetry = () => {
    setError(false);
    setLoading(true);
    setKey(k => k + 1);
  };

  // Security: only allow archive.org embed URLs
  const isSafe =
    typeof embedUrl === 'string' &&
    (embedUrl.startsWith('https://archive.org/embed/') || embedUrl.startsWith('https://www.archive.org/embed/'));

  if (!isSafe) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <AlertCircle className="mx-auto text-red-400 mb-2" size={28} />
        <p className="text-sm text-red-700 font-medium">Invalid video source.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 relative">
      {loading && !error && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-4 border-navy-100 border-t-white rounded-full animate-spin"></div>
            <p className="text-xs text-slate-400">Loading video…</p>
          </div>
        </div>
      )}

      {error ? (
        <div className="bg-slate-900 p-10 text-center flex flex-col items-center gap-4">
          <AlertCircle className="text-slate-500" size={36} />
          <div>
            <p className="text-white font-medium text-sm">Video unavailable</p>
            <p className="text-slate-400 text-xs mt-1">The Internet Archive embed could not be loaded.</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/10 text-white text-xs rounded-lg hover:bg-white/20 transition-colors"
            >
              <RefreshCw size={12} /> Retry
            </button>
            <a
              href={archiveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/10 text-white text-xs rounded-lg hover:bg-white/20 transition-colors"
            >
              <ExternalLink size={12} /> Open on Archive.org
            </a>
          </div>
        </div>
      ) : (
        <div className="relative pt-[56.25%]">
          <iframe
            key={key}
            src={embedUrl}
            title={title}
            className="absolute inset-0 w-full h-full"
            allowFullScreen
            allow="fullscreen"
            onLoad={() => setLoading(false)}
            onError={() => { setLoading(false); setError(true); }}
            sandbox="allow-scripts allow-same-origin allow-presentation"
          />
        </div>
      )}

      {/* Controls bar */}
      {!error && !loading && (
        <div className="bg-slate-900 px-4 py-2 flex items-center justify-between">
          <span className="text-xs text-slate-400 truncate max-w-xs">{title}</span>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={archiveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-500 hover:text-white transition-colors"
              title="Open on Internet Archive"
            >
              <ExternalLink size={14} />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
