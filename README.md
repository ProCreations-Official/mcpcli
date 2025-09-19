# MCPCLI

A TypeScript CLI tool for managing MCP (Model Context Protocol) configurations for OpenAI Codex CLI.

## Features

- **Turn off** MCP servers (temporarily disable while saving configuration for restoration)
- **Turn on** MCP servers (restore previously saved configurations)
- **Add** new MCP servers to Codex configuration
- **Remove** MCP servers permanently (without backup)
- **List** all MCP servers (both active and saved)
- **Status** command to check configuration file locations and states

## Installation

### Quick Install (Recommended)

**One-liner install:**
```bash
git clone <repository-url> && cd mcpcli && ./install.sh
```

**Or step by step:**
1. Clone or download this project
2. Run the installation script:
   ```bash
   ./install.sh
   ```

This will automatically install dependencies, build the project, and make `mcpcli` available globally in your terminal.

### Manual Installation

1. Clone or download this project
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the project:
   ```bash
   npm run build
   ```
4. Link globally:
   ```bash
   npm link
   ```

### Uninstallation

To remove mcpcli from your system:
```bash
./uninstall.sh
```

## Usage

### Basic Commands

Commands can be used with or without specifying the coding agent. If not specified, `codex` is used by default.

#### Turn off an MCP server (saves for restoration)
```bash
mcpcli off <mcpName>
# or
mcpcli off codex <mcpName>
```
Removes the MCP server from Codex configuration but saves it locally for restoration later.

#### Turn on an MCP server (restore saved configuration)
```bash
mcpcli on <mcpName>
# or
mcpcli on codex <mcpName>
```
Restores a previously saved MCP server back to Codex configuration.

#### Add a new MCP server
```bash
mcpcli add <mcpName> <command> [args...]
# or
mcpcli add codex <mcpName> <command> [args...]
```
Examples:
```bash
mcpcli add playwright npx "@playwright/mcp@latest"
mcpcli add brightdata npx "-y" "@brightdata/mcp"
mcpcli add context7 npx "-y" "@upstash/context7-mcp" "--api-key" "your-key"
```

#### Remove an MCP server permanently
```bash
mcpcli remove <mcpName>
# or
mcpcli remove codex <mcpName>
```
Permanently removes the MCP server from both Codex configuration and saved storage.

#### List all MCP servers
```bash
mcpcli list
```
Shows both active (in Codex config) and saved (temporarily disabled) MCP servers.

#### Check status
```bash
mcpcli status
```
Shows configuration file paths, existence status, and server counts.

### Examples

```bash
# Add a new MCP server (short form)
mcpcli add sita npx "-y" "mcp-remote" "http://localhost:3000/api/mcp"

# Turn it off temporarily (saves configuration)
mcpcli off sita

# List servers (will show sita as saved)
mcpcli list

# Turn it back on (restores configuration)
mcpcli on sita

# Remove it permanently
mcpcli remove sita

# Using explicit coding agent (equivalent to above)
mcpcli add codex sita npx "-y" "mcp-remote" "http://localhost:3000/api/mcp"
mcpcli off codex sita
mcpcli on codex sita
mcpcli remove codex sita
```

## Configuration Files

- **Codex Config**: `~/.codex/config.toml` - Main Codex CLI configuration
- **MCPCLI Storage**: `~/.mcpcli/storage.json` - Local storage for temporarily disabled MCP servers

## Error Handling

The CLI includes comprehensive validation:
- MCP names must contain only letters, numbers, underscores, and hyphens
- Commands cannot be empty or contain newlines
- Proper error messages for common issues

## Development

```bash
# Development mode with hot reload
npm run dev

# Build for production
npm run build

# Clean build directory
npm run clean
```

## License

MIT