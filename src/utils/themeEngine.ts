import { DEFAULT_FONT_STACKS, ThemeDefinition, THEMES } from '../../shared/themes.ts';
import { WorkspacePreferences } from './storage.ts';

function buildBackgroundPattern(theme: ThemeDefinition): string {
  const { backgroundPattern } = theme.style;
  const accent = theme.palette.accentPrimary;
  const secondary = theme.palette.accentSecondary;

  if (backgroundPattern === 'grid') {
    return `linear-gradient(to right, ${accent}14 1px, transparent 1px), linear-gradient(to bottom, ${accent}14 1px, transparent 1px)`;
  }
  if (backgroundPattern === 'radial') {
    return `radial-gradient(ellipse 80% 45% at 50% -10%, ${accent}1e, transparent 70%)`;
  }
  if (backgroundPattern === 'aurora') {
    return `radial-gradient(ellipse 65% 45% at 15% 0%, ${accent}24, transparent 65%), radial-gradient(ellipse 65% 45% at 85% 0%, ${secondary}22, transparent 65%)`;
  }
  if (backgroundPattern === 'sand') {
    return `radial-gradient(ellipse 75% 45% at 75% 0%, ${accent}1f, transparent 70%), radial-gradient(ellipse 60% 40% at 15% 100%, ${secondary}16, transparent 70%)`;
  }
  if (backgroundPattern === 'scanline') {
    return `repeating-linear-gradient(0deg, transparent, transparent 3px, ${accent}0b 4px)`;
  }
  if (backgroundPattern === 'gradient') {
    return `linear-gradient(180deg, ${accent}14 0%, transparent 42%)`;
  }
  return 'none';
}

export function resolveActiveTheme(
  themeId: string,
  customTheme?: ThemeDefinition | null
): ThemeDefinition {
  if (themeId === 'custom-studio' && customTheme) {
    return customTheme;
  }
  if (customTheme && customTheme.id === themeId) {
    return customTheme;
  }
  return THEMES.find((t) => t.id === themeId) ?? THEMES[0];
}

export function applyThemeToDocument(
  theme: ThemeDefinition,
  prefs: Pick<
    WorkspacePreferences,
    'amoledMode' | 'reduceMotion' | 'highContrast' | 'fontFamilyOverride' | 'animationSpeedOverride'
  >
) {
  const root = document.documentElement;
  const effectiveMode = prefs.amoledMode ? 'dark' : theme.mode;

  if (effectiveMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.classList.toggle('jarvis-reduce-motion', Boolean(prefs.reduceMotion));
  root.classList.toggle('jarvis-high-contrast', Boolean(prefs.highContrast));

  const canvasColor = prefs.amoledMode ? '#000000' : theme.palette.canvas;
  const surfaceColor = prefs.amoledMode ? '#08080a' : theme.palette.surface;
  const surfaceSubtle = prefs.amoledMode ? '#111116' : theme.palette.surfaceSubtle;

  const displayFont =
    prefs.fontFamilyOverride === 'mono'
      ? DEFAULT_FONT_STACKS.mono
      : prefs.fontFamilyOverride === 'manrope'
      ? DEFAULT_FONT_STACKS.manrope
      : prefs.fontFamilyOverride === 'outfit'
      ? DEFAULT_FONT_STACKS.outfit
      : prefs.fontFamilyOverride === 'jakarta'
      ? DEFAULT_FONT_STACKS.jakarta
      : theme.typography.displayFont;

  const bodyFont =
    prefs.fontFamilyOverride === 'mono'
      ? DEFAULT_FONT_STACKS.mono
      : prefs.fontFamilyOverride === 'manrope'
      ? DEFAULT_FONT_STACKS.manrope
      : prefs.fontFamilyOverride === 'outfit'
      ? DEFAULT_FONT_STACKS.outfit
      : theme.typography.bodyFont;

  const animSpeed = prefs.reduceMotion
    ? 'none'
    : prefs.animationSpeedOverride !== 'theme'
    ? prefs.animationSpeedOverride
    : theme.style.animationSpeed;

  const animMs =
    animSpeed === 'none' ? '0ms' : animSpeed === 'snappy' ? '120ms' : animSpeed === 'calm' ? '260ms' : '180ms';

  root.style.setProperty('--canvas', canvasColor);
  root.style.setProperty('--surface', surfaceColor);
  root.style.setProperty('--surface-subtle', surfaceSubtle);
  root.style.setProperty('--border-hairline', theme.palette.border);
  root.style.setProperty('--text-primary', theme.palette.textPrimary);
  root.style.setProperty('--text-secondary', theme.palette.textSecondary);
  root.style.setProperty('--text-muted', theme.palette.textMuted);
  root.style.setProperty('--accent-blue', theme.palette.accentPrimary);
  root.style.setProperty('--accent-blue-hover', theme.palette.accentPrimaryHover);
  root.style.setProperty('--accent-green', theme.palette.accentSecondary);
  root.style.setProperty('--accent-on-primary', theme.palette.accentTextOnPrimary);
  root.style.setProperty('--font-display', displayFont);
  root.style.setProperty('--font-body', bodyFont);
  root.style.setProperty('--font-mono', theme.typography.monoFont);
  root.style.setProperty('--radius-card', `${theme.style.borderRadiusPx}px`);
  root.style.setProperty('--anim-duration', animMs);
  root.style.setProperty('--bg-pattern-image', prefs.amoledMode ? 'none' : buildBackgroundPattern(theme));
  root.style.backgroundSize = theme.style.backgroundPattern === 'grid' ? '36px 36px' : 'auto';
}
