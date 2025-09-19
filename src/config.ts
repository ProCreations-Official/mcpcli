import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as TOML from '@iarna/toml';

export interface MCPServerConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

export type CodingAgentId = 'codex' | 'claude';

export interface AgentConfigManager {
  readonly agentId: CodingAgentId;
  readonly agentLabel: string;
  getConfigPath(): string;
  configExists(): boolean;
  isConfigured(): boolean;
  ensureConfigDirectory(): void;
  getMCPServer(name: string): MCPServerConfig | null;
  addMCPServer(name: string, serverConfig: MCPServerConfig): void;
  removeMCPServer(name: string): MCPServerConfig | null;
  listMCPServers(): Record<string, MCPServerConfig>;
  hasMCPServer(name: string): boolean;
}

export interface CodexConfig {
  mcp_servers?: Record<string, MCPServerConfig>;
  [key: string]: any;
}

export class CodexConfigManager implements AgentConfigManager {
  readonly agentId: CodingAgentId = 'codex';
  readonly agentLabel = 'OpenAI Codex';
  private configPath: string;

  constructor() {
    this.configPath = path.join(os.homedir(), '.codex', 'config.toml');
  }

  getConfigPath(): string {
    return this.configPath;
  }

  configExists(): boolean {
    return fs.existsSync(this.configPath);
  }

  isConfigured(): boolean {
    return this.configExists();
  }

  ensureConfigDirectory(): void {
    const configDir = path.dirname(this.configPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
  }

  readConfig(): CodexConfig {
    if (!this.configExists()) {
      return { mcp_servers: {} };
    }

    try {
      const configContent = fs.readFileSync(this.configPath, 'utf8');
      const config = TOML.parse(configContent) as CodexConfig;

      // Ensure mcp_servers section exists
      if (!config.mcp_servers) {
        config.mcp_servers = {};
      }

      return config;
    } catch (error) {
      throw new Error(`Failed to read config file: ${error}`);
    }
  }

  writeConfig(config: CodexConfig): void {
    try {
      this.ensureConfigDirectory();
      const tomlContent = TOML.stringify(config);
      fs.writeFileSync(this.configPath, tomlContent, 'utf8');
    } catch (error) {
      throw new Error(`Failed to write config file: ${error}`);
    }
  }

  getMCPServer(name: string): MCPServerConfig | null {
    const config = this.readConfig();
    return config.mcp_servers?.[name] || null;
  }

  addMCPServer(name: string, serverConfig: MCPServerConfig): void {
    const config = this.readConfig();
    if (!config.mcp_servers) {
      config.mcp_servers = {};
    }
    config.mcp_servers[name] = serverConfig;
    this.writeConfig(config);
  }

  removeMCPServer(name: string): MCPServerConfig | null {
    const config = this.readConfig();
    if (!config.mcp_servers || !config.mcp_servers[name]) {
      return null;
    }

    const removedServer = config.mcp_servers[name];
    delete config.mcp_servers[name];
    this.writeConfig(config);
    return removedServer;
  }

  listMCPServers(): Record<string, MCPServerConfig> {
    const config = this.readConfig();
    return config.mcp_servers || {};
  }

  hasMCPServer(name: string): boolean {
    const config = this.readConfig();
    return !!(config.mcp_servers && config.mcp_servers[name]);
  }
}

interface ClaudeDesktopConfig {
  mcpServers?: Record<string, MCPServerConfig>;
  [key: string]: unknown;
}

export class ClaudeConfigManager implements AgentConfigManager {
  readonly agentId: CodingAgentId = 'claude';
  readonly agentLabel = 'Claude Code';
  private configPath: string;

  constructor(customPath?: string) {
    this.configPath = customPath || ClaudeConfigManager.resolveDefaultConfigPath();
  }

  private static resolveDefaultConfigPath(): string {
    const platform = os.platform();

    if (platform === 'darwin') {
      return path.join(os.homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
    }

    if (platform === 'win32') {
      const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
      return path.join(appData, 'Claude', 'claude_desktop_config.json');
    }

    return path.join(os.homedir(), '.config', 'Claude', 'claude_desktop_config.json');
  }

  getConfigPath(): string {
    return this.configPath;
  }

  configExists(): boolean {
    return fs.existsSync(this.configPath);
  }

  isConfigured(): boolean {
    if (!this.configExists()) {
      return false;
    }

    try {
      const config = this.readConfig();
      return typeof config.mcpServers === 'object';
    } catch {
      return false;
    }
  }

  ensureConfigDirectory(): void {
    const configDir = path.dirname(this.configPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
  }

  readConfig(): ClaudeDesktopConfig {
    if (!this.configExists()) {
      return { mcpServers: {} };
    }

    try {
      const configContent = fs.readFileSync(this.configPath, 'utf8');
      const parsed = JSON.parse(configContent) as ClaudeDesktopConfig;

      if (!parsed.mcpServers) {
        parsed.mcpServers = {};
      }

      return parsed;
    } catch (error) {
      throw new Error(`Failed to read Claude configuration file: ${error}`);
    }
  }

  writeConfig(config: ClaudeDesktopConfig): void {
    try {
      this.ensureConfigDirectory();
      const jsonContent = JSON.stringify(config, null, 2);
      fs.writeFileSync(this.configPath, `${jsonContent}\n`, 'utf8');
    } catch (error) {
      throw new Error(`Failed to write Claude configuration file: ${error}`);
    }
  }

  getMCPServer(name: string): MCPServerConfig | null {
    const config = this.readConfig();
    return config.mcpServers?.[name] || null;
  }

  addMCPServer(name: string, serverConfig: MCPServerConfig): void {
    const config = this.readConfig();
    if (!config.mcpServers) {
      config.mcpServers = {};
    }
    config.mcpServers[name] = serverConfig;
    this.writeConfig(config);
  }

  removeMCPServer(name: string): MCPServerConfig | null {
    const config = this.readConfig();
    if (!config.mcpServers || !config.mcpServers[name]) {
      return null;
    }

    const removedServer = config.mcpServers[name];
    delete config.mcpServers[name];
    this.writeConfig(config);
    return removedServer;
  }

  listMCPServers(): Record<string, MCPServerConfig> {
    const config = this.readConfig();
    return config.mcpServers || {};
  }

  hasMCPServer(name: string): boolean {
    const config = this.readConfig();
    return !!(config.mcpServers && config.mcpServers[name]);
  }
}
