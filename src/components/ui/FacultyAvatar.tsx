interface Props {
  name: string;
  image: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

function getInitials(name: string): string {
  return name
    .replace(/^(dr\.|mr\.|mrs\.|ms\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase();
}

const sizeMap = {
  sm: 'w-10 h-10 text-sm',
  md: 'w-16 h-16 text-lg',
  lg: 'w-24 h-24 text-2xl',
  xl: 'w-36 h-36 text-3xl',
};

export default function FacultyAvatar({ name, image, size = 'md', className = '' }: Props) {
  const initials = getInitials(name);
  const sizeClass = sizeMap[size];

  return (
    <div className={`relative ${sizeClass} rounded-full overflow-hidden ${className}`}>
      {image ? (
        <>
          <img
            src={image}
            alt={name}
            className="w-full h-full object-cover object-top"
            loading="lazy"
            onError={e => {
              const target = e.currentTarget as HTMLImageElement;
              target.style.display = 'none';
              const fallback = target.nextElementSibling as HTMLElement | null;
              if (fallback) fallback.style.display = 'flex';
            }}
          />
          <div
            className="absolute inset-0 bg-navy-800 items-center justify-center text-white font-bold font-display hidden"
            aria-hidden="true"
          >
            {initials}
          </div>
        </>
      ) : (
        <div className="w-full h-full bg-navy-800 flex items-center justify-center text-white font-bold font-display">
          {initials}
        </div>
      )}
    </div>
  );
}
