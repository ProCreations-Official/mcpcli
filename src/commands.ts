import { prompt } from 'enquirer';
import { AgentRegistry, AgentDescriptor, CommandCapability } from './agents';
import { CodingAgentId, MCPServerConfig } from './config';
import { MCPStorageManager, SavedMCPServer } from './storage';
import {
  validateMCPName,
  validateCommand,
  validateArgs,
  ValidationError,
  ConfigurationError,
  logSuccess,
  logInfo
} from './utils';

export class MCPCommands {
  private readonly agentRegistry: AgentRegistry;
  private readonly storageManager: MCPStorageManager;

  constructor() {
    this.agentRegistry = new AgentRegistry();
    this.storageManager = new MCPStorageManager();
  }

  /**
   * Turn off an MCP server (remove from configuration but save for restoration)
   */
  async offCommand(firstArg: string, secondArg?: string): Promise<void> {
    try {
      const { agent, mcpName } = await this.resolveAgentAndMcpName('off', firstArg, secondArg);

      validateMCPName(mcpName);

      const serverConfig = agent.configManager.getMCPServer(mcpName);
      if (!serverConfig) {
        throw new ValidationError(
          `MCP server '${mcpName}' not found in ${agent.label} configuration`
        );
      }

      if (this.storageManager.hasSavedServer(agent.id, mcpName)) {
        throw new ValidationError(
          `MCP server '${mcpName}' is already saved for ${agent.label}. Use 'mcpcli remove ${agent.id} ${mcpName}' to delete it permanently.`
        );
      }

      this.storageManager.saveMCPServer(agent.id, mcpName, serverConfig);
      agent.configManager.removeMCPServer(mcpName);

      logSuccess(
        `MCP server '${mcpName}' has been turned off for ${agent.label} and saved for restoration`
      );
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ConfigurationError(`Failed to turn off MCP server: ${this.describeError(error)}`);
    }
  }

  /**
   * Turn on an MCP server (restore from saved configuration)
   */
  async onCommand(firstArg: string, secondArg?: string): Promise<void> {
    try {
      const { agent, mcpName } = await this.resolveAgentAndMcpName('on', firstArg, secondArg);

      validateMCPName(mcpName);

      if (agent.configManager.hasMCPServer(mcpName)) {
        throw new ValidationError(
          `MCP server '${mcpName}' is already active in ${agent.label} configuration`
        );
      }

      const savedConfig = this.storageManager.restoreMCPServer(agent.id, mcpName);
      if (!savedConfig) {
        throw new ValidationError(
          `No saved configuration found for MCP server '${mcpName}' in ${agent.label}`
        );
      }

      agent.configManager.addMCPServer(mcpName, savedConfig);

      logSuccess(
        `MCP server '${mcpName}' has been turned on for ${agent.label} and restored from backup`
      );
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ConfigurationError(`Failed to turn on MCP server: ${this.describeError(error)}`);
    }
  }

  /**
   * Remove an MCP server permanently (no saving)
   */
  async removeCommand(firstArg: string, secondArg?: string): Promise<void> {
    try {
      const { agent, mcpName } = await this.resolveAgentAndMcpName('remove', firstArg, secondArg);

      validateMCPName(mcpName);

      const activeServer = agent.configManager.getMCPServer(mcpName);
      const savedServer = this.storageManager.hasSavedServer(agent.id, mcpName);

      if (!activeServer && !savedServer) {
        throw new ValidationError(
          `MCP server '${mcpName}' not found in ${agent.label} active configuration or saved servers`
        );
      }

      const removedSources: string[] = [];

      if (activeServer) {
        agent.configManager.removeMCPServer(mcpName);
        removedSources.push('active configuration');
      }

      if (savedServer) {
        this.storageManager.removeSavedServer(agent.id, mcpName);
        removedSources.push('saved servers');
      }

      logSuccess(
        `MCP server '${mcpName}' has been permanently removed from ${removedSources.join(' and ')} for ${agent.label}`
      );
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ConfigurationError(`Failed to remove MCP server: ${this.describeError(error)}`);
    }
  }

  /**
   * Add a new MCP server to configuration
   */
  async addCommand(
    firstArg: string,
    secondArg: string,
    restArgsRaw: string | string[]
  ): Promise<void> {
    try {
      const restArgs = Array.isArray(restArgsRaw)
        ? restArgsRaw
        : restArgsRaw
        ? [restArgsRaw]
        : [];

      let explicitAgentId: string | undefined;
      let mcpName: string;
      let command: string;
      let args: string[];

      const maybeAgent = this.agentRegistry.normalizeAgentId(firstArg);
      if (maybeAgent && restArgs.length >= 0) {
        explicitAgentId = firstArg;
        mcpName = secondArg;
        command = restArgs[0];
        args = restArgs.slice(1);
      } else {
        mcpName = firstArg;
        command = secondArg;
        args = restArgs;
      }

      if (!command) {
        throw new ValidationError('Command is required when adding an MCP server');
      }

      const agent = await this.resolveAgent('add', explicitAgentId);

      validateMCPName(mcpName);
      validateCommand(command);
      validateArgs(args);

      if (agent.configManager.hasMCPServer(mcpName)) {
        throw new ValidationError(
          `MCP server '${mcpName}' already exists in ${agent.label}. Use 'mcpcli remove ${agent.id} ${mcpName}' first to replace it.`
        );
      }

      const serverConfig: MCPServerConfig = {
        command,
        args: args.length > 0 ? args : undefined
      };

      agent.configManager.addMCPServer(mcpName, serverConfig);

      const argsStr = args.length > 0 ? ` ${args.join(' ')}` : '';
      logSuccess(
        `MCP server '${mcpName}' has been added for ${agent.label} with command: ${command}${argsStr}`
      );
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ConfigurationError(`Failed to add MCP server: ${this.describeError(error)}`);
    }
  }

  /**
   * List all MCP servers (active and saved)
   */
  async listCommand(): Promise<void> {
    try {
      if (this.agentRegistry.isOnlyClaudeConfigured()) {
        throw new ValidationError(
          'Listing MCP servers is disabled when only Claude Code is configured. Use the Claude app or `claude mcp list` instead.'
        );
      }

      const codexDescriptor = this.agentRegistry.getDescriptor('codex');
      const claudeDescriptor = this.agentRegistry.getDescriptor('claude');

      console.log('\n=== Active MCP Servers (OpenAI Codex) ===');
      if (codexDescriptor) {
        this.printActiveServers(codexDescriptor);
      } else {
        console.log('Codex configuration unavailable.');
      }

      console.log('\n=== Saved MCP Servers (OpenAI Codex) ===');
      this.printSavedServers('codex');

      if (claudeDescriptor && claudeDescriptor.isConfigured()) {
        console.log('\n=== Active MCP Servers (Claude Code) ===');
        this.printActiveServers(claudeDescriptor);

        console.log('\n=== Saved MCP Servers (Claude Code) ===');
        this.printSavedServers('claude');
      }

      console.log('');
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new Error(`Failed to list MCP servers: ${this.describeError(error)}`);
    }
  }

  /**
   * Get status of configuration files and settings
   */
  async statusCommand(): Promise<void> {
    const storagePath = this.storageManager.getStoragePath();
    const storageExists = this.storageManager.storageExists();
    const defaultAgentId = this.storageManager.getDefaultAgentId();

    console.log('\n=== MCPCLI Status ===');

    this.agentRegistry.listAgents().forEach((agent) => {
      const configPath = agent.configManager.getConfigPath();
      const configExists = agent.configManager.configExists();
      const configured = agent.isConfigured();
      const activeServers = configExists
        ? Object.keys(agent.configManager.listMCPServers()).length
        : 0;
      const savedServers = Object.keys(this.storageManager.listSavedServers(agent.id)).length;

      console.log(`${agent.label} (${agent.id}) config path: ${configPath}`);
      console.log(`${agent.label} config exists: ${configExists ? '✓' : '✗'}`);
      console.log(`${agent.label} MCP settings detected: ${configured ? '✓' : '✗'}`);
      console.log(`${agent.label} active MCP servers: ${activeServers}`);
      console.log(`${agent.label} saved MCP servers: ${savedServers}`);
      console.log('');
    });

    if (defaultAgentId) {
      const descriptor = this.agentRegistry.getDescriptor(defaultAgentId);
      console.log(
        `Default coding agent: ${descriptor ? descriptor.label : defaultAgentId}`
      );
    } else {
      console.log('Default coding agent: not set');
    }

    console.log(`MCPCLI storage path: ${storagePath}`);
    console.log(`MCPCLI storage exists: ${storageExists ? '✓' : '✗'}`);
    console.log('');
  }

  /**
   * Interactive settings menu
   */
  async settingsCommand(): Promise<void> {
    try {
      const configuredAgents = this.agentRegistry.getConfiguredAgents();

      if (configuredAgents.length === 0) {
        logInfo('No coding agents detected. Configure Codex or Claude Code to manage settings.');
        return;
      }

      const choices: Array<{ name: string; message: string; value: string }> = [];

      if (configuredAgents.length > 1) {
        choices.push({ name: 'defaultAgent', message: 'Default coding agent', value: 'defaultAgent' });
      }

      choices.push({ name: 'exit', message: 'Back', value: 'exit' });

      const selection = await this.promptSelect('MCPCLI Settings', choices, 'exit');

      if (selection === 'defaultAgent') {
        await this.updateDefaultAgent(configuredAgents);
      } else {
        logInfo('No settings changed.');
      }
    } catch (error) {
      throw new Error(`Failed to open settings: ${this.describeError(error)}`);
    }
  }

  private async updateDefaultAgent(agents: AgentDescriptor[]): Promise<void> {
    const currentDefault = this.storageManager.getDefaultAgentId();

    const choices = agents.map((agent) => ({
      name: agent.id,
      message: agent.label + (agent.id === currentDefault ? ' (current)' : ''),
      value: agent.id
    }));

    const selected = await this.promptSelect('Select default coding agent', choices, currentDefault);
    if (selected !== currentDefault) {
      this.storageManager.setDefaultAgentId(selected as CodingAgentId);
      const descriptor = this.agentRegistry.getDescriptor(selected as CodingAgentId);
      logSuccess(
        `Default coding agent set to ${descriptor ? descriptor.label : selected}`
      );
      return;
    }

    logInfo('Default coding agent unchanged.');
  }

  private async resolveAgentAndMcpName(
    command: CommandCapability,
    firstArg: string,
    secondArg?: string
  ): Promise<{ agent: AgentDescriptor; mcpName: string }> {
    if (!firstArg) {
      throw new ValidationError('MCP name is required');
    }

    const explicitAgentId = secondArg ? firstArg : undefined;
    const mcpName = secondArg ? secondArg : firstArg;

    const agent = await this.resolveAgent(command, explicitAgentId);
    return { agent, mcpName };
  }

  private async resolveAgent(
    command: CommandCapability,
    explicitAgentId?: string
  ): Promise<AgentDescriptor> {
    if (explicitAgentId) {
      const normalized = this.agentRegistry.normalizeAgentId(explicitAgentId);
      if (!normalized) {
        throw new ValidationError(`Unsupported coding agent '${explicitAgentId}'`);
      }

      const descriptor = this.agentRegistry.getDescriptor(normalized);
      if (!descriptor) {
        throw new ValidationError(`Coding agent '${explicitAgentId}' is not available`);
      }

      if (!descriptor.supportedCommands.has(command)) {
        if (normalized === 'claude') {
          throw new ValidationError(
            'Claude Code supports only the "on" and "off" commands. Use the native Claude CLI for add/remove operations.'
          );
        }
        throw new ValidationError(
          `Coding agent '${explicitAgentId}' does not support the '${command}' command`
        );
      }

      if (!descriptor.isConfigured() && normalized === 'claude') {
        throw new ValidationError(
          'Claude Code MCP settings were not detected. Open Claude and enable the Model Context Protocol first.'
        );
      }

      return descriptor;
    }

    const candidates = this.agentRegistry.getAgentsSupporting(command);

    if (candidates.length === 0) {
      const codexDescriptor = this.agentRegistry.getDescriptor('codex');
      if (codexDescriptor && codexDescriptor.supportedCommands.has(command)) {
        return codexDescriptor;
      }

      if (command === 'add' || command === 'remove') {
        throw new ValidationError(
          'No coding agents supporting this command are configured. Configure Codex or use the native Claude CLI for add/remove.'
        );
      }

      throw new ValidationError(
        'No coding agents detected. Configure Codex or Claude Code first.'
      );
    }

    if (candidates.length === 1) {
      return candidates[0];
    }

    const defaultAgentId = this.storageManager.getDefaultAgentId();
    if (defaultAgentId) {
      const defaultChoice = candidates.find((candidate) => candidate.id === defaultAgentId);
      if (defaultChoice) {
        return defaultChoice;
      }
    }

    return this.promptForAgentSelection(command, candidates);
  }

  private async promptForAgentSelection(
    command: CommandCapability,
    candidates: AgentDescriptor[]
  ): Promise<AgentDescriptor> {
    const defaultAgentId = this.storageManager.getDefaultAgentId();

    const choices = candidates.map((candidate) => ({
      name: candidate.id,
      message:
        candidate.label + (candidate.id === defaultAgentId ? ' (default)' : ''),
      value: candidate.id
    }));

    const message = `Select coding agent for '${command}'`;
    const selection = await this.promptSelect(message, choices, defaultAgentId);
    const descriptor = this.agentRegistry.getDescriptor(selection as CodingAgentId);

    if (!descriptor) {
      throw new ValidationError('Invalid coding agent selected');
    }

    return descriptor;
  }

  private async promptSelect(
    message: string,
    choices: Array<{ name: string; message: string; value: string }>,
    fallback?: string
  ): Promise<string> {
    try {
      const result = await prompt<{ selection: string }>({
        type: 'select',
        name: 'selection',
        message,
        choices,
        initial:
          fallback !== undefined
            ? Math.max(
                0,
                choices.findIndex((choice) => choice.value === fallback)
              )
            : 0
      });

      return result.selection;
    } catch (error: any) {
      if ((error && error === '') || error?.type === 'cancel') {
        throw new ValidationError('Operation cancelled.');
      }

      if (error?.message?.toLowerCase().includes('tty') || error?.isTtyError) {
        throw new ValidationError(
          'Interactive selection requires a TTY. Please specify the coding agent explicitly.'
        );
      }

      throw error;
    }
  }

  private printActiveServers(agent: AgentDescriptor): void {
    const servers = agent.configManager.listMCPServers();
    if (Object.keys(servers).length === 0) {
      console.log('No active MCP servers found.');
      return;
    }

    Object.entries(servers).forEach(([name, config]) => {
      const argsStr = config.args ? ` ${config.args.join(' ')}` : '';
      console.log(`  ${name}: ${config.command}${argsStr}`);
    });
  }

  private printSavedServers(agentId: CodingAgentId): void {
    const savedServers = this.storageManager.listSavedServers(agentId);
    if (Object.keys(savedServers).length === 0) {
      console.log('No saved MCP servers found.');
      return;
    }

    Object.values(savedServers).forEach((saved: SavedMCPServer) => {
      const argsStr = saved.args ? ` ${saved.args.join(' ')}` : '';
      console.log(
        `  ${saved.name}: ${saved.command}${argsStr} (saved: ${saved.savedAt})`
      );
    });
  }

  private describeError(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }
}
