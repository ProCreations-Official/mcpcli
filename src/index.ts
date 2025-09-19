#!/usr/bin/env node

import { Command } from 'commander';
import { MCPCommands } from './commands';
import { formatError } from './utils';

const program = new Command();
const mcpCommands = new MCPCommands();

program
  .name('mcpcli')
  .description('CLI tool to manage MCP configurations for Codex CLI')
  .version('1.0.0');

// mcpcli off [codex] {mcpName}
program
  .command('off')
  .description('Turn off an MCP server (saves configuration for restoration)')
  .argument('<mcpName-or-coding-agent>', 'MCP server name or coding agent')
  .argument('[mcpName]', 'MCP server name (if coding agent specified)')
  .action(async (firstArg: string, secondArg?: string) => {
    try {
      await mcpCommands.offCommand(firstArg, secondArg);
    } catch (error) {
      console.error(`Error: ${formatError(error)}`);
      process.exit(1);
    }
  });

// mcpcli on [codex] {mcpName}
program
  .command('on')
  .description('Turn on an MCP server (restores saved configuration)')
  .argument('<mcpName-or-coding-agent>', 'MCP server name or coding agent')
  .argument('[mcpName]', 'MCP server name (if coding agent specified)')
  .action(async (firstArg: string, secondArg?: string) => {
    try {
      await mcpCommands.onCommand(firstArg, secondArg);
    } catch (error) {
      console.error(`Error: ${formatError(error)}`);
      process.exit(1);
    }
  });

// mcpcli remove [codex] {mcpName}
program
  .command('remove')
  .description('Permanently remove an MCP server (no backup)')
  .argument('<mcpName-or-coding-agent>', 'MCP server name or coding agent')
  .argument('[mcpName]', 'MCP server name (if coding agent specified)')
  .action(async (firstArg: string, secondArg?: string) => {
    try {
      await mcpCommands.removeCommand(firstArg, secondArg);
    } catch (error) {
      console.error(`Error: ${formatError(error)}`);
      process.exit(1);
    }
  });

// mcpcli add [codex] {mcpName} {command} {args...}
program
  .command('add')
  .description('Add a new MCP server to configuration')
  .argument('<mcpName-or-coding-agent>', 'MCP server name or coding agent')
  .argument('<mcpName-or-command>', 'MCP server name or command')
  .argument('[command-or-args...]', 'Command and arguments')
  .action(async (firstArg: string, secondArg: string, restArgsRaw: string | string[]) => {
    try {
      await mcpCommands.addCommand(firstArg, secondArg, restArgsRaw);
    } catch (error) {
      console.error(`Error: ${formatError(error)}`);
      process.exit(1);
    }
  });

// mcpcli list
program
  .command('list')
  .description('List all MCP servers (active and saved)')
  .action(async () => {
    try {
      await mcpCommands.listCommand();
    } catch (error) {
      console.error(`Error: ${formatError(error)}`);
      process.exit(1);
    }
  });

// mcpcli status
program
  .command('status')
  .description('Show MCPCLI configuration status')
  .action(async () => {
    try {
      await mcpCommands.statusCommand();
    } catch (error) {
      console.error(`Error: ${formatError(error)}`);
      process.exit(1);
    }
  });

// mcpcli settings
program
  .command('settings')
  .description('Adjust MCPCLI settings and defaults')
  .action(async () => {
    try {
      await mcpCommands.settingsCommand();
    } catch (error) {
      console.error(`Error: ${formatError(error)}`);
      process.exit(1);
    }
  });

// Parse command line arguments
program.parse();
