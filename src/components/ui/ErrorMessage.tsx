interface Props {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export default function ErrorMessage({ message, onRetry, className = '' }: Props) {
  return (
    <div className={`rounded-xl border border-red-200 bg-red-50 p-4 ${className}`} role="alert">
      <p className="text-sm text-red-700 font-medium">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 text-xs text-red-600 underline underline-offset-2 hover:text-red-800"
        >
          Try again
        </button>
      )}
    </div>
  );
}
