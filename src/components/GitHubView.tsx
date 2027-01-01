import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, FileText, Github, GitBranch, RefreshCw, Search, ShieldCheck, Workflow } from 'lucide-react';

interface GitHubRepository {
  id: number;
  fullName: string;
  defaultBranch: string;
  permissions?: Record<string, string>;
}

interface GitHubStatus {
  configured: boolean;
  connected: boolean;
  user?: { login: string; avatarUrl: string };
  csrfToken?: string;
  repositories?: GitHubRepository[];
}

interface GitHubFile {
  name: string;
  path: string;
  type: string;
  sha: string;
  size: number;
}

interface GitHubBranch {
  name: string;
  protected: boolean;
  sha: string;
}

interface GitHubCommit {
  sha: string;
  url: string;
  message: string;
  author: string;
  createdAt: string | null;
}

interface GitHubPullRequest {
  number: number;
  title: string;
  state: string;
  url: string;
  head: string;
  base: string;
  createdAt: string;
  author: string;
}

interface GitHubWorkflow {
  id: number;
  name: string;
  path: string;
  state: string;
  url: string;
}

interface GitHubWorkflowRun {
  id: number;
  name: string;
  workflowId: number;
  runNumber: number;
  event: string;
  status: string;
  conclusion: string | null;
  branch: string;
  commit: string;
  url: string;
  createdAt: string;
  updatedAt: string;
}

interface GitHubWorkflowJob {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string | null;
  completedAt: string | null;
  url: string;
}

interface GitHubWorkflowArtifact {
  id: number;
  name: string;
  sizeInBytes: number;
  expired: boolean;
  createdAt: string;
  expiresAt: string;
}

interface GitHubViewProps {
  onSendToChat: (prompt: string) => void;
  initialProject?: {
    id: string;
    repositoryId: number;
    branch: string;
  } | null;
}

const cardClass =
  'rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-5';
const inputClass =
  'min-h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]';
const buttonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--accent-blue)] px-3 py-2 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-blue-hover)] disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-50';

async function requestJson<T>(
  path: string,
  options: { method?: string; csrf?: string; body?: unknown } = {}
): Promise<T> {
  const response = await fetch(`/api/github${path}`, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.csrf ? { 'X-CSRF-Token': options.csrf } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || `GitHub request failed (${response.status}).`);
  return data;
}

export function GitHubView({ onSendToChat, initialProject }: GitHubViewProps) {
  const [status, setStatus] = useState<GitHubStatus | null>(null);
  const [availableRepos, setAvailableRepos] = useState<GitHubRepository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [files, setFiles] = useState<GitHubFile[]>([]);
  const [branches, setBranches] = useState<GitHubBranch[]>([]);
  const [commits, setCommits] = useState<GitHubCommit[]>([]);
  const [pullRequests, setPullRequests] = useState<GitHubPullRequest[]>([]);
  const [filePath, setFilePath] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [fileSha, setFileSha] = useState('');
  const [fileMode, setFileMode] = useState<'create' | 'edit'>('create');
  const [branchName, setBranchName] = useState('');
  const [workingBranch, setWorkingBranch] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ path: string; name: string }>>([]);
  const [prTitle, setPrTitle] = useState('');
  const [prBody, setPrBody] = useState('');
  const [workflows, setWorkflows] = useState<GitHubWorkflow[]>([]);
  const [workflowFilter, setWorkflowFilter] = useState('');
  const [workflowRuns, setWorkflowRuns] = useState<GitHubWorkflowRun[]>([]);
  const [selectedRun, setSelectedRun] = useState<GitHubWorkflowRun | null>(null);
  const [workflowJobs, setWorkflowJobs] = useState<GitHubWorkflowJob[]>([]);
  const [workflowArtifacts, setWorkflowArtifacts] = useState<GitHubWorkflowArtifact[]>([]);
  const [jobLogs, setJobLogs] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const selectedRepositories = status?.repositories ?? [];
  const selectedRepository = useMemo(
    () => selectedRepositories.find((repo) => String(repo.id) === selectedRepoId) ?? null,
    [selectedRepositories, selectedRepoId]
  );
  const csrfToken = status?.csrfToken;

  const loadStatus = useCallback(async () => {
    setError('');
    try {
      const current = await requestJson<GitHubStatus>('/status');
      setStatus(current);
      setSelectedRepoId((previous) => {
        const repos = current.repositories ?? [];
        return repos.some((repo) => String(repo.id) === previous)
          ? previous
          : String(repos[0]?.id ?? '');
      });
      if (current.connected) {
        const available = await requestJson<{ repositories: GitHubRepository[] }>(
          '/available-repositories'
        );
        setAvailableRepos(available.repositories);
      } else {
        setAvailableRepos([]);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load GitHub status.');
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const result = new URLSearchParams(window.location.search).get('github');
    if (result) {
      setNotice(result === 'connected' ? 'GitHub authorization completed.' : 'GitHub connection did not complete.');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [loadStatus]);

  useEffect(() => {
    if (!initialProject) return;
    setSelectedRepoId(String(initialProject.repositoryId));
    setWorkingBranch(initialProject.branch);
    setBranchName(initialProject.branch);
  }, [initialProject?.id]);

  const run = async (label: string, operation: () => Promise<void>) => {
    setBusy(label);
    setError('');
    setNotice('');
    try {
      await operation();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'GitHub operation failed.');
    } finally {
      setBusy('');
    }
  };

  const refreshRepositoryActivity = () => {
    if (!selectedRepository) return;
    void run('repository-activity', async () => {
      const repositoryId = String(selectedRepository.id);
      const branch = workingBranch || selectedRepository.defaultBranch;
      const [branchData, commitData, pullRequestData] = await Promise.all([
        requestJson<{ branches: GitHubBranch[] }>(`/branches?repositoryId=${repositoryId}`),
        requestJson<{ commits: GitHubCommit[] }>(
          `/commits?repositoryId=${repositoryId}&branch=${encodeURIComponent(branch)}`
        ),
        requestJson<{ pullRequests: GitHubPullRequest[] }>(
          `/pull-requests?repositoryId=${repositoryId}&state=all`
        ),
      ]);
      setBranches(branchData.branches);
      setCommits(commitData.commits);
      setPullRequests(pullRequestData.pullRequests);
    });
  };

  const selectBranch = (branch: string) => {
    setWorkingBranch(branch);
    if (!selectedRepository) return;
    void run('branch-commits', async () => {
      const result = await requestJson<{ commits: GitHubCommit[] }>(
        `/commits?repositoryId=${selectedRepository.id}&branch=${encodeURIComponent(branch)}`
      );
      setCommits(result.commits);
    });
  };

  const refreshActions = () => {
    if (!selectedRepository) return;
    void run('actions', async () => {
      const base = { repositoryId: String(selectedRepository.id) };
      const workflowParams = new URLSearchParams(base);
      const runsParams = new URLSearchParams({
        ...base,
        ...(workflowFilter ? { workflowId: workflowFilter } : {}),
      });
      const [workflowData, runsData] = await Promise.all([
        requestJson<{ workflows: GitHubWorkflow[] }>(
          `/actions/workflows?${workflowParams}`
        ),
        requestJson<{ runs: GitHubWorkflowRun[] }>(`/actions/runs?${runsParams}`),
      ]);
      setWorkflows(workflowData.workflows);
      setWorkflowRuns(runsData.runs);
      setSelectedRun(null);
      setWorkflowJobs([]);
      setWorkflowArtifacts([]);
      setJobLogs('');
    });
  };

  const inspectWorkflowRun = (workflowRun: GitHubWorkflowRun) => {
    if (!selectedRepository) return;
    void run('workflow-run', async () => {
      const params = new URLSearchParams({
        repositoryId: String(selectedRepository.id),
        runId: String(workflowRun.id),
      });
      const [jobs, artifacts] = await Promise.all([
        requestJson<{ jobs: GitHubWorkflowJob[] }>(`/actions/jobs?${params}`),
        requestJson<{ artifacts: GitHubWorkflowArtifact[] }>(`/actions/artifacts?${params}`),
      ]);
      setSelectedRun(workflowRun);
      setWorkflowJobs(jobs.jobs);
      setWorkflowArtifacts(artifacts.artifacts);
      setJobLogs('');
    });
  };

  const inspectJobLogs = (job: GitHubWorkflowJob) => {
    if (!selectedRepository) return;
    void run('workflow-logs', async () => {
      const params = new URLSearchParams({ repositoryId: String(selectedRepository.id) });
      const response = await fetch(
        `/api/github/actions/jobs/${job.id}/logs?${params}`,
        { credentials: 'same-origin' }
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `GitHub log request failed (${response.status}).`);
      }
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('zip')) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `workflow-job-${job.id}-logs.zip`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        setJobLogs(`GitHub returned a zipped log archive for ${job.name}; it was downloaded.`);
        return;
      }
      setJobLogs(await response.text());
    });
  };

  const saveSelection = () => {
    if (!csrfToken) return;
    void run('selection', async () => {
      const selection = await requestJson<{ repositories: GitHubRepository[] }>(
        '/repositories/selection',
        {
          method: 'PUT',
          csrf: csrfToken,
          body: { repositoryIds: selectedRepositories.map((repo) => repo.id) },
        }
      );
      setStatus((current) => current && { ...current, repositories: selection.repositories });
      setNotice('Repository selection saved.');
    });
  };

  const updateSelection = (id: number, checked: boolean) => {
    if (!status) return;
    const currentIds = new Set((status.repositories ?? []).map((repo) => repo.id));
    if (checked) currentIds.add(id);
    else currentIds.delete(id);
    const selected = availableRepos.filter((repo) => currentIds.has(repo.id));
    setStatus({ ...status, repositories: selected });
    if (!selected.some((repo) => String(repo.id) === selectedRepoId)) {
      setSelectedRepoId(String(selected[0]?.id ?? ''));
    }
  };

  const listFiles = () => {
    if (!selectedRepository) return;
    void run('files', async () => {
      const params = new URLSearchParams({
        repositoryId: String(selectedRepository.id),
        ref: workingBranch || selectedRepository.defaultBranch,
        ...(filePath.trim() ? { path: filePath.trim() } : {}),
      });
      const result = await requestJson<{ files: GitHubFile[] }>(`/files?${params}`);
      setFiles(result.files);
    });
  };

  const readFile = (file: GitHubFile) => {
    if (!selectedRepository) return;
    void run('file', async () => {
      const params = new URLSearchParams({
        repositoryId: String(selectedRepository.id),
        path: file.path,
        ref: workingBranch || selectedRepository.defaultBranch,
      });
      const result = await requestJson<{ path: string; sha: string; content: string }>(
        `/file?${params}`
      );
      setFilePath(result.path);
      setFileContent(result.content);
      setFileSha(result.sha);
      setFileMode('edit');
    });
  };

  const searchCode = () => {
    if (!selectedRepository) return;
    void run('search', async () => {
      const params = new URLSearchParams({
        repositoryId: String(selectedRepository.id),
        q: searchQuery.trim(),
      });
      const result = await requestJson<{
        results: Array<{ path: string; name: string }>;
      }>(`/search?${params}`);
      setSearchResults(result.results);
    });
  };

  const createBranch = () => {
    if (!csrfToken || !selectedRepository || !branchName.trim()) return;
    const name = branchName.trim();
    if (!window.confirm(`Approve creating branch "${name}" in ${selectedRepository.fullName}?`)) return;
    void run('branch', async () => {
      await requestJson('/branches', {
        method: 'POST',
        csrf: csrfToken,
        body: { repositoryId: selectedRepository.id, name, approved: true },
      });
      setWorkingBranch(name);
      setNotice(`Branch ${name} created.`);
    });
  };

  const saveFile = () => {
    if (!csrfToken || !selectedRepository || !workingBranch.trim()) return;
    const action = fileMode === 'create' ? 'Create' : 'Edit';
    const path = filePath.trim();
    if (!window.confirm(`Approve ${action.toLowerCase()} and commit "${path}" on ${workingBranch}?`)) return;
    void run('write-file', async () => {
      await requestJson('/files', {
        method: 'PUT',
        csrf: csrfToken,
        body: {
          repositoryId: selectedRepository.id,
          branch: workingBranch.trim(),
          path,
          content: fileContent,
          message: commitMessage.trim(),
          mode: fileMode,
          ...(fileMode === 'edit' ? { sha: fileSha } : {}),
          approved: true,
        },
      });
      setNotice(`File ${action.toLowerCase()} committed to ${workingBranch}.`);
      setFileSha('');
    });
  };

  const createPullRequest = () => {
    if (!csrfToken || !selectedRepository || !workingBranch.trim()) return;
    if (!window.confirm(`Approve opening a pull request from ${workingBranch} to ${selectedRepository.defaultBranch}?`)) return;
    void run('pull-request', async () => {
      const result = await requestJson<{ url: string; number: number }>('/pull-requests', {
        method: 'POST',
        csrf: csrfToken,
        body: {
          repositoryId: selectedRepository.id,
          head: workingBranch.trim(),
          title: prTitle.trim(),
          body: prBody,
          approved: true,
        },
      });
      setNotice(`Pull request #${result.number} created.`);
      window.open(result.url, '_blank', 'noopener,noreferrer');
    });
  };

  const logout = () => {
    if (!csrfToken || !window.confirm('Disconnect GitHub and revoke this app authorization?')) return;
    void run('logout', async () => {
      await requestJson('/session', { method: 'DELETE', csrf: csrfToken });
      setStatus({ configured: status?.configured ?? false, connected: false });
      setAvailableRepos([]);
      setFiles([]);
      setNotice('GitHub disconnected. If GitHub could not revoke the authorization, remove the app from GitHub Settings.');
    });
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Github size={22} />
            <h1 className="font-display text-xl font-bold">GitHub</h1>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-[var(--text-secondary)]">
            Connect an installed JARVIS GitHub App, choose repositories, inspect source, and approve branch-based changes.
          </p>
        </div>
        <button type="button" className={secondaryButtonClass} onClick={() => void loadStatus()} disabled={Boolean(busy)}>
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      {error && <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}

      {!status?.connected ? (
        <section className={`${cardClass} flex flex-wrap items-center justify-between gap-4`}>
          <div>
            <h2 className="font-semibold">Connect your GitHub account</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Access is limited to repositories where the configured GitHub App is installed.
            </p>
            {!status?.configured && (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                Server setup is incomplete. Configure GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, APP_URL, and a 32+ character SESSION_ENCRYPTION_KEY.
              </p>
            )}
          </div>
          <button
            type="button"
            className={buttonClass}
            disabled={!status?.configured || Boolean(busy)}
            onClick={() => window.location.assign('/api/github/connect')}
          >
            <Github size={16} /> Connect GitHub
          </button>
        </section>
      ) : (
        <>
          <section className={`${cardClass} flex flex-wrap items-center justify-between gap-4`}>
            <div className="flex items-center gap-3">
              {status.user?.avatarUrl && <img className="h-10 w-10 rounded-full" src={status.user.avatarUrl} alt="" />}
              <div>
                <h2 className="font-semibold">Connected as @{status.user?.login}</h2>
                <p className="mt-1 flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                  <ShieldCheck size={13} /> OAuth token stays server-side; session uses HttpOnly, Secure cookies.
                </p>
              </div>
            </div>
            <button type="button" className={secondaryButtonClass} onClick={logout} disabled={Boolean(busy)}>
              Disconnect
            </button>
          </section>

          <section className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Choose authorized repositories</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Install the JARVIS GitHub App on selected repositories and grant Contents and Pull requests access as needed.
                </p>
              </div>
              <button type="button" className={buttonClass} onClick={saveSelection} disabled={!csrfToken || Boolean(busy)}>
                Save selection
              </button>
            </div>
            {availableRepos.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                No installed repositories were returned. Install the GitHub App on one or more repositories, then refresh.
              </p>
            ) : (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {availableRepos.map((repo) => {
                  const checked = selectedRepositories.some((item) => item.id === repo.id);
                  return (
                    <label key={repo.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-hairline)] p-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => updateSelection(repo.id, event.target.checked)}
                        className="mt-1 accent-[var(--accent-blue)]"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{repo.fullName}</span>
                        <span className="block text-xs text-[var(--text-muted)]">
                          {repo.defaultBranch} · contents {repo.permissions?.contents ?? 'not granted'} · pull requests {repo.permissions?.pull_requests ?? 'not granted'} · actions {repo.permissions?.actions ?? 'not granted'}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          {selectedRepositories.length > 0 && (
            <>
              <section className={cardClass}>
                <label className="mb-2 block text-sm font-semibold" htmlFor="github-repository">Selected repository</label>
                <select
                  id="github-repository"
                  className={inputClass}
                  value={selectedRepoId}
                  onChange={(event) => {
                    setSelectedRepoId(event.target.value);
                    setFiles([]);
                    setBranches([]);
                    setCommits([]);
                    setPullRequests([]);
                    setFilePath('');
                    setFileContent('');
                    setFileSha('');
                    setWorkingBranch('');
                    setBranchName('');
                  }}
                >
                  {selectedRepositories.map((repo) => (
                    <option key={repo.id} value={repo.id}>{repo.fullName}</option>
                  ))}
                </select>
              </section>

              {selectedRepository && (
                <div className="grid gap-5 lg:grid-cols-2">
                  <section className={`${cardClass} space-y-3`}>
                    <h2 className="font-semibold">Browse and read files</h2>
                    <div className="flex gap-2">
                      <input className={inputClass} value={filePath} onChange={(event) => setFilePath(event.target.value)} placeholder="Folder path (blank for repository root)" />
                      <button type="button" className={secondaryButtonClass} onClick={listFiles} disabled={Boolean(busy)}>
                        List
                      </button>
                    </div>
                    <div className="max-h-64 space-y-1 overflow-auto">
                      {files.map((file) => (
                        <button
                          key={file.path}
                          type="button"
                          className="flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-sm hover:bg-[var(--surface-subtle)]"
                          onClick={() => file.type === 'file' && readFile(file)}
                          disabled={file.type !== 'file' || Boolean(busy)}
                        >
                          <span className="truncate">{file.type === 'dir' ? `📁 ${file.name}/` : file.name}</span>
                          {file.type === 'file' && <span className="text-xs text-[var(--text-muted)]">{file.size} B</span>}
                        </button>
                      ))}
                    </div>
                    <div className="border-t border-[var(--border-hairline)] pt-3">
                      <label className="mb-2 block text-sm font-medium" htmlFor="github-search">Search source</label>
                      <div className="flex gap-2">
                        <input id="github-search" className={inputClass} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && searchCode()} placeholder="Search code in this repository" />
                        <button type="button" className={secondaryButtonClass} onClick={searchCode} disabled={Boolean(busy)} aria-label="Search code"><Search size={16} /></button>
                      </div>
                      <div className="mt-2 space-y-1">
                        {searchResults.map((item) => (
                          <button key={item.path} type="button" className="block w-full truncate text-left text-xs text-[var(--accent-blue)] hover:underline" onClick={() => { setFilePath(item.path); void readFile({ ...item, type: 'file', sha: '', size: 0 }); }}>
                            {item.path}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  <section className={`${cardClass} space-y-3`}>
                    <h2 className="font-semibold">Create a branch and commit changes</h2>
                    <div className="flex gap-2">
                      <input className={inputClass} value={branchName} onChange={(event) => setBranchName(event.target.value)} placeholder="feature/your-change" />
                      <button type="button" className={secondaryButtonClass} onClick={createBranch} disabled={!csrfToken || Boolean(busy)}>
                        <GitBranch size={15} /> Create
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>Working branch</span>
                      <span className="font-mono">{workingBranch || 'none selected'}</span>
                    </div>
                    <div className="flex gap-2">
                      <select className={`${inputClass} max-w-32`} value={fileMode} onChange={(event) => { setFileMode(event.target.value as 'create' | 'edit'); if (event.target.value === 'create') setFileSha(''); }}>
                        <option value="create">Create file</option>
                        <option value="edit">Edit loaded file</option>
                      </select>
                      <input className={inputClass} value={filePath} onChange={(event) => setFilePath(event.target.value)} placeholder="src/file.ts" />
                    </div>
                    <textarea className={`${inputClass} min-h-36 font-mono`} value={fileContent} onChange={(event) => setFileContent(event.target.value)} placeholder="File contents" />
                    <div className="flex gap-2">
                      <input className={inputClass} value={commitMessage} onChange={(event) => setCommitMessage(event.target.value)} placeholder="Commit message" />
                      <button type="button" className={buttonClass} onClick={saveFile} disabled={!csrfToken || Boolean(busy) || (fileMode === 'edit' && !fileSha)}>
                        {fileMode === 'create' ? 'Create & commit' : 'Edit & commit'}
                      </button>
                    </div>
                    {fileMode === 'edit' && !fileSha && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">Load a source file above before editing, so the server can guard against overwriting concurrent changes.</p>
                    )}
                    <div className="border-t border-[var(--border-hairline)] pt-3">
                      <h3 className="mb-2 text-sm font-semibold">Open a pull request</h3>
                      <input className={inputClass} value={prTitle} onChange={(event) => setPrTitle(event.target.value)} placeholder="Pull request title" />
                      <textarea className={`${inputClass} mt-2 min-h-20`} value={prBody} onChange={(event) => setPrBody(event.target.value)} placeholder="Description (optional)" />
                      <button type="button" className={`${buttonClass} mt-2`} onClick={createPullRequest} disabled={!csrfToken || Boolean(busy)}>
                        Open pull request <ExternalLink size={14} />
                      </button>
                    </div>
                  </section>
                </div>
              )}

              {selectedRepository && (
                <section className={`${cardClass} space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-semibold">Branches, commits & pull requests</h2>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        Live repository activity from {selectedRepository.fullName}.
                      </p>
                    </div>
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      onClick={refreshRepositoryActivity}
                      disabled={Boolean(busy)}
                    >
                      <RefreshCw size={15} /> Refresh activity
                    </button>
                  </div>
                  <div className="grid gap-4 lg:grid-cols-3">
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold">Branches</h3>
                      {branches.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)]">Refresh to list branches.</p>
                      ) : branches.map((branch) => (
                        <button
                          key={branch.name}
                          type="button"
                          className={`block w-full rounded-md border px-3 py-2 text-left text-xs ${
                            branch.name === workingBranch
                              ? 'border-[var(--accent-blue)] bg-[var(--surface-subtle)]'
                              : 'border-[var(--border-hairline)]'
                          }`}
                          onClick={() => selectBranch(branch.name)}
                          title={`Commit ${branch.sha}`}
                        >
                          <span className="block truncate font-mono">{branch.name}</span>
                          <span className="text-[var(--text-muted)]">
                            {branch.protected ? 'Protected' : 'Unprotected'} · {branch.sha.slice(0, 7)}
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold">
                        Recent commits · {workingBranch || selectedRepository.defaultBranch}
                      </h3>
                      {commits.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)]">Refresh to list recent commits.</p>
                      ) : commits.map((commit) => (
                        <a
                          key={commit.sha}
                          className="block rounded-md border border-[var(--border-hairline)] px-3 py-2 hover:bg-[var(--surface-subtle)]"
                          href={commit.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span className="block text-xs font-medium">{commit.message.split('\n')[0]}</span>
                          <span className="mt-1 block text-[11px] text-[var(--text-muted)]">
                            {commit.author} · {commit.sha.slice(0, 7)}
                            {commit.createdAt ? ` · ${new Date(commit.createdAt).toLocaleString()}` : ''}
                          </span>
                        </a>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold">Pull requests</h3>
                      {pullRequests.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)]">Refresh to list pull requests.</p>
                      ) : pullRequests.map((pullRequest) => (
                        <a
                          key={pullRequest.number}
                          className="block rounded-md border border-[var(--border-hairline)] px-3 py-2 hover:bg-[var(--surface-subtle)]"
                          href={pullRequest.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span className="block text-xs font-medium">
                            #{pullRequest.number} · {pullRequest.title}
                          </span>
                          <span className="mt-1 block text-[11px] text-[var(--text-muted)]">
                            {pullRequest.state} · {pullRequest.head} → {pullRequest.base} · {pullRequest.author}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {selectedRepository && (
                <section className={`${cardClass} space-y-4`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Workflow size={19} />
                        <h2 className="font-semibold">GitHub Actions</h2>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        Live workflow runs, job logs, and build artifacts for {selectedRepository.fullName}.
                      </p>
                      {selectedRepository.permissions?.actions !== 'read' &&
                        selectedRepository.permissions?.actions !== 'write' && (
                          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                            Grant the GitHub App Actions: read permission, update its installation, then refresh repository selection.
                          </p>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        className={`${inputClass} min-w-48`}
                        value={workflowFilter}
                        onChange={(event) => setWorkflowFilter(event.target.value)}
                        aria-label="Filter workflow runs"
                      >
                        <option value="">All workflows</option>
                        {workflows.map((workflow) => (
                          <option key={workflow.id} value={workflow.id}>{workflow.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={secondaryButtonClass}
                        onClick={refreshActions}
                        disabled={Boolean(busy)}
                      >
                        <RefreshCw size={15} /> Refresh runs
                      </button>
                    </div>
                  </div>

                  {workflows.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {workflows.map((workflow) => (
                        <a
                          key={workflow.id}
                          className="rounded-full border border-[var(--border-hairline)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          href={workflow.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {workflow.name} · {workflow.state}
                        </a>
                      ))}
                    </div>
                  )}

                  {workflowRuns.length === 0 ? (
                    <p className="rounded-lg bg-[var(--surface-subtle)] p-3 text-sm text-[var(--text-secondary)]">
                      No workflow runs loaded. Refresh runs to fetch the current GitHub Actions status.
                    </p>
                  ) : (
                    <div className="grid gap-2 lg:grid-cols-2">
                      {workflowRuns.map((workflowRun) => {
                        const state = workflowRun.status === 'completed'
                          ? workflowRun.conclusion ?? 'completed'
                          : workflowRun.status;
                        return (
                          <article
                            key={workflowRun.id}
                            className="rounded-lg border border-[var(--border-hairline)] p-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <h3 className="text-sm font-semibold">
                                  {workflowRun.name} · #{workflowRun.runNumber}
                                </h3>
                                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                  {workflowRun.branch} · {workflowRun.event} · {new Date(workflowRun.createdAt).toLocaleString()}
                                </p>
                              </div>
                              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                state === 'success'
                                  ? 'bg-emerald-500/10 text-emerald-600'
                                  : state === 'failure' || state === 'cancelled'
                                    ? 'bg-red-500/10 text-red-600'
                                    : 'bg-amber-500/10 text-amber-700'
                              }`}>
                                {state.replaceAll('_', ' ')}
                              </span>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                className={secondaryButtonClass}
                                onClick={() => inspectWorkflowRun(workflowRun)}
                                disabled={Boolean(busy)}
                              >
                                <FileText size={14} /> Jobs & artifacts
                              </button>
                              <a
                                className={`${secondaryButtonClass} min-h-10`}
                                href={workflowRun.url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Open run <ExternalLink size={14} />
                              </a>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {selectedRun && (
                    <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
                      <h3 className="font-semibold">
                        Run #{selectedRun.runNumber}: jobs and artifacts
                      </h3>
                      <div className="grid gap-3 lg:grid-cols-2">
                        <div className="space-y-2">
                          <h4 className="text-sm font-medium">Jobs</h4>
                          {workflowJobs.length === 0 ? (
                            <p className="text-xs text-[var(--text-secondary)]">GitHub returned no jobs for this run.</p>
                          ) : workflowJobs.map((job) => (
                            <article key={job.id} className="rounded-lg border border-[var(--border-hairline)] p-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium">{job.name}</span>
                                <span className="text-xs text-[var(--text-secondary)]">
                                  {job.conclusion ?? job.status}
                                </span>
                              </div>
                              <button
                                type="button"
                                className={`${secondaryButtonClass} mt-2`}
                                onClick={() => inspectJobLogs(job)}
                                disabled={Boolean(busy)}
                              >
                                <FileText size={14} /> View logs
                              </button>
                            </article>
                          ))}
                        </div>
                        <div className="space-y-2">
                          <h4 className="text-sm font-medium">Artifacts</h4>
                          {workflowArtifacts.length === 0 ? (
                            <p className="text-xs text-[var(--text-secondary)]">No artifacts are available for this run.</p>
                          ) : workflowArtifacts.map((artifact) => (
                            <article key={artifact.id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-hairline)] p-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{artifact.name}</p>
                                <p className="text-xs text-[var(--text-secondary)]">
                                  {(artifact.sizeInBytes / (1024 * 1024)).toFixed(2)} MiB · {artifact.expired ? 'expired' : `expires ${new Date(artifact.expiresAt).toLocaleDateString()}`}
                                </p>
                              </div>
                              {artifact.expired ? (
                                <span className="text-xs text-[var(--text-muted)]">Unavailable</span>
                              ) : (
                                <a
                                  className={secondaryButtonClass}
                                  href={`/api/github/actions/artifacts/${artifact.id}/download?repositoryId=${selectedRepository.id}`}
                                >
                                  <Download size={14} /> Download
                                </a>
                              )}
                            </article>
                          ))}
                        </div>
                      </div>
                      {jobLogs && (
                        <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--canvas)] p-3 text-xs text-[var(--text-secondary)]">
                          {jobLogs}
                        </pre>
                      )}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </>
      )}
      {busy && <p role="status" className="text-xs text-[var(--text-muted)]">Working: {busy}…</p>}
      <button type="button" className="text-xs text-[var(--accent-blue)] hover:underline" onClick={() => onSendToChat('Help me plan a safe GitHub change on a feature branch.')}>
        Ask JARVIS to plan a repository change
      </button>
    </div>
  );
}
