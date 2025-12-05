export function normalizeUsername(s?: string) {
    if (!s || typeof s !== 'string') return '';
    const trimmed = s.trim().toLowerCase();
    // allow letters, numbers, underscore, dot, hyphen
    return trimmed.replace(/[^a-z0-9_.-]/g, '').slice(0, 30);
}

export function isValidUsername(s?: string) {
    if (!s) return false;
    const v = normalizeUsername(s);
    return v.length >= 3 && v.length <= 30;
}
