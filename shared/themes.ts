export interface ThemeDefinition {
  id: string;
  number: number;
  name: string;
  tagline: string;
  mode: 'dark' | 'light';
  isCustom?: boolean;
  regionNote?: string;
  palette: {
    canvas: string;
    surface: string;
    surfaceSubtle: string;
    border: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accentPrimary: string;
    accentPrimaryHover: string;
    accentSecondary: string;
    accentTextOnPrimary: string;
  };
  typography: {
    displayFont: string;
    bodyFont: string;
    monoFont: string;
  };
  style: {
    borderRadiusPx: number;
    bubbleStyle: 'rounded' | 'sharp' | 'terminal' | 'minimal';
    animationSpeed: 'none' | 'calm' | 'normal' | 'snappy';
    backgroundPattern: 'none' | 'grid' | 'radial' | 'aurora' | 'sand' | 'scanline' | 'gradient';
  };
}

export const DEFAULT_FONT_STACKS = {
  jakarta: "'Plus Jakarta Sans', 'Noto Sans Devanagari', system-ui, sans-serif",
  dmSans: "'DM Sans', 'Noto Sans Devanagari', system-ui, sans-serif",
  manrope: "'Manrope', 'Noto Sans Devanagari', system-ui, sans-serif",
  outfit: "'Outfit', 'Noto Sans Devanagari', system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
};

export const THEMES: ThemeDefinition[] = [
  {
    id: 'jarvis-classic',
    number: 1,
    name: 'JARVIS Classic',
    tagline: 'Deep navy surfaces with crisp cobalt accents.',
    mode: 'dark',
    palette: {
      canvas: '#070b14',
      surface: '#0e1525',
      surfaceSubtle: '#141e33',
      border: '#1f2d4a',
      textPrimary: '#f1f5f9',
      textSecondary: '#b6c4da',
      textMuted: '#7f92b0',
      accentPrimary: '#3b82f6',
      accentPrimaryHover: '#2563eb',
      accentSecondary: '#10b981',
      accentTextOnPrimary: '#ffffff',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 12, bubbleStyle: 'rounded', animationSpeed: 'normal', backgroundPattern: 'radial' },
  },
  {
    id: 'midnight-black',
    number: 2,
    name: 'Midnight Black',
    tagline: 'Pure AMOLED black with dark charcoal cards and quiet blue.',
    mode: 'dark',
    palette: {
      canvas: '#000000',
      surface: '#0a0a0c',
      surfaceSubtle: '#141418',
      border: '#26262d',
      textPrimary: '#f4f4f5',
      textSecondary: '#b3b3bc',
      textMuted: '#7e7e8a',
      accentPrimary: '#60a5fa',
      accentPrimaryHover: '#3b82f6',
      accentSecondary: '#34d399',
      accentTextOnPrimary: '#04070d',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 10, bubbleStyle: 'rounded', animationSpeed: 'calm', backgroundPattern: 'none' },
  },
  {
    id: 'cyber-blue',
    number: 3,
    name: 'Cyber Blue',
    tagline: 'Electric blue panels layered over a fine technical grid.',
    mode: 'dark',
    palette: {
      canvas: '#030d1e',
      surface: '#071730',
      surfaceSubtle: '#0d2345',
      border: '#193b6b',
      textPrimary: '#e6f2ff',
      textSecondary: '#9ec4eb',
      textMuted: '#6a96c7',
      accentPrimary: '#0ea5e9',
      accentPrimaryHover: '#0284c7',
      accentSecondary: '#22d3ee',
      accentTextOnPrimary: '#021224',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.outfit,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 8, bubbleStyle: 'sharp', animationSpeed: 'snappy', backgroundPattern: 'grid' },
  },
  {
    id: 'neon-green',
    number: 4,
    name: 'Neon Green',
    tagline: 'Dark technical console with crisp emerald highlights.',
    mode: 'dark',
    palette: {
      canvas: '#050d09',
      surface: '#0b1811',
      surfaceSubtle: '#12261b',
      border: '#1e3e2c',
      textPrimary: '#e7f8ee',
      textSecondary: '#a3cfba',
      textMuted: '#6da388',
      accentPrimary: '#22c55e',
      accentPrimaryHover: '#16a34a',
      accentSecondary: '#84cc16',
      accentTextOnPrimary: '#04140a',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.mono,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 6, bubbleStyle: 'terminal', animationSpeed: 'snappy', backgroundPattern: 'grid' },
  },
  {
    id: 'iron-man-interface',
    number: 5,
    name: 'Iron Man Interface',
    tagline: 'Dark metallic red and gold inspired precision aesthetic.',
    mode: 'dark',
    palette: {
      canvas: '#120607',
      surface: '#1d0b0d',
      surfaceSubtle: '#2a1114',
      border: '#4e2427',
      textPrimary: '#fef2f2',
      textSecondary: '#e5bdb8',
      textMuted: '#b5847e',
      accentPrimary: '#f59e0b',
      accentPrimaryHover: '#d97706',
      accentSecondary: '#ef4444',
      accentTextOnPrimary: '#1a0c02',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.outfit,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 14, bubbleStyle: 'rounded', animationSpeed: 'normal', backgroundPattern: 'radial' },
  },
  {
    id: 'arctic-ice',
    number: 6,
    name: 'Arctic Ice',
    tagline: 'Frost white and ice blue with calm luminous contrast.',
    mode: 'light',
    palette: {
      canvas: '#eff7fb',
      surface: '#f9fdff',
      surfaceSubtle: '#e1f0f8',
      border: '#c2deec',
      textPrimary: '#0c2333',
      textSecondary: '#2d5066',
      textMuted: '#53768c',
      accentPrimary: '#0284c7',
      accentPrimaryHover: '#0369a1',
      accentSecondary: '#0d9488',
      accentTextOnPrimary: '#ffffff',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.manrope,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 14, bubbleStyle: 'minimal', animationSpeed: 'calm', backgroundPattern: 'gradient' },
  },
  {
    id: 'royal-purple',
    number: 7,
    name: 'Royal Purple',
    tagline: 'Deep aubergine surfaces paired with refined violet tones.',
    mode: 'dark',
    palette: {
      canvas: '#0c0714',
      surface: '#160e24',
      surfaceSubtle: '#221536',
      border: '#3a2658',
      textPrimary: '#f5f0ff',
      textSecondary: '#cbbde2',
      textMuted: '#9987b8',
      accentPrimary: '#a855f7',
      accentPrimaryHover: '#9333ea',
      accentSecondary: '#38bdf8',
      accentTextOnPrimary: '#ffffff',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.manrope,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 16, bubbleStyle: 'rounded', animationSpeed: 'calm', backgroundPattern: 'radial' },
  },
  {
    id: 'matrix-terminal',
    number: 8,
    name: 'Matrix Terminal',
    tagline: 'Phosphor green monospace console on pure pitch black.',
    mode: 'dark',
    palette: {
      canvas: '#010401',
      surface: '#050e05',
      surfaceSubtle: '#0b1c0b',
      border: '#194519',
      textPrimary: '#b8ffbd',
      textSecondary: '#6de376',
      textMuted: '#42a34a',
      accentPrimary: '#00e676',
      accentPrimaryHover: '#00c853',
      accentSecondary: '#76ff03',
      accentTextOnPrimary: '#011205',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.mono,
      bodyFont: DEFAULT_FONT_STACKS.mono,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 2, bubbleStyle: 'terminal', animationSpeed: 'snappy', backgroundPattern: 'scanline' },
  },
  {
    id: 'cyberpunk',
    number: 9,
    name: 'Cyberpunk',
    tagline: 'High-contrast nocturnal dark with magenta and electric cyan.',
    mode: 'dark',
    palette: {
      canvas: '#0d0617',
      surface: '#170b26',
      surfaceSubtle: '#25113b',
      border: '#4f1f6e',
      textPrimary: '#fdf2ff',
      textSecondary: '#e1b5ee',
      textMuted: '#ad7bb8',
      accentPrimary: '#ec4899',
      accentPrimaryHover: '#db2777',
      accentSecondary: '#06b6d4',
      accentTextOnPrimary: '#ffffff',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.outfit,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 4, bubbleStyle: 'sharp', animationSpeed: 'snappy', backgroundPattern: 'grid' },
  },
  {
    id: 'minimal-white',
    number: 10,
    name: 'Minimal White',
    tagline: 'Crisp light workspace with calm slate hierarchy.',
    mode: 'light',
    palette: {
      canvas: '#f8fafc',
      surface: '#ffffff',
      surfaceSubtle: '#f1f5f9',
      border: '#e2e8f0',
      textPrimary: '#0f172a',
      textSecondary: '#475569',
      textMuted: '#64748b',
      accentPrimary: '#1d4ed8',
      accentPrimaryHover: '#1e40af',
      accentSecondary: '#047857',
      accentTextOnPrimary: '#ffffff',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 10, bubbleStyle: 'minimal', animationSpeed: 'calm', backgroundPattern: 'none' },
  },
  {
    id: 'graphite',
    number: 11,
    name: 'Graphite',
    tagline: 'Architectural charcoal grey with brushed silver accents.',
    mode: 'dark',
    palette: {
      canvas: '#121316',
      surface: '#1a1c20',
      surfaceSubtle: '#24272d',
      border: '#343841',
      textPrimary: '#eceef2',
      textSecondary: '#b2b7c2',
      textMuted: '#838996',
      accentPrimary: '#cbd5e1',
      accentPrimaryHover: '#e2e8f0',
      accentSecondary: '#94a3b8',
      accentTextOnPrimary: '#0f1115',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.manrope,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 8, bubbleStyle: 'minimal', animationSpeed: 'none', backgroundPattern: 'none' },
  },
  {
    id: 'ocean-deep',
    number: 12,
    name: 'Ocean Deep',
    tagline: 'Deep pelagic navy accented with serene marine teal.',
    mode: 'dark',
    palette: {
      canvas: '#041219',
      surface: '#091f2a',
      surfaceSubtle: '#0f2c3a',
      border: '#1c4457',
      textPrimary: '#e6f5fa',
      textSecondary: '#a0c8d6',
      textMuted: '#6997a8',
      accentPrimary: '#14b8a6',
      accentPrimaryHover: '#0d9488',
      accentSecondary: '#38bdf8',
      accentTextOnPrimary: '#031c19',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.manrope,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 14, bubbleStyle: 'rounded', animationSpeed: 'calm', backgroundPattern: 'gradient' },
  },
  {
    id: 'emerald',
    number: 13,
    name: 'Emerald',
    tagline: 'Dark botanical forest surfaces with soft jade highlights.',
    mode: 'dark',
    palette: {
      canvas: '#06120e',
      surface: '#0c2019',
      surfaceSubtle: '#133026',
      border: '#214d3d',
      textPrimary: '#ebf9f3',
      textSecondary: '#a6d2c0',
      textMuted: '#6ea18d',
      accentPrimary: '#10b981',
      accentPrimaryHover: '#059669',
      accentSecondary: '#6ee7b7',
      accentTextOnPrimary: '#031a12',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 12, bubbleStyle: 'rounded', animationSpeed: 'calm', backgroundPattern: 'radial' },
  },
  {
    id: 'sunset',
    number: 14,
    name: 'Sunset',
    tagline: 'Warm dusk espresso layered with amber and coral tones.',
    mode: 'dark',
    palette: {
      canvas: '#160b0a',
      surface: '#231210',
      surfaceSubtle: '#321a17',
      border: '#522c27',
      textPrimary: '#fff2ec',
      textSecondary: '#e5bdb0',
      textMuted: '#b88677',
      accentPrimary: '#f97316',
      accentPrimaryHover: '#ea580c',
      accentSecondary: '#f43f5e',
      accentTextOnPrimary: '#1f0b03',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.outfit,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 16, bubbleStyle: 'rounded', animationSpeed: 'normal', backgroundPattern: 'gradient' },
  },
  {
    id: 'crimson',
    number: 15,
    name: 'Crimson',
    tagline: 'Obsidian black tempered with focused technical crimson.',
    mode: 'dark',
    palette: {
      canvas: '#0d0607',
      surface: '#170b0d',
      surfaceSubtle: '#231014',
      border: '#3f1e24',
      textPrimary: '#fdf2f4',
      textSecondary: '#ddb2ba',
      textMuted: '#ab7983',
      accentPrimary: '#e11d48',
      accentPrimaryHover: '#be123c',
      accentSecondary: '#fb7185',
      accentTextOnPrimary: '#ffffff',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 6, bubbleStyle: 'sharp', animationSpeed: 'normal', backgroundPattern: 'none' },
  },
  {
    id: 'holographic',
    number: 16,
    name: 'Holographic',
    tagline: 'Layered translucent-feel indigo with cyan and violet light.',
    mode: 'dark',
    palette: {
      canvas: '#07091b',
      surface: '#101433',
      surfaceSubtle: '#1a204d',
      border: '#2e3875',
      textPrimary: '#eef2ff',
      textSecondary: '#bcc5f0',
      textMuted: '#8996cc',
      accentPrimary: '#22d3ee',
      accentPrimaryHover: '#06b6d4',
      accentSecondary: '#a78bfa',
      accentTextOnPrimary: '#051520',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.outfit,
      bodyFont: DEFAULT_FONT_STACKS.manrope,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 16, bubbleStyle: 'rounded', animationSpeed: 'snappy', backgroundPattern: 'aurora' },
  },
  {
    id: 'titanium',
    number: 17,
    name: 'Titanium',
    tagline: 'Industrial gunmetal and crisp steel with high legibility.',
    mode: 'dark',
    palette: {
      canvas: '#0e1116',
      surface: '#171c24',
      surfaceSubtle: '#222936',
      border: '#384354',
      textPrimary: '#f1f5f9',
      textSecondary: '#b4c0cf',
      textMuted: '#7f8ea3',
      accentPrimary: '#38bdf8',
      accentPrimaryHover: '#0ea5e9',
      accentSecondary: '#cbd5e1',
      accentTextOnPrimary: '#07141f',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.manrope,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 4, bubbleStyle: 'sharp', animationSpeed: 'calm', backgroundPattern: 'grid' },
  },
  {
    id: 'desert-gold',
    number: 18,
    name: 'Desert Gold',
    tagline: 'Rajasthan sandstone warmth with antique gold accents.',
    regionNote: 'Made in Rajasthan, India',
    mode: 'dark',
    palette: {
      canvas: '#160f08',
      surface: '#22170d',
      surfaceSubtle: '#302114',
      border: '#4e3722',
      textPrimary: '#fcf4e8',
      textSecondary: '#e2cba7',
      textMuted: '#b59971',
      accentPrimary: '#d9a441',
      accentPrimaryHover: '#c48f2d',
      accentSecondary: '#e07a5f',
      accentTextOnPrimary: '#1a1106',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 12, bubbleStyle: 'rounded', animationSpeed: 'calm', backgroundPattern: 'sand' },
  },
  {
    id: 'aurora',
    number: 19,
    name: 'Aurora',
    tagline: 'Northern-lights blend of deep slate, teal, and soft violet.',
    mode: 'dark',
    palette: {
      canvas: '#050c14',
      surface: '#0b1926',
      surfaceSubtle: '#12273a',
      border: '#21415e',
      textPrimary: '#edf7ff',
      textSecondary: '#abc9e0',
      textMuted: '#7398b5',
      accentPrimary: '#2dd4bf',
      accentPrimaryHover: '#14b8a6',
      accentSecondary: '#818cf8',
      accentTextOnPrimary: '#041a18',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.outfit,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 14, bubbleStyle: 'rounded', animationSpeed: 'calm', backgroundPattern: 'aurora' },
  },
  {
    id: 'custom-studio',
    number: 20,
    name: 'Custom Studio',
    tagline: 'User-defined palette, typography, radius, and motion.',
    mode: 'dark',
    isCustom: true,
    palette: {
      canvas: '#0b1020',
      surface: '#131b31',
      surfaceSubtle: '#1c2644',
      border: '#2c3b66',
      textPrimary: '#f1f5f9',
      textSecondary: '#bcc8de',
      textMuted: '#8596b5',
      accentPrimary: '#38bdf8',
      accentPrimaryHover: '#0ea5e9',
      accentSecondary: '#34d399',
      accentTextOnPrimary: '#05141e',
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: { borderRadiusPx: 12, bubbleStyle: 'rounded', animationSpeed: 'normal', backgroundPattern: 'radial' },
  },
];

export function findThemeByIdOrName(input: string, allThemes: ThemeDefinition[] = THEMES): ThemeDefinition | undefined {
  const norm = input.trim().toLowerCase();
  if (!norm) return undefined;
  return allThemes.find(
    (t) =>
      t.id.toLowerCase() === norm ||
      t.name.toLowerCase() === norm ||
      t.name.toLowerCase().includes(norm) ||
      norm.includes(t.name.toLowerCase()) ||
      norm.includes(t.id.replace(/-/g, ' '))
  );
}

// WCAG luminance & contrast ratio calculator for ThemeEngine validation
function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const vals = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2];
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return 1;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function validateThemeJson(raw: unknown): ThemeDefinition | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const p = obj.palette as Record<string, unknown> | undefined;
  if (!p || typeof p !== 'object') return null;
  const hexOk = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim());
  const required = [
    'canvas',
    'surface',
    'surfaceSubtle',
    'border',
    'textPrimary',
    'textSecondary',
    'textMuted',
    'accentPrimary',
    'accentPrimaryHover',
    'accentSecondary',
    'accentTextOnPrimary',
  ] as const;
  if (!required.every((k) => hexOk(p[k]))) return null;

  const styleObj = (obj.style as Record<string, unknown>) ?? {};
  const radius = Math.min(24, Math.max(0, Number(styleObj.borderRadiusPx ?? 12)));
  const mode = obj.mode === 'light' ? 'light' : 'dark';
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 48) : 'Imported Custom Theme';

  return {
    id: `custom-${Date.now()}`,
    number: 20,
    name,
    tagline: typeof obj.tagline === 'string' ? obj.tagline.slice(0, 100) : 'Custom imported theme.',
    mode,
    isCustom: true,
    palette: {
      canvas: String(p.canvas),
      surface: String(p.surface),
      surfaceSubtle: String(p.surfaceSubtle),
      border: String(p.border),
      textPrimary: String(p.textPrimary),
      textSecondary: String(p.textSecondary),
      textMuted: String(p.textMuted),
      accentPrimary: String(p.accentPrimary),
      accentPrimaryHover: String(p.accentPrimaryHover),
      accentSecondary: String(p.accentSecondary),
      accentTextOnPrimary: String(p.accentTextOnPrimary),
    },
    typography: {
      displayFont: DEFAULT_FONT_STACKS.jakarta,
      bodyFont: DEFAULT_FONT_STACKS.dmSans,
      monoFont: DEFAULT_FONT_STACKS.mono,
    },
    style: {
      borderRadiusPx: Number.isFinite(radius) ? radius : 12,
      bubbleStyle: ['rounded', 'sharp', 'terminal', 'minimal'].includes(String(styleObj.bubbleStyle))
        ? (styleObj.bubbleStyle as ThemeDefinition['style']['bubbleStyle'])
        : 'rounded',
      animationSpeed: ['none', 'calm', 'normal', 'snappy'].includes(String(styleObj.animationSpeed))
        ? (styleObj.animationSpeed as ThemeDefinition['style']['animationSpeed'])
        : 'normal',
      backgroundPattern: ['none', 'grid', 'radial', 'aurora', 'sand', 'scanline', 'gradient'].includes(
        String(styleObj.backgroundPattern)
      )
        ? (styleObj.backgroundPattern as ThemeDefinition['style']['backgroundPattern'])
        : 'none',
    },
  };
}
