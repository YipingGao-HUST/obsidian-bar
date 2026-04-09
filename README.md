# Obsidian Bar

A vault file tree view plugin for Obsidian.

## Features

- 🌲 **Tree View** - Browse your vault files in a hierarchical tree structure
- 📂 **Folder Navigation** - Expand/collapse folders to organize your view
- 📄 **Quick Open** - Click any file to open it directly in the editor
- 🔄 **Auto Refresh** - Tree updates automatically when files are modified
- ⚙️ **Settings** - Toggle hidden files and auto-refresh behavior

## Installation

1. Copy `manifest.json`, `src/main.js`, and `styles/main.css` to your Obsidian vault's `.obsidian/plugins/obsidian-bar/` folder
2. Enable the plugin in Obsidian Settings → Community Plugins

## Development

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Watch mode for development
npm run dev
```

## Usage

1. Click the **folder tree icon** in the left ribbon, or use the command palette (`Ctrl+P` / `Cmd+P`) and search for "Open Vault Tree"
2. Browse your vault in the tree view
3. Click any file to open it

## Settings

- **Show hidden files**: Toggle visibility of files starting with `.`
- **Auto refresh**: Automatically update tree when vault changes

## Project Structure

```
obsidian-bar/
├── src/
│   └── main.ts          # Main plugin code
├── styles/
│   └── main.css         # Tree view styles
├── manifest.json        # Obsidian plugin manifest
├── tsconfig.json        # TypeScript config
└── package.json         # NPM config
```
