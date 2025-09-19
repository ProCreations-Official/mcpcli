import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { CodingAgentId, MCPServerConfig } from './config';

export interface SavedMCPServer extends MCPServerConfig {
  agentId: CodingAgentId;
  name: string;
  savedAt: string;
}

export interface MCPStorage {
  savedServers: Partial<Record<CodingAgentId, Record<string, SavedMCPServer>>>;
  settings?: MCPSettings;
}

export interface MCPSettings {
  defaultAgentId?: CodingAgentId;
}

export class MCPStorageManager {
  private storagePath: string;

  constructor() {
    this.storagePath = path.join(os.homedir(), '.mcpcli', 'storage.json');
  }

  getStoragePath(): string {
    return this.storagePath;
  }

  storageExists(): boolean {
    return fs.existsSync(this.storagePath);
  }

  ensureStorageDirectory(): void {
    const storageDir = path.dirname(this.storagePath);
    if (!fs.existsSync(storageDir)) {
      fs.mkdirSync(storageDir, { recursive: true });
    }
  }

  readStorage(): MCPStorage {
    if (!this.storageExists()) {
      return { savedServers: {} };
    }

    try {
      const storageContent = fs.readFileSync(this.storagePath, 'utf8');
      const parsed = JSON.parse(storageContent) as MCPStorage;
      const storage = this.coerceStorageSchema(parsed);
      return storage;
    } catch (error) {
      throw new Error(`Failed to read storage file: ${error}`);
    }
  }

  writeStorage(storage: MCPStorage): void {
    try {
      this.ensureStorageDirectory();
      const jsonContent = JSON.stringify(storage, null, 2);
      fs.writeFileSync(this.storagePath, `${jsonContent}\n`, 'utf8');
    } catch (error) {
      throw new Error(`Failed to write storage file: ${error}`);
    }
  }

  saveMCPServer(agentId: CodingAgentId, name: string, serverConfig: MCPServerConfig): void {
    const storage = this.readStorage();
    const savedServer: SavedMCPServer = {
      agentId,
      name,
      command: serverConfig.command,
      args: serverConfig.args,
      env: serverConfig.env,
      savedAt: new Date().toISOString()
    };

    const agentBucket = this.ensureAgentBucket(storage, agentId);
    agentBucket[name] = savedServer;
    this.writeStorage(storage);
  }

  restoreMCPServer(agentId: CodingAgentId, name: string): MCPServerConfig | null {
    const storage = this.readStorage();
    const agentBucket = this.ensureAgentBucket(storage, agentId);
    const savedServer = agentBucket[name];

    if (!savedServer) {
      return null;
    }

    delete agentBucket[name];
    this.writeStorage(storage);

    return {
      command: savedServer.command,
      args: savedServer.args,
      env: savedServer.env
    };
  }

  hasSavedServer(agentId: CodingAgentId, name: string): boolean {
    const storage = this.readStorage();
    const agentBucket = this.ensureAgentBucket(storage, agentId);
    return !!agentBucket[name];
  }

  listSavedServers(agentId: CodingAgentId): Record<string, SavedMCPServer> {
    const storage = this.readStorage();
    return { ...this.ensureAgentBucket(storage, agentId) };
  }

  listAllSavedServers(): Partial<Record<CodingAgentId, Record<string, SavedMCPServer>>> {
    const storage = this.readStorage();
    return storage.savedServers;
  }

  removeSavedServer(agentId: CodingAgentId, name: string): boolean {
    const storage = this.readStorage();
    const agentBucket = this.ensureAgentBucket(storage, agentId);
    if (!agentBucket[name]) {
      return false;
    }

    delete agentBucket[name];
    this.writeStorage(storage);
    return true;
  }

  clearAllSavedServers(): void {
    this.writeStorage({ savedServers: {} });
  }

  getDefaultAgentId(): CodingAgentId | undefined {
    const storage = this.readStorage();
    return storage.settings?.defaultAgentId;
  }

  setDefaultAgentId(agentId?: CodingAgentId): void {
    const storage = this.readStorage();
    if (!storage.settings) {
      storage.settings = {};
    }

    if (agentId) {
      storage.settings.defaultAgentId = agentId;
    } else {
      delete storage.settings.defaultAgentId;
    }

    this.writeStorage(storage);
  }

  private ensureAgentBucket(
    storage: MCPStorage,
    agentId: CodingAgentId
  ): Record<string, SavedMCPServer> {
    if (!storage.savedServers) {
      storage.savedServers = {};
    }

    if (!storage.savedServers[agentId]) {
      storage.savedServers[agentId] = {};
    }

    return storage.savedServers[agentId] as Record<string, SavedMCPServer>;
  }

  private coerceStorageSchema(parsed: MCPStorage): MCPStorage {
    const storage: MCPStorage = {
      savedServers: parsed.savedServers || {},
      settings: parsed.settings
    };

    if (!storage.savedServers) {
      storage.savedServers = {};
    }

    const hasAgentBuckets =
      typeof storage.savedServers === 'object' &&
      (Object.prototype.hasOwnProperty.call(storage.savedServers, 'codex') ||
        Object.prototype.hasOwnProperty.call(storage.savedServers, 'claude'));

    if (!hasAgentBuckets) {
      const legacy = storage.savedServers as unknown as Record<string, SavedMCPServer>;
      storage.savedServers = {
        codex: Object.fromEntries(
          Object.entries(legacy || {}).map(([key, value]) => [
            key,
            {
              ...value,
              agentId: 'codex',
              name: value.name || key,
              savedAt: value.savedAt || new Date().toISOString()
            } as SavedMCPServer
          ])
        )
      };
    } else {
      (['codex', 'claude'] as CodingAgentId[]).forEach((agentId) => {
        const bucket = storage.savedServers?.[agentId];
        if (bucket) {
          Object.entries(bucket).forEach(([name, value]) => {
            value.agentId = agentId;
            value.name = value.name || name;
            value.savedAt = value.savedAt || new Date().toISOString();
          });
        }
      });
    }

    return storage;
  }
}
