import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  API_REGISTRY,
  GITHUB_WORKFLOW_BLUEPRINT,
  GLOBAL_SYSTEMS,
  INTEGRATION_REGISTRY,
  KOTLIN_ROOM_BLUEPRINT,
  PERMISSION_REGISTRY,
  ROADMAP_STAGES,
  TECHNICAL_LIMITATIONS,
  TEST_REGISTRY,
} from '../../shared/blueprint.ts';
import {
  DELIVERY_CHECKLIST,
  KOTLIN_THEME_ENGINE_BLUEPRINT,
  REPO_STRUCTURE_BLUEPRINT,
} from '../../shared/githubKit.ts';

type ArchSection = 'overview' | 'systems' | 'permissions' | 'android' | 'tests' | 'github';

export function ArchitectureView() {
  const [section, setSection] = useState<ArchSection>('overview');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyCode = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const statusTextClass = (s: string) => {
    if (s.includes('IMPLEMENTED') || s.startsWith('Active')) return 'text-[var(--accent-green)]';
    if (s.includes('PARTIAL') || s.includes('PENDING')) return 'text-amber-500';
    if (s.includes('DESIGNED')) return 'text-[var(--accent-blue)]';
    if (s.includes('NOT_SUPPORTED')) return 'text-red-500';
    return 'text-[var(--text-muted)]';
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            System Architecture & Blueprint
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Native Android Kotlin / Jetpack Compose target specification alongside this live web orchestrator. Official name: JARVIS AI.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            ['permissions', 'permission_registry.json'],
            ['integrations', 'integration_registry.json'],
            ['api', 'api_registry.json'],
            ['tests', 'test_registry.json'],
            ['global-systems', 'global_systems.json'],
            ['themes', 'themes_registry.json'],
          ].map(([key, label]) => (
            <a
              key={key}
              href={`/api/registry/export/${key}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]/60 whitespace-nowrap"
            >
              <Download size={12} />
              <span>{label}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Segmented section selector */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-1 w-fit max-w-full">
        {(
          [
            ['overview', 'Roadmap & Limits'],
            ['systems', '30 Global Systems'],
            ['permissions', 'Permissions & APIs'],
            ['android', 'Kotlin & GitHub CI'],
            ['github', 'Delivery Checklist'],
            ['tests', 'Test Registry (20)'],
          ] as Array<[ArchSection, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              section === id
                ? 'bg-[var(--accent-blue)] text-[var(--accent-on-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {section === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              17-Stage Development Roadmap
            </h2>
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Stage</th>
                      <th className="py-2.5 px-3 font-semibold">Milestone</th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {ROADMAP_STAGES.map((st) => (
                      <tr key={st.stage}>
                        <td className="py-2.5 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                          {String(st.stage).padStart(2, '0')}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-[var(--text-primary)]">{st.title}</div>
                          <div className="text-[var(--text-muted)] mt-0.5">{st.deliverable}</div>
                        </td>
                        <td className={`py-2.5 px-3 font-mono whitespace-nowrap ${statusTextClass(st.status)}`}>
                          {st.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Honest Technical Boundaries
            </h2>
            <div className="space-y-3">
              {TECHNICAL_LIMITATIONS.map((lim) => (
                <div
                  key={lim.title}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-1.5"
                >
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">{lim.title}</h3>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{lim.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'systems' && (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">Global System</th>
                  <th className="py-2.5 px-3 font-semibold">Notes</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {GLOBAL_SYSTEMS.map((sys) => (
                  <tr key={sys.id}>
                    <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">{sys.id}</td>
                    <td className="py-2.5 px-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {sys.name}
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-secondary)]">{sys.note}</td>
                    <td className={`py-2.5 px-3 font-mono whitespace-nowrap ${statusTextClass(sys.status)}`}>
                      {sys.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'permissions' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Permission Model & Android Policy
            </h2>
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">ID</th>
                      <th className="py-2.5 px-3 font-semibold">Android Permission</th>
                      <th className="py-2.5 px-3 font-semibold">Trigger</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {PERMISSION_REGISTRY.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                          {p.id}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[var(--text-primary)]">
                          {p.androidPermission}
                        </td>
                        <td className="py-2.5 px-3 text-[var(--text-secondary)]">{p.trigger}</td>
                        <td className={`py-2.5 px-3 font-medium whitespace-nowrap ${statusTextClass(p.status)}`}>
                          {p.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                API Contracts
              </h2>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] divide-y divide-[var(--border-hairline)]">
                {API_REGISTRY.map((ep) => (
                  <div key={ep.path} className="p-3.5 space-y-1 text-xs">
                    <div className="font-mono text-[var(--text-primary)] font-medium">
                      <span className="text-[var(--accent-blue)] mr-2">{ep.method}</span>
                      {ep.path}
                    </div>
                    <p className="text-[var(--text-secondary)]">{ep.purpose}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Integrations & Free/Paid Transparency
              </h2>
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] divide-y divide-[var(--border-hairline)]">
                {INTEGRATION_REGISTRY.map((intg) => (
                  <div key={intg.id} className="p-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{intg.name}</span>
                      <span className={`font-mono ${statusTextClass(intg.status)}`}>{intg.status}</span>
                    </div>
                    <div className="text-[var(--text-muted)]">Pricing: {intg.costTier}</div>
                    <p className="text-[var(--text-secondary)]">{intg.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {section === 'android' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Room Database Schema (Kotlin)
              </h2>
              <button
                type="button"
                onClick={() => void copyCode('room', KOTLIN_ROOM_BLUEPRINT)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {copiedKey === 'room' ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedKey === 'room' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="rounded-xl border border-[var(--border-hairline)] bg-[#0b1120] p-4 text-[11.5px] leading-relaxed text-slate-200 overflow-x-auto max-h-[540px]">
              <code>{KOTLIN_ROOM_BLUEPRINT}</code>
            </pre>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                GitHub Actions Android CI & APK Workflow
              </h2>
              <button
                type="button"
                onClick={() => void copyCode('ci', GITHUB_WORKFLOW_BLUEPRINT)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {copiedKey === 'ci' ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedKey === 'ci' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="rounded-xl border border-[var(--border-hairline)] bg-[#0b1120] p-4 text-[11.5px] leading-relaxed text-slate-200 overflow-x-auto max-h-[420px]">
              <code>{GITHUB_WORKFLOW_BLUEPRINT}</code>
            </pre>
          </div>

          <div className="lg:col-span-2 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Centralized Kotlin ThemeEngine.kt (20 Themes)
              </h2>
              <button
                type="button"
                onClick={() => void copyCode('theme-kt', KOTLIN_THEME_ENGINE_BLUEPRINT)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {copiedKey === 'theme-kt' ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedKey === 'theme-kt' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="rounded-xl border border-[var(--border-hairline)] bg-[#0b1120] p-4 text-[11.5px] leading-relaxed text-slate-200 overflow-x-auto max-h-[420px]">
              <code>{KOTLIN_THEME_ENGINE_BLUEPRINT}</code>
            </pre>
          </div>
        </div>
      )}

      {section === 'github' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Honest Delivery Checklist
            </h2>
            <div className="jarvis-theme-card border border-[var(--border-hairline)] bg-[var(--surface)] divide-y divide-[var(--border-hairline)] text-xs">
              {DELIVERY_CHECKLIST.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-[var(--text-primary)]">{item.label}</span>
                  <span
                    className={`font-mono shrink-0 ${
                      item.status === 'DONE'
                        ? 'text-[var(--accent-green)]'
                        : 'text-amber-500'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Native Repository Structure
            </h2>
            <pre className="rounded-xl border border-[var(--border-hairline)] bg-[#0b1120] p-4 text-[11.5px] leading-relaxed text-slate-200 overflow-x-auto">
              <code>{REPO_STRUCTURE_BLUEPRINT}</code>
            </pre>
            <p className="text-xs text-[var(--text-secondary)]">
              README.md, CONTRIBUTING.md, SECURITY.md, and .github/workflows/jarvis-android-ci.yml are prepared in the workspace root. No external GitHub push URL or APK link is fabricated.
            </p>
          </div>
        </div>
      )}

      {section === 'tests' && (
        <div className="space-y-3">
          <p className="text-xs text-[var(--text-muted)]">
            No test is marked passed unless actually executed. Android APK tests stay marked PENDING_ANDROID until run in a native Gradle environment.
          </p>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">ID</th>
                    <th className="py-2.5 px-3 font-semibold">Test Scenario</th>
                    <th className="py-2.5 px-3 font-semibold">Target</th>
                    <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {TEST_REGISTRY.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                        {t.id}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[var(--text-primary)]">{t.area}</td>
                      <td className="py-2.5 px-3 text-[var(--text-secondary)]">{t.target}</td>
                      <td className={`py-2.5 px-3 font-mono whitespace-nowrap ${statusTextClass(t.status)}`}>
                        {t.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
