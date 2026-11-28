export function generateBaseUsername(fullName: string): string {
  const cleaned = String(fullName || '')
    .replace(/^(?:dr|prof|mrs|mr|ms)(?:\.\s*|\s+)/i, '')
    .replace(/\./g, ' ')
    .trim()
    .toLowerCase();

  const tokens = cleaned
    .split(/\s+/)
    .map(t => t.replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);

  if (tokens.length === 0) return 'faculty';
  const joined = tokens.join('');
  return joined.slice(0, 32) || 'faculty';
}

export function resolveUniqueUsername(base: string, taken: Set<string>): string {
  const cleanBase = base.replace(/[^a-z0-9_-]/g, '').toLowerCase() || 'faculty';
  if (!taken.has(cleanBase)) {
    taken.add(cleanBase);
    return cleanBase;
  }
  let suffix = 2;
  while (taken.has(`${cleanBase}${suffix}`)) {
    suffix++;
  }
  const candidate = `${cleanBase}${suffix}`;
  taken.add(candidate);
  return candidate;
}
