import { AgentConfigManager, ClaudeConfigManager, CodexConfigManager, CodingAgentId } from './config';

export type CommandCapability = 'on' | 'off' | 'add' | 'remove';

export interface AgentDescriptor {
  id: CodingAgentId;
  label: string;
  configManager: AgentConfigManager;
  supportedCommands: Set<CommandCapability>;
  isConfigured(): boolean;
}

export class AgentRegistry {
  private readonly agents: Map<CodingAgentId, AgentDescriptor>;

  constructor() {
    const codexManager = new CodexConfigManager();
    const claudeManager = new ClaudeConfigManager();

    this.agents = new Map<CodingAgentId, AgentDescriptor>([
      [
        'codex',
        {
          id: 'codex',
          label: codexManager.agentLabel,
          configManager: codexManager,
          supportedCommands: new Set<CommandCapability>(['on', 'off', 'add', 'remove']),
          isConfigured: () => codexManager.isConfigured()
        }
      ],
      [
        'claude',
        {
          id: 'claude',
          label: claudeManager.agentLabel,
          configManager: claudeManager,
          supportedCommands: new Set<CommandCapability>(['on', 'off']),
          isConfigured: () => claudeManager.isConfigured()
        }
      ]
    ]);
  }

  normalizeAgentId(value: string): CodingAgentId | undefined {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'codex') {
      return 'codex';
    }
    if (normalized === 'claude' || normalized === 'claude-code' || normalized === 'claudecode') {
      return 'claude';
    }
    return undefined;
  }

  getDescriptor(id: CodingAgentId): AgentDescriptor | undefined {
    return this.agents.get(id);
  }

  listAgents(): AgentDescriptor[] {
    return Array.from(this.agents.values());
  }

  getConfiguredAgents(): AgentDescriptor[] {
    return this.listAgents().filter((agent) => agent.isConfigured());
  }

  getAgentsSupporting(command: CommandCapability): AgentDescriptor[] {
    return this.listAgents().filter(
      (agent) => agent.supportedCommands.has(command) && agent.isConfigured()
    );
  }

  isAgentConfigured(id: CodingAgentId): boolean {
    const descriptor = this.getDescriptor(id);
    return descriptor ? descriptor.isConfigured() : false;
  }

  isOnlyClaudeConfigured(): boolean {
    const configuredAgents = this.getConfiguredAgents();
    return configuredAgents.length === 1 && configuredAgents[0].id === 'claude';
  }
}
