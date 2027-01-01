import { useEffect, useMemo, useState } from 'react';
import { AGENTS } from '../../shared/blueprint.ts';
import { loadJson, saveJson } from '../utils/storage.ts';
import { Download, ExternalLink, GitBranch, ListChecks, Plus, RefreshCw, Send, Users } from 'lucide-react';

type ProjectKind =
  | 'android'
  | 'kotlin-compose'
  | 'react'
  | 'nextjs'
  | 'web'
  | 'backend'
  | 'pwa'
  | 'ai'
  | 'admin'
  | 'game';

type ProjectStack =
  | 'android-compose'
  | 'react-vite'
  | 'nextjs'
  | 'vanilla-web'
  | 'node-api'
  | 'react-pwa'
  | 'godot';

type TaskState = 'pending' | 'in_progress' | 'done';

interface ProjectTask {
  id: string;
  title: string;
  assignedAgentId: string;
  status: TaskState;
  createdAt: string;
}

interface ProjectWorkspace {
  id: string;
  name: string;
  description: string;
  kind: ProjectKind;
  stack: ProjectStack;
  repositoryId: number;
  repository: string;
  defaultBranch: string;
  branch: string;
  createdAt: string;
  scaffolded: boolean;
  tasks: ProjectTask[];
}

interface Repository {
  id: number;
  fullName: string;
  defaultBranch: string;
}

interface GitHubStatus {
  connected: boolean;
  csrfToken?: string;
  user?: { login: string };
  repositories?: Repository[];
}

interface ConnectedProvider {
  id: string;
  agentId: string;
  name: string;
  category: string;
  installed: boolean;
  connected: boolean;
  allowedToReceivePrompts: boolean;
  model: string | null;
}

interface ProviderResponse {
  providerId: string;
  name: string;
  model?: string;
  content?: string;
  error?: string;
}

interface WorkflowRun {
  id: number;
  name: string;
  runNumber: number;
  status: string;
  conclusion: string | null;
  branch: string;
  url: string;
  createdAt: string;
}

interface Artifact {
  id: number;
  name: string;
  sizeInBytes: number;
  expired: boolean;
}

const PROJECT_KINDS: Array<{ id: ProjectKind; label: string }> = [
  { id: 'android', label: 'Android application' },
  { id: 'kotlin-compose', label: 'Kotlin & Jetpack Compose' },
  { id: 'react', label: 'React application' },
  { id: 'nextjs', label: 'Next.js application' },
  { id: 'web', label: 'HTML, CSS & JavaScript' },
  { id: 'backend', label: 'Backend service / API' },
  { id: 'pwa', label: 'Progressive Web App' },
  { id: 'ai', label: 'AI application' },
  { id: 'admin', label: 'Admin dashboard' },
  { id: 'game', label: 'Godot game project' },
];

const STACKS_BY_KIND: Record<ProjectKind, Array<{ id: ProjectStack; label: string }>> = {
  android: [{ id: 'android-compose', label: 'Kotlin · Jetpack Compose' }],
  'kotlin-compose': [{ id: 'android-compose', label: 'Kotlin · Jetpack Compose' }],
  react: [
    { id: 'react-vite', label: 'React · Vite' },
    { id: 'nextjs', label: 'Next.js · App Router' },
  ],
  nextjs: [{ id: 'nextjs', label: 'Next.js · App Router' }],
  web: [
    { id: 'vanilla-web', label: 'HTML · CSS · JavaScript' },
    { id: 'react-vite', label: 'React · Vite' },
    { id: 'nextjs', label: 'Next.js · App Router' },
  ],
  backend: [{ id: 'node-api', label: 'Node.js · Express API' }],
  pwa: [{ id: 'react-pwa', label: 'React · Vite · Web App Manifest' }],
  ai: [
    { id: 'react-vite', label: 'React · Vite' },
    { id: 'nextjs', label: 'Next.js · App Router' },
    { id: 'node-api', label: 'Node.js · Express API' },
  ],
  admin: [
    { id: 'react-vite', label: 'React · Vite' },
    { id: 'nextjs', label: 'Next.js · App Router' },
  ],
  game: [{ id: 'godot', label: 'Godot 4 · GDScript' }],
};

const SCAFFOLD_FILE_COUNTS: Record<ProjectStack, number> = {
  'android-compose': 6,
  'react-vite': 6,
  nextjs: 3,
  'vanilla-web': 3,
  'node-api': 5,
  'react-pwa': 8,
  godot: 3,
};

const cardClass =
  'rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] p-4 sm:p-5';
const inputClass =
  'min-h-10 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]';
const buttonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--accent-blue)] px-3 py-2 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-blue-hover)] disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-50';

function loadProjects(): ProjectWorkspace[] {
  const savedProjects = loadJson<Partial<ProjectWorkspace>[]>('projects', []);
  return savedProjects.map((project) => {
    const kind = PROJECT_KINDS.some((item) => item.id === project.kind)
      ? project.kind!
      : 'react';
    const availableStacks = STACKS_BY_KIND[kind];
    const stack = availableStacks.some((item) => item.id === project.stack)
      ? project.stack!
      : availableStacks[0].id;

    return {
      id: project.id ?? crypto.randomUUID(),
      name: project.name ?? 'Untitled project',
      description: project.description ?? '',
      kind,
      stack,
      repositoryId: project.repositoryId ?? 0,
      repository: project.repository ?? '',
      defaultBranch: project.defaultBranch ?? 'main',
      branch: project.branch ?? project.defaultBranch ?? 'main',
      createdAt: project.createdAt ?? new Date().toISOString(),
      scaffolded: project.scaffolded ?? false,
      tasks: Array.isArray(project.tasks) ? project.tasks : [],
    };
  });
}

async function requestJson<T>(
  path: string,
  options: { method?: string; csrf?: string; body?: unknown } = {}
): Promise<T> {
  const response = await fetch(path, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.csrf ? { 'X-CSRF-Token': options.csrf } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

export function ProjectsView({
  onSendTaskToChat,
  onOpenProject,
}: {
  onSendTaskToChat: (prompt: string, agentId: string) => void;
  onOpenProject: (project: Pick<ProjectWorkspace, 'id' | 'repositoryId' | 'branch'>) => void;
}) {
  const [projects, setProjects] = useState<ProjectWorkspace[]>(loadProjects);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [githubConnected, setGithubConnected] = useState(false);
  const [githubLogin, setGithubLogin] = useState('');
  const [csrfToken, setCsrfToken] = useState('');
  const [providers, setProviders] = useState<ConnectedProvider[]>([]);
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [projectKind, setProjectKind] = useState<ProjectKind>('react');
  const [projectStack, setProjectStack] = useState<ProjectStack>('react-vite');
  const [repositoryMode, setRepositoryMode] = useState<'existing' | 'new'>('existing');
  const [repositoryId, setRepositoryId] = useState('');
  const [newRepositoryName, setNewRepositoryName] = useState('');
  const [newRepositoryPrivate, setNewRepositoryPrivate] = useState(true);
  const [taskDrafts, setTaskDrafts] = useState<Record<string, string>>({});
  const [taskAgents, setTaskAgents] = useState<Record<string, string>>({});
  const [providerSelections, setProviderSelections] = useState<string[]>([]);
  const [buildRuns, setBuildRuns] = useState<Record<string, WorkflowRun[]>>({});
  const [artifacts, setArtifacts] = useState<Record<string, Artifact[]>>({});
  const [buildLogs, setBuildLogs] = useState<Record<string, string>>({});
  const [responses, setResponses] = useState<Record<string, ProviderResponse[]>>({});
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createdRepositoryUrl, setCreatedRepositoryUrl] = useState('');

  const activeProviders = useMemo(
    () => providers.filter((provider) =>
      provider.category === 'ai' &&
      provider.installed &&
      provider.connected &&
      provider.allowedToReceivePrompts
    ),
    [providers]
  );

  useEffect(() => {
    saveJson('projects', projects);
  }, [projects]);

  useEffect(() => {
    void refreshConnections();
  }, []);

  const refreshConnections = async () => {
    setError('');
    try {
      const [github, catalog] = await Promise.all([
        requestJson<GitHubStatus>('/api/github/status'),
        requestJson<{ providers: ConnectedProvider[] }>('/api/integrations/catalog'),
      ]);
      setGithubConnected(github.connected);
      setGithubLogin(github.user?.login ?? '');
      setRepositories(github.connected ? github.repositories ?? [] : []);
      setCsrfToken(github.csrfToken ?? '');
      setProviders(catalog.providers);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load project integrations.');
    }
  };

  const run = async (label: string, operation: () => Promise<void>) => {
    setBusy(label);
    setError('');
    setNotice('');
    try {
      await operation();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Project operation failed.');
    } finally {
      setBusy('');
    }
  };

  const createProject = () => {
    const name = projectName.trim();
    const description = projectDescription.trim();
    const selected = repositories.find((repository) => String(repository.id) === repositoryId);
    if ((!selected && repositoryMode === 'existing') || !name || !csrfToken) return;
    if (repositoryMode === 'new' && !newRepositoryName.trim()) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    const branch = `feature/project-${slug || 'workspace'}-${Date.now().toString(36)}`;
    const targetRepository = repositoryMode === 'new'
      ? newRepositoryName.trim()
      : selected?.fullName ?? '';
    const visibility = newRepositoryPrivate ? 'private' : 'public';
    const scaffoldFileCount = SCAFFOLD_FILE_COUNTS[projectStack];
    if (!window.confirm(
      `${repositoryMode === 'new' ? `Create a new ${visibility} repository "${targetRepository}", then create` : 'Create'} branch "${branch}" and commit ${scaffoldFileCount} starter files for "${name}" (${projectStack})?`
    )) return;
    void run('create-project', async () => {
      let projectRepository = selected;
      if (repositoryMode === 'new') {
        const created = await requestJson<{
          verified: boolean;
          appAccess: boolean;
          installationRequired: boolean;
          permissions: Record<string, string>;
          repository: Repository & { url: string; private: boolean };
        }>('/api/github/repositories/create', {
        method: 'POST',
        csrf: csrfToken,
          body: {
            name: newRepositoryName.trim(),
            description,
            private: newRepositoryPrivate,
            approved: true,
          },
        });
        setCreatedRepositoryUrl(created.repository.url);
        if (!created.verified) {
          throw new Error('GitHub created the repository, but JARVIS could not verify it. Check GitHub before retrying.');
        }
        if (!created.appAccess) {
          setNotice(
            `Repository ${created.repository.fullName} was created and verified, but the JARVIS GitHub App is not installed on it. Install the App, add the repository in GitHub → Save selection, then create a workspace.`
          );
          await refreshConnections();
          return;
        }
        if (created.permissions.contents !== 'write') {
          setNotice(
            `Repository ${created.repository.fullName} was created and verified, but the GitHub App needs Contents: write before JARVIS can create a project branch.`
          );
          await refreshConnections();
          return;
        }
        projectRepository = created.repository;
        setRepositories((current) => [
          ...current.filter((repository) => repository.id !== created.repository.id),
          created.repository,
        ]);
        setRepositoryId(String(created.repository.id));
      }

      if (!projectRepository) throw new Error('Choose an authorized GitHub repository.');
      await requestJson('/api/github/branches', {
        method: 'POST',
        csrf: csrfToken,
        body: { repositoryId: projectRepository.id, name: branch, approved: true },
      });
      const project: ProjectWorkspace = {
        id: crypto.randomUUID(),
        name,
        description,
        kind: projectKind,
        stack: projectStack,
        repositoryId: projectRepository.id,
        repository: projectRepository.fullName,
        defaultBranch: projectRepository.defaultBranch,
        branch,
        createdAt: new Date().toISOString(),
        scaffolded: false,
        tasks: [
          {
            id: crypto.randomUUID(),
            title: 'Analyze requirements and define acceptance criteria',
            assignedAgentId: 'agent-planning',
            status: 'pending',
            createdAt: new Date().toISOString(),
          },
          {
            id: crypto.randomUUID(),
            title: 'Review architecture and scaffold for correctness',
            assignedAgentId: 'agent-coding',
            status: 'pending',
            createdAt: new Date().toISOString(),
          },
          {
            id: crypto.randomUUID(),
            title: 'Plan and add project-specific tests',
            assignedAgentId: 'agent-verification',
            status: 'pending',
            createdAt: new Date().toISOString(),
          },
          {
            id: crypto.randomUUID(),
            title: 'Fix verified build and test failures',
            assignedAgentId: 'agent-developer',
            status: 'pending',
            createdAt: new Date().toISOString(),
          },
        ],
      };
      setProjects((current) => [project, ...current]);

      const scaffold = await requestJson<{ completed: boolean; files: Array<{ path: string; url: string }> }>(
        '/api/github/projects/scaffold',
        {
          method: 'POST',
          csrf: csrfToken,
          body: {
            repositoryId: projectRepository.id,
            branch,
            name,
            description,
            stack: projectStack,
            approved: true,
          },
        }
      );
      if (!scaffold.completed) {
        setNotice(`Workspace branch is ready, but only ${scaffold.files.length} scaffold files were committed. Inspect the branch before retrying.`);
        return;
      }
      setProjects((current) => current.map((item) =>
        item.id === project.id ? { ...item, scaffolded: true } : item
      ));
      setProjectName('');
      setProjectDescription('');
      setNewRepositoryName('');
      setNotice(`Created ${project.stack} scaffold (${scaffold.files.length} files) on ${project.repository}:${branch}. GitHub Actions will report builds when a matching workflow runs.`);
    });
  };

  const scaffoldExistingProject = (project: ProjectWorkspace) => {
    if (!csrfToken || !window.confirm(`Commit ${SCAFFOLD_FILE_COUNTS[project.stack]} starter files for "${project.name}" to ${project.branch}?`)) return;
    void run(`scaffold-${project.id}`, async () => {
      const result = await requestJson<{ completed: boolean; files: Array<{ path: string }> }>(
        '/api/github/projects/scaffold',
        {
          method: 'POST',
          csrf: csrfToken,
          body: {
            repositoryId: project.repositoryId,
            branch: project.branch,
            name: project.name,
            description: project.description,
            stack: project.stack,
            approved: true,
          },
        }
      );
      if (!result.completed) throw new Error(`Scaffolding did not complete (${result.files.length} committed files). Inspect the branch before retrying.`);
      setProjects((current) => current.map((item) =>
        item.id === project.id ? { ...item, scaffolded: true } : item
      ));
      setNotice(`Committed ${result.files.length} starter files to ${project.branch}.`);
    });
  };

  const addTask = (project: ProjectWorkspace) => {
    const title = taskDrafts[project.id]?.trim();
    if (!title) return;
    const task: ProjectTask = {
      id: crypto.randomUUID(),
      title,
      assignedAgentId: taskAgents[project.id] ?? 'agent-planning',
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    setProjects((current) => current.map((item) =>
      item.id === project.id ? { ...item, tasks: [task, ...item.tasks] } : item
    ));
    setTaskDrafts((current) => ({ ...current, [project.id]: '' }));
  };

  const updateTask = (projectId: string, taskId: string, status: TaskState) => {
    setProjects((current) => current.map((project) =>
      project.id === projectId
        ? {
            ...project,
            tasks: project.tasks.map((task) =>
              task.id === taskId ? { ...task, status } : task
            ),
          }
        : project
    ));
  };

  const sendTaskToCoreAgent = (project: ProjectWorkspace, task: ProjectTask) => {
    const agent = AGENTS.find((item) => item.id === task.assignedAgentId);
    if (!agent) return;
    updateTask(project.id, task.id, 'in_progress');
    onSendTaskToChat(
      `Project: ${project.name} (${PROJECT_KINDS.find((kind) => kind.id === project.kind)?.label})\nRepository: ${project.repository}\nDevelopment branch: ${project.branch}\nAssigned JARVIS agent: ${agent.name} (${agent.id})\nTask: ${task.title}\nWork only on the assigned project branch. Do not write to the default branch. Explain proposed changes and verification honestly.`,
      agent.id
    );
  };

  const toggleProvider = (providerId: string, checked: boolean) => {
    setProviderSelections((current) => {
      if (checked && current.length >= 4) return current;
      return checked ? [...current, providerId] : current.filter((id) => id !== providerId);
    });
  };

  const assignExternalAgents = (project: ProjectWorkspace, task: ProjectTask, review = false) => {
    if (providerSelections.length === 0) return;
    const original = responses[task.id] ?? [];
    const reviewContext = original
      .filter((result) => result.content)
      .map((result) => `${result.name}:\n${result.content?.slice(0, 1400)}`)
      .join('\n\n');
    const prompt = review
      ? `Review the other connected agents' proposals for this project task. Identify correctness gaps, conflicts, and a safer merged recommendation. Do not claim code was changed or tested.\n\n${reviewContext}`
      : `Provide an implementation plan and code-level guidance for this task. Do not claim repository changes or tests occurred.\nProject: ${project.name}\nType: ${project.kind}\nRepository: ${project.repository}\nBranch: ${project.branch}\nTask: ${task.title}`;
    void run(`external-${task.id}`, async () => {
      const result = await requestJson<{ results: ProviderResponse[] }>('/api/integrations/run', {
        method: 'POST',
        body: { providerIds: providerSelections, prompt, history: [] },
      });
      setResponses((current) => ({ ...current, [task.id]: result.results }));
    });
  };

  const refreshBuilds = (project: ProjectWorkspace) => {
    void run(`builds-${project.id}`, async () => {
      const params = new URLSearchParams({
        repositoryId: String(project.repositoryId),
        branch: project.branch,
      });
      const result = await requestJson<{ runs: WorkflowRun[] }>(
        `/api/github/actions/runs?${params}`
      );
      setBuildRuns((current) => ({ ...current, [project.id]: result.runs }));
    });
  };

  const loadArtifacts = (project: ProjectWorkspace, workflowRun: WorkflowRun) => {
    void run(`artifacts-${workflowRun.id}`, async () => {
      const params = new URLSearchParams({
        repositoryId: String(project.repositoryId),
        runId: String(workflowRun.id),
      });
      const result = await requestJson<{ artifacts: Artifact[] }>(
        `/api/github/actions/artifacts?${params}`
      );
      setArtifacts((current) => ({ ...current, [String(workflowRun.id)]: result.artifacts }));
    });
  };

  const analyzeBuild = (project: ProjectWorkspace, workflowRun: WorkflowRun) => {
    void run(`analyze-${workflowRun.id}`, async () => {
      const params = new URLSearchParams({
        repositoryId: String(project.repositoryId),
        runId: String(workflowRun.id),
      });
      const { jobs } = await requestJson<{ jobs: Array<{ id: number; name: string; status: string; conclusion: string | null }> }>(
        `/api/github/actions/jobs?${params}`
      );
      const logResults = await Promise.all(jobs.map(async (job) => {
        const query = new URLSearchParams({ repositoryId: String(project.repositoryId) });
        const response = await fetch(
          `/api/github/actions/jobs/${job.id}/logs?${query}`,
          { credentials: 'same-origin' }
        );
        if (!response.ok) return `${job.name}: log unavailable (${response.status}).`;
        const contentType = response.headers.get('content-type') ?? '';
        if (contentType.includes('zip')) {
          return `${job.name}: GitHub returned a zipped log archive; open the run to inspect it.`;
        }
        return `${job.name} [${job.conclusion ?? job.status}]:\n${(await response.text()).slice(-4000)}`;
      }));
      const logText = logResults.join('\n\n').slice(0, 12_000);
      setBuildLogs((current) => ({ ...current, [String(workflowRun.id)]: logText }));
      onSendTaskToChat(
        `Analyze this actual GitHub Actions run. Identify the failing test/build step and propose a fix. Do not claim code changes or reruns occurred.\nProject: ${project.name}\nRepository: ${project.repository}\nBranch: ${workflowRun.branch}\nRun status: ${workflowRun.status}\nConclusion: ${workflowRun.conclusion ?? 'not concluded'}\nRun URL: ${workflowRun.url}\nJob logs:\n${logText}`,
        'agent-coding'
      );
    });
  };

  const deleteProject = (project: ProjectWorkspace) => {
    if (!window.confirm(`Remove the local workspace "${project.name}"? Its GitHub repository and branch will not be deleted.`)) return;
    setProjects((current) => current.filter((item) => item.id !== project.id));
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ListChecks size={22} />
            <h1 className="font-display text-xl font-bold">My Projects</h1>
          </div>
          <p className="mt-1 max-w-3xl text-sm text-[var(--text-secondary)]">
            Keep project tasks and development branches separate. GitHub builds and connected AI provider responses are fetched live when requested.
          </p>
          {githubConnected && (
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              GitHub account: @{githubLogin || 'connected account'} · new repositories are created under this account.
            </p>
          )}
        </div>
        <button type="button" className={secondaryButtonClass} onClick={() => void refreshConnections()} disabled={Boolean(busy)}>
          <RefreshCw size={15} /> Refresh connections
        </button>
      </header>

      {error && <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>}

      <section className={`${cardClass} space-y-3`}>
        <div>
          <h2 className="font-semibold">Create a project workspace</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            This creates an isolated feature branch in a repository already selected and authorized in GitHub. Repository creation and source scaffolding are not performed here.
          </p>
        </div>
        {!githubConnected ? (
          <p className="rounded-lg bg-[var(--surface-subtle)] p-3 text-sm text-[var(--text-secondary)]">
            Connect GitHub and select at least one authorized repository before creating a workspace.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            <input
              className={inputClass}
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              placeholder="Project name"
              maxLength={100}
            />
            <textarea
              className={`${inputClass} min-h-20`}
              value={projectDescription}
              onChange={(event) => setProjectDescription(event.target.value)}
              placeholder="Describe what the application should do"
              maxLength={1000}
            />
            <select
              className={inputClass}
              value={projectKind}
              onChange={(event) => {
                const nextKind = event.target.value as ProjectKind;
                setProjectKind(nextKind);
                setProjectStack(STACKS_BY_KIND[nextKind][0].id);
              }}
            >
              {PROJECT_KINDS.map((kind) => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
            </select>
            <select className={inputClass} value={projectStack} onChange={(event) => setProjectStack(event.target.value as ProjectStack)}>
              {STACKS_BY_KIND[projectKind].map((stack) => <option key={stack.id} value={stack.id}>{stack.label}</option>)}
            </select>
            <select className={inputClass} value={repositoryMode} onChange={(event) => setRepositoryMode(event.target.value as 'existing' | 'new')}>
              <option value="existing">Use authorized repository</option>
              <option value="new">Create a new GitHub repository</option>
            </select>
            {repositoryMode === 'existing' ? (
              <select className={inputClass} value={repositoryId} onChange={(event) => setRepositoryId(event.target.value)}>
                <option value="">Select an authorized repository</option>
                {repositories.map((repository) => (
                  <option key={repository.id} value={repository.id}>{repository.fullName}</option>
                ))}
              </select>
            ) : (
              <>
                <input
                  className={inputClass}
                  value={newRepositoryName}
                  onChange={(event) => setNewRepositoryName(event.target.value)}
                  placeholder="New repository name"
                  maxLength={100}
                />
                <label className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                  <input type="checkbox" checked={newRepositoryPrivate} onChange={(event) => setNewRepositoryPrivate(event.target.checked)} />
                  Create as private (uncheck for public)
                </label>
                <p className="text-xs text-[var(--text-muted)]">
                  Creates under the authenticated account @{repositories[0]?.fullName.split('/')[0] ?? 'connected GitHub account'}. The GitHub App needs permission to create repositories and must be installed on the new repository to scaffold files.
                </p>
              </>
            )}
            <button
              type="button"
              className={buttonClass}
              onClick={createProject}
              disabled={
                !projectName.trim() ||
                !csrfToken ||
                Boolean(busy) ||
                (repositoryMode === 'existing' && !repositoryId) ||
                (repositoryMode === 'new' && !/^[A-Za-z0-9._-]{1,100}$/.test(newRepositoryName.trim()))
              }
            >
              <GitBranch size={15} /> Create repository, branch & scaffold
            </button>
          </div>
        )}
        {createdRepositoryUrl && (
          <a className="inline-flex items-center gap-2 text-sm text-[var(--accent-blue)] hover:underline" href={createdRepositoryUrl} target="_blank" rel="noreferrer">
            Open most recently created repository <ExternalLink size={14} />
          </a>
        )}
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">Development workspaces</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {projects.length} local workspace{projects.length === 1 ? '' : 's'} · 25 built-in agents remain registered.
            </p>
          </div>
          <span className="text-xs text-[var(--text-muted)]">Tasks are stored in this browser.</span>
        </div>

        {projects.length === 0 ? (
          <p className="rounded-lg bg-[var(--surface-subtle)] p-3 text-sm text-[var(--text-secondary)]">
            No project workspaces yet.
          </p>
        ) : (
          <div className="space-y-4">
            {projects.map((project) => (
              <article key={project.id} className="space-y-4 rounded-xl border border-[var(--border-hairline)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{project.name}</h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {PROJECT_KINDS.find((kind) => kind.id === project.kind)?.label} · {STACKS_BY_KIND[project.kind].find((stack) => stack.id === project.stack)?.label} · {project.repository}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{project.description}</p>
                    <p className="mt-1 flex items-center gap-1 font-mono text-xs text-[var(--text-muted)]">
                      <GitBranch size={13} /> {project.branch} · base {project.defaultBranch}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a className={secondaryButtonClass} href={`https://github.com/${project.repository}/tree/${encodeURIComponent(project.branch)}`} target="_blank" rel="noreferrer">
                      Repository <ExternalLink size={14} />
                    </a>
                    <button type="button" className={secondaryButtonClass} onClick={() => onOpenProject(project)}>
                      Edit source in GitHub
                    </button>
                    <button type="button" className={secondaryButtonClass} onClick={() => refreshBuilds(project)} disabled={Boolean(busy)}>
                      <RefreshCw size={14} /> Check GitHub builds
                    </button>
                    {!project.scaffolded && (
                      <button type="button" className={secondaryButtonClass} onClick={() => scaffoldExistingProject(project)} disabled={Boolean(busy)}>
                        Retry scaffold
                      </button>
                    )}
                    <button type="button" className={secondaryButtonClass} onClick={() => deleteProject(project)}>
                      Remove workspace
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <section className="space-y-3 rounded-lg bg-[var(--surface-subtle)] p-3">
                    <h4 className="flex items-center gap-2 text-sm font-semibold"><ListChecks size={15} /> Tasks & built-in agents</h4>
                    <div className="flex flex-wrap gap-2">
                      <input
                        className={inputClass}
                        value={taskDrafts[project.id] ?? ''}
                        onChange={(event) => setTaskDrafts((current) => ({ ...current, [project.id]: event.target.value }))}
                        placeholder="Development task"
                        maxLength={300}
                      />
                      <select
                        className={inputClass}
                        value={taskAgents[project.id] ?? 'agent-planning'}
                        onChange={(event) => setTaskAgents((current) => ({ ...current, [project.id]: event.target.value }))}
                      >
                        {AGENTS.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
                      </select>
                      <button type="button" className={secondaryButtonClass} onClick={() => addTask(project)} disabled={!taskDrafts[project.id]?.trim()}>
                        <Plus size={14} /> Add task
                      </button>
                    </div>
                    {project.tasks.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">No tasks assigned to this workspace.</p>
                    ) : project.tasks.map((task) => {
                      const agent = AGENTS.find((item) => item.id === task.assignedAgentId);
                      return (
                        <article key={task.id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-medium">{task.title}</p>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">Assigned: {agent?.name ?? 'Unknown agent'} · {task.status.replace('_', ' ')}</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button type="button" className={secondaryButtonClass} onClick={() => sendTaskToCoreAgent(project, task)}>
                                <Send size={13} /> Run in JARVIS chat
                              </button>
                              <select className={`${inputClass} w-auto`} value={task.status} onChange={(event) => updateTask(project.id, task.id, event.target.value as TaskState)} aria-label={`Update status for ${task.title}`}>
                                <option value="pending">Pending</option>
                                <option value="in_progress">In progress</option>
                                <option value="done">Done</option>
                              </select>
                            </div>
                          </div>
                          {activeProviders.length > 0 && (
                            <div className="mt-3 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                              <div className="flex flex-wrap gap-2">
                                {activeProviders.map((provider) => (
                                  <label key={provider.id} className="inline-flex items-center gap-1.5 text-xs">
                                    <input type="checkbox" checked={providerSelections.includes(provider.id)} onChange={(event) => toggleProvider(provider.id, event.target.checked)} disabled={!providerSelections.includes(provider.id) && providerSelections.length >= 4} />
                                    {provider.name}
                                  </label>
                                ))}
                                <button type="button" className={secondaryButtonClass} onClick={() => assignExternalAgents(project, task)} disabled={providerSelections.length === 0 || Boolean(busy)}>
                                  <Users size={13} /> Compare connected agents
                                </button>
                              </div>
                              {(responses[task.id] ?? []).length > 0 && (
                                <div className="grid gap-2">
                                  {(responses[task.id] ?? []).map((result) => (
                                    <div key={result.providerId} className="rounded-md border border-[var(--border-hairline)] p-2 text-xs">
                                      <p className="font-semibold">{result.name}{result.model ? ` · ${result.model}` : ''}</p>
                                      <p className="mt-1 whitespace-pre-wrap">{result.error ?? result.content}</p>
                                    </div>
                                  ))}
                                  <button type="button" className={secondaryButtonClass} onClick={() => assignExternalAgents(project, task, true)} disabled={providerSelections.length === 0 || Boolean(busy)}>
                                    Ask selected agents to review responses
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </section>

                  <section className="space-y-3 rounded-lg bg-[var(--surface-subtle)] p-3">
                    <h4 className="text-sm font-semibold">GitHub Actions build history</h4>
                    {(buildRuns[project.id] ?? []).length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)]">No branch-specific workflow runs loaded.</p>
                    ) : (buildRuns[project.id] ?? []).map((workflowRun) => {
                      const state = workflowRun.status === 'completed'
                        ? workflowRun.conclusion ?? 'completed'
                        : workflowRun.status;
                      return (
                        <article key={workflowRun.id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface)] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium">{workflowRun.name} · #{workflowRun.runNumber}</p>
                            <span className="text-xs font-semibold">{state.replaceAll('_', ' ')}</span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">{workflowRun.branch} · {new Date(workflowRun.createdAt).toLocaleString()}</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <a className={secondaryButtonClass} href={workflowRun.url} target="_blank" rel="noreferrer">Open run <ExternalLink size={13} /></a>
                            <button type="button" className={secondaryButtonClass} onClick={() => loadArtifacts(project, workflowRun)} disabled={Boolean(busy)}>List artifacts</button>
                            {workflowRun.conclusion === 'failure' && (
                              <button type="button" className={secondaryButtonClass} onClick={() => analyzeBuild(project, workflowRun)} disabled={Boolean(busy)}>
                                Analyze failure with Coding Agent
                              </button>
                            )}
                          </div>
                          {buildLogs[String(workflowRun.id)] && (
                            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-[var(--canvas)] p-2 text-xs">
                              {buildLogs[String(workflowRun.id)]}
                            </pre>
                          )}
                          {(artifacts[String(workflowRun.id)] ?? []).map((artifact) => (
                            <div key={artifact.id} className="mt-2 flex items-center justify-between gap-2 text-xs">
                              <span>{artifact.name} · {(artifact.sizeInBytes / (1024 * 1024)).toFixed(2)} MiB</span>
                              {artifact.expired ? (
                                <span>Expired</span>
                              ) : (
                                <a className="inline-flex items-center gap-1 text-[var(--accent-blue)] hover:underline" href={`/api/github/actions/artifacts/${artifact.id}/download?repositoryId=${project.repositoryId}`}>
                                  <Download size={13} /> Download
                                </a>
                              )}
                            </div>
                          ))}
                        </article>
                      );
                    })}
                  </section>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="text-xs text-[var(--text-muted)]">
        Workspaces track authorized repositories and branches; they do not create repositories or scaffold source files. Built-in agent tasks are sent through the existing JARVIS chat orchestration. External collaborators are listed only when their adapter is connected and prompt permission is enabled.
      </p>
      {busy && <p role="status" className="text-xs text-[var(--text-muted)]">Working: {busy}…</p>}
    </div>
  );
}
