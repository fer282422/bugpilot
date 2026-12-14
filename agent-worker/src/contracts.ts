export interface AgentUser {
  id: number;
  name: string;
  email: string;
  role: string;
  isAgent: boolean;
}

export interface AssignedBug {
  id: number;
  title: string;
  description: string;
  stepsToReproduce: string | null;
  status: string;
}

export interface BugPilotClient {
  login(): Promise<AgentUser>;
  listOpenAssignedBugs(agentId: number): Promise<AssignedBug[]>;
  changeStatus(bugId: number, status: 'EN_PROGRESO' | 'RESUELTO'): Promise<void>;
  addComment(bugId: number, body: string): Promise<void>;
}

export type CoderKind = 'codex' | 'opencode' | 'custom';

export interface CoderSelection {
  kind: CoderKind;
  command: string;
  model: string;
}

export interface CoderResult {
  exitCode: number;
  output: string;
}

export interface CoderExecutor {
  resolve(): Promise<CoderSelection | null>;
  run(selection: CoderSelection, prompt: string, demoAppDir: string): Promise<CoderResult>;
}

export interface TaskWorkspace {
  branch: string;
  demoAppDir: string;
  changedFiles(): Promise<string[]>;
  runDemoAppTests(bugTitle: string): Promise<string>;
  commit(message: string): Promise<string>;
  openPullRequest(title: string, body: string): Promise<string>;
  cleanup(deleteUncommittedBranch: boolean): Promise<void>;
}

export interface WorkspaceFactory {
  create(bugId: number): Promise<TaskWorkspace>;
}

export interface WorkerLogger {
  info(message: string): void;
  error(message: string): void;
}
