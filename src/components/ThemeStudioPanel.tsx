import React, { useRef, useState } from 'react';
import { Check, Copy, Download, RotateCcw, Upload } from 'lucide-react';
import {
  getContrastRatio,
  ThemeDefinition,
  THEMES,
  validateThemeJson,
} from '../../shared/themes.ts';
import { WorkspacePreferences } from '../utils/storage.ts';

interface ThemeStudioPanelProps {
  prefs: WorkspacePreferences;
  activeTheme: ThemeDefinition;
  onUpdatePrefs: (patch: Partial<WorkspacePreferences>) => void;
}

export function ThemeStudioPanel({
  prefs,
  activeTheme,
  onUpdatePrefs,
}: ThemeStudioPanelProps) {
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const customDraft: ThemeDefinition =
    prefs.customTheme ?? THEMES.find((t) => t.id === 'custom-studio') ?? THEMES[0];

  const contrast = getContrastRatio(
    activeTheme.palette.textPrimary,
    prefs.amoledMode ? '#000000' : activeTheme.palette.canvas
  );
  const contrastLabel = contrast >= 7 ? 'AAA' : contrast >= 4.5 ? 'AA' : 'Low';

  const updateCustomPalette = (
    key: keyof ThemeDefinition['palette'],
    value: string
  ) => {
    const next: ThemeDefinition = {
      ...customDraft,
      id: 'custom-studio',
      isCustom: true,
      palette: {
        ...customDraft.palette,
        [key]: value,
      },
    };
    onUpdatePrefs({ themeId: 'custom-studio', customTheme: next, theme: next.mode });
  };

  const updateCustomStyle = <K extends keyof ThemeDefinition['style']>(
    key: K,
    value: ThemeDefinition['style'][K]
  ) => {
    const next: ThemeDefinition = {
      ...customDraft,
      id: 'custom-studio',
      isCustom: true,
      style: {
        ...customDraft.style,
        [key]: value,
      },
    };
    onUpdatePrefs({ themeId: 'custom-studio', customTheme: next });
  };

  const handleDuplicateIntoCustom = (theme: ThemeDefinition) => {
    const duplicated: ThemeDefinition = {
      ...theme,
      id: 'custom-studio',
      number: 20,
      name: `${theme.name} Copy`,
      isCustom: true,
    };
    onUpdatePrefs({
      themeId: 'custom-studio',
      customTheme: duplicated,
      theme: duplicated.mode,
    });
    setImportMessage(`Duplicated "${theme.name}" into Custom Studio.`);
  };

  const handleExportActive = () => {
    const blob = new Blob([JSON.stringify(activeTheme, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-theme-${activeTheme.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = validateThemeJson(parsed);
      if (!valid) {
        setImportMessage('Invalid theme JSON. Required palette hex fields are missing.');
      } else {
        onUpdatePrefs({
          themeId: 'custom-studio',
          customTheme: { ...valid, id: 'custom-studio' },
          theme: valid.mode,
        });
        setImportMessage(`Imported "${valid.name}" into Custom Studio.`);
      }
    } catch {
      setImportMessage('Could not parse theme JSON file.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Active Theme Summary & Contrast Check */}
      <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Active: {String(activeTheme.number).padStart(2, '0')}. {activeTheme.name}
            {activeTheme.regionNote ? ` · ${activeTheme.regionNote}` : ''}
          </div>
          <div className="text-xs text-[var(--text-secondary)]">
            {activeTheme.tagline} · Contrast{' '}
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {contrast}:1 ({contrastLabel})
            </span>{' '}
            · Pattern: {activeTheme.style.backgroundPattern} · Radius: {activeTheme.style.borderRadiusPx}px
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleDuplicateIntoCustom(activeTheme)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
          >
            <Copy size={12} />
            <span>Duplicate</span>
          </button>
          <button
            type="button"
            onClick={handleExportActive}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
          >
            <Download size={12} />
            <span>Export JSON</span>
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportFile}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]"
          >
            <Upload size={12} />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdatePrefs({
                themeId: 'jarvis-classic',
                theme: 'dark',
                amoledMode: false,
                reduceMotion: false,
                highContrast: false,
                fontFamilyOverride: 'theme',
                animationSpeedOverride: 'theme',
                bubbleStyleOverride: 'theme',
              });
              setImportMessage('Restored default theme: JARVIS Classic.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {importMessage && (
        <p className="text-xs text-[var(--accent-green)]">{importMessage}</p>
      )}

      {/* 20-Theme Gallery Grid (each card uses its real preview palette) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {THEMES.map((theme) => {
          const rendered = theme.id === 'custom-studio' && prefs.customTheme ? prefs.customTheme : theme;
          const isSelected = prefs.themeId === theme.id;

          return (
            <button
              key={theme.id}
              type="button"
              onClick={() =>
                onUpdatePrefs({
                  themeId: theme.id,
                  theme: rendered.mode,
                  amoledMode: theme.id === 'midnight-black' ? prefs.amoledMode : false,
                })
              }
              style={{
                backgroundColor: rendered.palette.surface,
                borderColor: isSelected ? rendered.palette.accentPrimary : rendered.palette.border,
                borderRadius: `${Math.min(16, rendered.style.borderRadiusPx)}px`,
                color: rendered.palette.textPrimary,
              }}
              className={`text-left border p-3.5 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)] ${
                isSelected ? 'ring-1 ring-[var(--accent-blue)]' : 'hover:-translate-y-0.5'
              }`}
            >
              {/* Miniature surface preview */}
              <div
                style={{
                  backgroundColor: rendered.palette.canvas,
                  borderColor: rendered.palette.border,
                  borderRadius: `${Math.max(4, rendered.style.borderRadiusPx - 4)}px`,
                }}
                className="border p-2.5 mb-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    style={{ backgroundColor: rendered.palette.accentPrimary }}
                    className="h-3 w-8 rounded-sm"
                  />
                  <span
                    style={{ backgroundColor: rendered.palette.accentSecondary }}
                    className="h-3 w-4 rounded-sm"
                  />
                  <span
                    style={{ backgroundColor: rendered.palette.surfaceSubtle }}
                    className="h-3 w-6 rounded-sm"
                  />
                </div>
                {isSelected && (
                  <Check size={14} style={{ color: rendered.palette.accentPrimary }} />
                )}
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span
                  style={{ fontFamily: rendered.typography.displayFont }}
                  className="text-xs font-semibold truncate"
                >
                  {String(theme.number).padStart(2, '0')}. {rendered.name}
                </span>
                <span
                  style={{ color: rendered.palette.textMuted }}
                  className="text-[10px] font-mono shrink-0"
                >
                  {rendered.mode}
                </span>
              </div>
              <p
                style={{ color: rendered.palette.textSecondary }}
                className="mt-1 text-[11px] leading-snug line-clamp-2"
              >
                {rendered.tagline}
              </p>
              {rendered.regionNote && (
                <div
                  style={{ color: rendered.palette.accentPrimary }}
                  className="mt-1.5 text-[10px] font-medium"
                >
                  {rendered.regionNote}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Theme 20: Custom Studio Live Editor */}
      <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
              20. Custom Studio Editor
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Customize colors, corner radius, pattern, and mode. Changes apply instantly and persist locally.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdatePrefs({
                themeId: 'custom-studio',
                customTheme: { ...THEMES[19] },
                theme: 'dark',
              })
            }
            className="text-xs text-[var(--accent-blue)] hover:underline"
          >
            Reset Custom Studio
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              ['canvas', 'Background'],
              ['surface', 'Surface'],
              ['textPrimary', 'Primary Text'],
              ['accentPrimary', 'Primary Accent'],
              ['accentSecondary', 'Secondary Accent'],
            ] as Array<[keyof ThemeDefinition['palette'], string]>
          ).map(([key, label]) => (
            <label key={key} className="space-y-1 block">
              <span className="text-[var(--text-muted)]">{label}</span>
              <div className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-2 py-1.5">
                <input
                  type="color"
                  value={customDraft.palette[key]}
                  onChange={(e) => updateCustomPalette(key, e.target.value)}
                  className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11px] text-[var(--text-primary)]">
                  {customDraft.palette[key]}
                </span>
              </div>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-[var(--border-hairline)]">
          <label className="space-y-1.5 block">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">Corner Radius</span>
              <span className="font-mono tabular-nums text-[var(--text-primary)]">
                {customDraft.style.borderRadiusPx}px
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={20}
              step={2}
              value={customDraft.style.borderRadiusPx}
              onChange={(e) => updateCustomStyle('borderRadiusPx', Number(e.target.value))}
              className="w-full accent-[var(--accent-blue)]"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[var(--text-muted)]">Background Pattern</span>
            <select
              value={customDraft.style.backgroundPattern}
              onChange={(e) =>
                updateCustomStyle(
                  'backgroundPattern',
                  e.target.value as ThemeDefinition['style']['backgroundPattern']
                )
              }
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
            >
              <option value="none">None (Solid)</option>
              <option value="radial">Radial Glow</option>
              <option value="grid">Technical Grid</option>
              <option value="aurora">Aurora Wash</option>
              <option value="sand">Desert Sandstone</option>
              <option value="scanline">Terminal Scanlines</option>
              <option value="gradient">Subtle Top Gradient</option>
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-[var(--text-muted)]">Base Mode</span>
            <select
              value={customDraft.mode}
              onChange={(e) => {
                const mode = e.target.value === 'light' ? 'light' : 'dark';
                onUpdatePrefs({
                  themeId: 'custom-studio',
                  theme: mode,
                  customTheme: { ...customDraft, mode },
                });
              }}
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
        </div>
      </div>

      {/* Global Appearance Overrides */}
      <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <label className="space-y-1 block">
          <span className="text-[var(--text-muted)]">Font Override</span>
          <select
            value={prefs.fontFamilyOverride}
            onChange={(e) =>
              onUpdatePrefs({
                fontFamilyOverride: e.target.value as WorkspacePreferences['fontFamilyOverride'],
              })
            }
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
          >
            <option value="theme">Use Theme Default</option>
            <option value="jakarta">Plus Jakarta Sans</option>
            <option value="manrope">Manrope</option>
            <option value="outfit">Outfit</option>
            <option value="mono">JetBrains Mono</option>
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-[var(--text-muted)]">Chat Bubble Style</span>
          <select
            value={prefs.bubbleStyleOverride}
            onChange={(e) =>
              onUpdatePrefs({
                bubbleStyleOverride: e.target.value as WorkspacePreferences['bubbleStyleOverride'],
              })
            }
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
          >
            <option value="theme">Use Theme Default</option>
            <option value="rounded">Rounded</option>
            <option value="sharp">Sharp</option>
            <option value="terminal">Terminal</option>
            <option value="minimal">Minimal</option>
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-[var(--text-muted)]">Animation Speed</span>
          <select
            value={prefs.animationSpeedOverride}
            onChange={(e) =>
              onUpdatePrefs({
                animationSpeedOverride: e.target.value as WorkspacePreferences['animationSpeedOverride'],
              })
            }
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-[var(--text-primary)]"
          >
            <option value="theme">Use Theme Default</option>
            <option value="snappy">Snappy</option>
            <option value="normal">Normal</option>
            <option value="calm">Calm</option>
            <option value="none">None</option>
          </select>
        </label>

        <div className="flex flex-wrap items-center gap-2 pt-4">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ amoledMode: !prefs.amoledMode })}
            className={`rounded-md px-2.5 py-1.5 font-medium border ${
              prefs.amoledMode
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-[var(--accent-on-primary)]'
                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
            }`}
          >
            AMOLED
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ reduceMotion: !prefs.reduceMotion })}
            className={`rounded-md px-2.5 py-1.5 font-medium border ${
              prefs.reduceMotion
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-[var(--accent-on-primary)]'
                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
            }`}
          >
            Reduce Motion
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ highContrast: !prefs.highContrast })}
            className={`rounded-md px-2.5 py-1.5 font-medium border ${
              prefs.highContrast
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-[var(--accent-on-primary)]'
                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
            }`}
          >
            High Contrast
          </button>
        </div>
      </div>
    </div>
  );
}
