interface Props {
  title: string;
  message?: string;
  icon?: string;
  className?: string;
  action?: { label: string; onClick: () => void };
}

export default function EmptyState({ title, message, icon = '📂', className = '', action }: Props) {
  return (
    <div className={`flex flex-col items-center justify-center gap-4 py-20 text-center ${className}`}>
      <div className="text-5xl">{icon}</div>
      <h3 className="text-lg font-semibold text-slate-700 font-display">{title}</h3>
      {message && <p className="text-sm text-slate-500 max-w-sm">{message}</p>}
      {action && (
        <button
          onClick={action.onClick}
          className="mt-2 px-4 py-2 bg-navy-800 text-white text-sm rounded-lg hover:bg-navy-700 transition-colors"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
