interface Props {
  message?: string;
  className?: string;
}

export default function LoadingSpinner({ message = 'Loading…', className = '' }: Props) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-16 ${className}`} role="status" aria-live="polite">
      <div className="relative w-10 h-10">
        <div className="absolute inset-0 rounded-full border-4 border-navy-100"></div>
        <div className="absolute inset-0 rounded-full border-4 border-t-navy-800 animate-spin"></div>
      </div>
      {message && <p className="text-sm text-slate-500">{message}</p>}
    </div>
  );
}
