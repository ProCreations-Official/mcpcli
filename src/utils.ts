import * as fs from 'fs';
import * as path from 'path';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

export function validateMCPName(name: string): void {
  if (!name || name.trim().length === 0) {
    throw new ValidationError('MCP name cannot be empty');
  }

  if (name.includes(' ')) {
    throw new ValidationError('MCP name cannot contain spaces');
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    throw new ValidationError('MCP name can only contain letters, numbers, underscores, and hyphens');
  }

  if (name.length > 64) {
    throw new ValidationError('MCP name cannot be longer than 64 characters');
  }
}

export function validateCommand(command: string): void {
  if (!command || command.trim().length === 0) {
    throw new ValidationError('Command cannot be empty');
  }

  if (command.includes('\n') || command.includes('\r')) {
    throw new ValidationError('Command cannot contain newline characters');
  }
}

export function validateArgs(args: string[]): void {
  if (!Array.isArray(args)) {
    throw new ValidationError('Arguments must be an array');
  }

  for (const arg of args) {
    if (typeof arg !== 'string') {
      throw new ValidationError('All arguments must be strings');
    }
    if (arg.includes('\n') || arg.includes('\r')) {
      throw new ValidationError('Arguments cannot contain newline characters');
    }
  }
}

export function ensureDirectoryExists(dirPath: string): void {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  } catch (error) {
    throw new ConfigurationError(`Failed to create directory '${dirPath}': ${error}`);
  }
}

export function isFileReadable(filePath: string): boolean {
  try {
    fs.accessSync(filePath, fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

export function isFileWritable(filePath: string): boolean {
  try {
    // Check if file exists and is writable
    if (fs.existsSync(filePath)) {
      fs.accessSync(filePath, fs.constants.W_OK);
      return true;
    }

    // Check if parent directory is writable
    const parentDir = path.dirname(filePath);
    fs.accessSync(parentDir, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export function logInfo(message: string): void {
  console.log(`ℹ ${message}`);
}

export function logSuccess(message: string): void {
  console.log(`✓ ${message}`);
}

export function logWarning(message: string): void {
  console.warn(`⚠ ${message}`);
}

export function logError(message: string): void {
  console.error(`✗ ${message}`);
}