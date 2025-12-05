export type ImageColors = { primary: string; secondary: string } | null;

function rgbaFromRgbString(rgb?: string, alpha = 1) {
    if (!rgb) return undefined;
    // rgb expected like "R,G,B"
    return `rgba(${rgb},${alpha})`;
}

export function makeCardStyle(colors: ImageColors, opts?: {
    primaryAlpha?: number;
    secondaryAlpha?: number;
    borderAlpha?: number;
    deg?: number;
}): Record<string, any> | undefined {
    if (!colors) return undefined;
    const primaryAlpha = opts?.primaryAlpha ?? 0.16;
    const secondaryAlpha = opts?.secondaryAlpha ?? 0.06;
    const borderAlpha = opts?.borderAlpha ?? 0.22;
    const deg = opts?.deg ?? 135;

    const bg = `linear-gradient(${deg}deg, ${rgbaFromRgbString(colors.primary, primaryAlpha)}, ${rgbaFromRgbString(colors.secondary, secondaryAlpha)})`;
    return {
        backgroundImage: bg,
        borderColor: rgbaFromRgbString(colors.primary, borderAlpha),
        borderStyle: 'solid'
    };
}

export function strokeColors(colors: ImageColors, opts?: { mainAlpha?: number; bgAlpha?: number }) {
    if (!colors) return { strokeMain: '#d4af37', strokeBg: 'rgba(212,175,55,0.22)' };
    const mainAlpha = opts?.mainAlpha ?? 0.95;
    const bgAlpha = opts?.bgAlpha ?? 0.22;
    return {
        strokeMain: rgbaFromRgbString(colors.primary, mainAlpha) as string,
        strokeBg: rgbaFromRgbString(colors.primary, bgAlpha) as string,
    };
}

export default makeCardStyle;
