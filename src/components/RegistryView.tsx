import { Fragment, useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, Search } from 'lucide-react';
import {
  DEPARTMENTS,
  getTotalStatusBreakdown,
  REGISTRY_TOTAL_SLOTS,
} from '../../shared/departments.ts';
import { FeatureEntry } from '../../shared/types.ts';

interface RegistryViewProps {
  onSendToChat: (prompt: string) => void;
}

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'IMPLEMENTED', label: 'Implemented' },
  { value: 'PARTIALLY_SUPPORTED', label: 'Partial' },
  { value: 'DESIGNED', label: 'Designed' },
  { value: 'PLANNED', label: 'Planned' },
  { value: 'NOT_SUPPORTED', label: 'Not Supported' },
];

export function RegistryView({ onSendToChat }: RegistryViewProps) {
  const [selectedDeptId, setSelectedDeptId] = useState<number>(1);
  const [deptSearch, setDeptSearch] = useState('');
  const [featureQuery, setFeatureQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<FeatureEntry[]>([]);
  const [totalMatches, setTotalMatches] = useState(500);
  const [totalPages, setTotalPages] = useState(20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const summary = getTotalStatusBreakdown();
  const selectedDept = DEPARTMENTS.find((d) => d.id === selectedDeptId) ?? DEPARTMENTS[0];

  const filteredDepts = DEPARTMENTS.filter((d) => {
    if (!deptSearch.trim()) return true;
    const q = deptSearch.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q) ||
      d.tier.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          dept: String(selectedDeptId),
          page: String(page),
          limit: '25',
        });
        if (statusFilter) params.set('status', statusFilter);
        if (featureQuery.trim()) params.set('q', featureQuery.trim());

        const res = await fetch(`/api/registry/features?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Registry query failed (${res.status}).`);
        }
        const data = await res.json();
        setItems(data.items ?? []);
        setTotalMatches(Number(data.total ?? 0));
        setTotalPages(Math.max(1, Number(data.totalPages ?? 1)));
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load feature registry.');
        }
      } finally {
        setLoading(false);
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [selectedDeptId, page, statusFilter, featureQuery]);

  const statusColorClass = (status: string) => {
    if (status === 'IMPLEMENTED') return 'text-[var(--accent-green)]';
    if (status === 'PARTIALLY_SUPPORTED') return 'text-amber-500';
    if (status === 'DESIGNED') return 'text-[var(--accent-blue)]';
    if (status === 'NOT_SUPPORTED') return 'text-red-500';
    return 'text-[var(--text-muted)]';
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 space-y-6">
      {/* Header & honest summary strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Feature Registry
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            100 mandatory departments × 500 distinct capability slots ={' '}
            <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
              {REGISTRY_TOTAL_SLOTS.toLocaleString()}
            </span>{' '}
            machine-readable entries. AI photo and video generation are excluded.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/registry/export/departments"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]/60 transition-colors whitespace-nowrap"
          >
            <Download size={13} />
            <span>departments.json</span>
          </a>
          <a
            href="/api/registry/export/status"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blue)]/60 transition-colors whitespace-nowrap"
          >
            <Download size={13} />
            <span>status.json</span>
          </a>
          <a
            href={`/api/registry/export/dept-${String(selectedDept.id).padStart(3, '0')}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-blue)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-blue-hover)] transition-colors whitespace-nowrap"
          >
            <Download size={13} />
            <span>Export Dept {selectedDept.id} (500)</span>
          </a>
        </div>
      </div>

      {/* Honest status totals across all 50,000 slots */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 border-b border-[var(--border-hairline)] pb-5 text-sm">
        <div>
          <div className="text-xs text-[var(--text-muted)]">Implemented (Web Hub)</div>
          <div className="font-mono tabular-nums text-lg font-semibold text-[var(--accent-green)]">
            {summary.implemented.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Partially Supported</div>
          <div className="font-mono tabular-nums text-lg font-semibold text-amber-500">
            {summary.partiallySupported.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Designed (Android Spec)</div>
          <div className="font-mono tabular-nums text-lg font-semibold text-[var(--accent-blue)]">
            {summary.designed.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Planned</div>
          <div className="font-mono tabular-nums text-lg font-semibold text-[var(--text-primary)]">
            {summary.planned.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--text-muted)]">Not Supported (Policy/OS)</div>
          <div className="font-mono tabular-nums text-lg font-semibold text-red-500">
            {summary.notSupported.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Two-column layout: 100 department list + 500 slot table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
          <div className="p-3 border-b border-[var(--border-hairline)]">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
                placeholder="Filter 100 departments..."
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-blue)]"
              />
            </div>
          </div>

          <div className="max-h-[540px] overflow-y-auto divide-y divide-[var(--border-hairline)]">
            {filteredDepts.map((dept) => {
              const active = dept.id === selectedDeptId;
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => {
                    setSelectedDeptId(dept.id);
                    setPage(1);
                    setExpandedId(null);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-[var(--surface-subtle)] text-[var(--text-primary)]'
                      : 'hover:bg-[var(--surface-subtle)]/50 text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate text-[var(--text-primary)]">
                      <span className="font-mono text-[var(--text-muted)] mr-1.5">
                        {String(dept.id).padStart(3, '0')}
                      </span>
                      {dept.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                      {dept.tier} · {dept.offlineCapable ? 'Offline capable' : 'Online'}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)] shrink-0">
                    500
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="lg:col-span-8 space-y-4 min-w-0">
          {/* Selected department overview */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {selectedDept.id}. {selectedDept.name}
              </h2>
              <span className="font-mono text-xs text-[var(--text-muted)]">
                {selectedDept.code} · Min API {selectedDept.minAndroidApi}
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">{selectedDept.summary}</p>
            <div className="text-xs text-[var(--text-muted)]">
              Sub-domains: {selectedDept.domains.join(' · ')}
            </div>
          </div>

          {/* Search & status filter bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={featureQuery}
                onChange={(e) => {
                  setFeatureQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={`Search 500 slots in ${selectedDept.name}...`}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-blue)]"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-1">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(opt.value);
                    setPage(1);
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === opt.value
                      ? 'bg-[var(--accent-blue)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Paginated slots table */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] overflow-hidden">
            {error ? (
              <div className="p-6 text-sm text-red-500">{error}</div>
            ) : loading ? (
              <div className="p-6 text-xs text-[var(--text-muted)]">Loading registry slots...</div>
            ) : items.length === 0 ? (
              <div className="p-6 text-sm text-[var(--text-muted)]">
                No capability slots match your current filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">ID</th>
                      <th className="py-2.5 px-3 font-semibold">Capability Name</th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Offline</th>
                      <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Status</th>
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {items.map((item) => {
                      const isOpen = expandedId === item.id;
                      return (
                        <Fragment key={item.id}>
                          <tr
                            className="hover:bg-[var(--surface-subtle)]/40 transition-colors"
                          >
                            <td className="py-2.5 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                              {item.id}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--text-primary)] font-medium">
                              {item.name}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--text-secondary)] whitespace-nowrap">
                              {item.offlineAvailability}
                            </td>
                            <td
                              className={`py-2.5 px-3 font-mono whitespace-nowrap ${statusColorClass(
                                item.implementationStatus
                              )}`}
                            >
                              {item.implementationStatus}
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setExpandedId(isOpen ? null : item.id)}
                                className="inline-flex items-center gap-1 text-[var(--accent-blue)] hover:underline"
                              >
                                <span>{isOpen ? 'Hide' : 'Inspect'}</span>
                                {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              </button>
                            </td>
                          </tr>
                          {isOpen && (
                            <tr key={`${item.id}-detail`} className="bg-[var(--canvas)]">
                              <td colSpan={5} className="p-4 space-y-2.5 text-xs">
                                <p className="text-[var(--text-secondary)]">{item.description}</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[var(--text-muted)]">
                                  <div>
                                    <span className="font-semibold text-[var(--text-primary)]">Commands:</span>{' '}
                                    {item.userCommands.join(' · ')}
                                  </div>
                                  <div>
                                    <span className="font-semibold text-[var(--text-primary)]">API Tier:</span>{' '}
                                    {item.apiRequirements}
                                  </div>
                                  <div>
                                    <span className="font-semibold text-[var(--text-primary)]">Dependencies:</span>{' '}
                                    {item.dependencies.join(', ')}
                                  </div>
                                  <div>
                                    <span className="font-semibold text-[var(--text-primary)]">Permissions:</span>{' '}
                                    {item.requiredPermissions.length > 0
                                      ? item.requiredPermissions.join(', ')
                                      : 'None required'}
                                  </div>
                                  <div>
                                    <span className="font-semibold text-[var(--text-primary)]">Security Class:</span>{' '}
                                    {item.securityClassification}
                                  </div>
                                  <div>
                                    <span className="font-semibold text-[var(--text-primary)]">Test Status:</span>{' '}
                                    {item.testStatus}
                                  </div>
                                </div>
                                <div className="text-[var(--text-muted)]">
                                  <span className="font-semibold text-[var(--text-primary)]">Error Handling:</span>{' '}
                                  {item.errorHandling}
                                </div>
                                <div className="text-[var(--text-muted)]">
                                  <span className="font-semibold text-[var(--text-primary)]">Acceptance:</span>{' '}
                                  {item.acceptanceCriteria}
                                </div>
                                {item.implementationStatus !== 'NOT_SUPPORTED' && (
                                  <div className="pt-1">
                                    <button
                                      type="button"
                                      onClick={() => onSendToChat(item.userCommands[0])}
                                      className="rounded-lg bg-[var(--accent-blue)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-blue-hover)]"
                                    >
                                      Run in Chat
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination bar */}
            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
              <span className="tabular-nums">
                {totalMatches.toLocaleString()} match(es) · Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] px-2.5 py-1 text-[var(--text-primary)] disabled:opacity-40"
                >
                  <ChevronLeft size={13} />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] px-2.5 py-1 text-[var(--text-primary)] disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
