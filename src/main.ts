import { App, Plugin, PluginSettingTab, Setting, View, WorkspaceLeaf, TFile, TFolder, TAbstractFile } from 'obsidian';

// ─── Settings ────────────────────────────────────────────────
interface VaultTreeSettings {
  showHiddenFiles: boolean;
  autoRefresh: boolean;
}

const DEFAULT_SETTINGS: VaultTreeSettings = {
  showHiddenFiles: false,
  autoRefresh: true,
};

// ─── View Type ────────────────────────────────────────────────
type ViewMode = 'tree' | 'recent';

// ─── Tree Node ────────────────────────────────────────────────
interface TreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  children: TreeNode[];
}

// ─── Vault Tree View ─────────────────────────────────────────
class VaultTreeView extends View {
  private settings: VaultTreeSettings;
  private treeContainer: HTMLElement | null = null;
  private viewMode: ViewMode = 'tree';

  constructor(app: App, leaf: WorkspaceLeaf, settings: VaultTreeSettings) {
    super(leaf);
    this.settings = settings;
  }

  getViewType(): string {
    return 'vault-tree-view';
  }

  getDisplayText(): string {
    return 'Vault Tree';
  }

  async onOpen(): Promise<void> {
    this.render();
  }

  async onClose(): Promise<void> {
    // Cleanup
  }

  refresh(): void {
    this.render();
  }

  private render(): void {
    const container = this.containerEl;
    container.empty();
    container.addClass('vault-tree-container');

    // Header with tabs
    const header = container.createDiv('vault-tree-header');
    
    const title = header.createSpan('vault-tree-title');
    title.setText('📁 Vault Tree');

    // Tab buttons
    const tabs = header.createDiv('vault-tree-tabs');
    const treeTab = tabs.createEl('button', { cls: 'vault-tree-tab' + (this.viewMode === 'tree' ? ' active' : '') });
    treeTab.setText('🌲 树状');
    treeTab.onClickEvent(() => {
      this.viewMode = 'tree';
      this.render();
    });

    const recentTab = tabs.createEl('button', { cls: 'vault-tree-tab' + (this.viewMode === 'recent' ? ' active' : '') });
    recentTab.setText('📝 最近修改');
    recentTab.onClickEvent(() => {
      this.viewMode = 'recent';
      this.render();
    });

    // Refresh button
    const refreshBtn = header.createEl('button', {
      text: '🔄',
      cls: 'vault-tree-refresh-btn'
    });
    refreshBtn.onClickEvent(() => this.refresh());

    // Content area
    const content = container.createDiv('vault-tree-content');

    if (this.viewMode === 'tree') {
      this.renderTreeView(content);
    } else {
      this.renderRecentView(content);
    }
  }

  private renderTreeView(container: HTMLElement): void {
    this.treeContainer = container;
    
    const vault = this.app.vault;
    const files = vault.getAllLoadedFiles();
    const rootNodes = this.buildTree(files);

    if (this.treeContainer) {
      rootNodes.forEach(node => {
        this.renderNode(node, this.treeContainer!);
      });

      if (rootNodes.length === 0) {
        const emptyEl = this.treeContainer.createDiv('vault-tree-empty');
        emptyEl.setText('No files found');
      }
    }
  }

  private renderRecentView(container: HTMLElement): void {
    const vault = this.app.vault;
    const files = vault.getAllLoadedFiles().filter(f => f instanceof TFile) as TFile[];

    // Filter hidden files
    const filtered = this.settings.showHiddenFiles
      ? files
      : files.filter(f => !f.name.startsWith('.'));

    // Sort by modification time (newest first)
    filtered.sort((a, b) => b.stat.mtime - a.stat.mtime);

    // Create file list
    const list = container.createDiv('vault-recent-list');
    
    if (filtered.length === 0) {
      const emptyEl = list.createDiv('vault-tree-empty');
      emptyEl.setText('No files found');
      return;
    }

    filtered.forEach((file, index) => {
      const item = list.createDiv('vault-recent-item');
      item.style.paddingLeft = '8px';
      item.style.paddingRight = '8px';

      // Index/rank
      const rank = item.createSpan('vault-recent-rank');
      rank.setText(`#${index + 1}`);
      rank.style.color = 'var(--text-muted)';
      rank.style.marginRight = '12px';
      rank.style.minWidth = '30px';
      rank.style.display = 'inline-block';

      // File icon
      const icon = item.createSpan('vault-recent-icon');
      icon.setText('📄 ');
      icon.style.marginRight = '6px';

      // File name
      const nameEl = item.createEl('span', 'vault-recent-name');
      nameEl.setText(file.name);
      nameEl.style.cursor = 'pointer';
      nameEl.style.color = 'var(--text-normal)';
      nameEl.onClickEvent(() => {
        this.app.workspace.getLeaf(true).openFile(file);
      });

      // Path (muted)
      const pathEl = item.createEl('span', 'vault-recent-path');
      pathEl.setText(this.getParentPath(file.path));
      pathEl.style.color = 'var(--text-muted)';
      pathEl.style.fontSize = '12px';
      pathEl.style.marginLeft = '8px';

      // Time
      const timeEl = item.createEl('span', 'vault-recent-time');
      timeEl.setText(this.formatTime(file.stat.mtime));
      timeEl.style.color = 'var(--text-muted)';
      timeEl.style.fontSize = '12px';
      timeEl.style.marginLeft = 'auto';
      timeEl.style.flexShrink = '0';
    });
  }

  private getParentPath(filePath: string): string {
    const parts = filePath.split('/');
    if (parts.length <= 1) return '';
    parts.pop();
    return parts.join('/') + '/';
  }

  private formatTime(timestamp: number): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes} 分钟前`;
    if (hours < 24) return `${hours} 小时前`;
    if (days < 7) return `${days} 天前`;
    
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  }

  private buildTree(files: TAbstractFile[]): TreeNode[] {
    const root: TreeNode[] = [];
    const folders: Map<string, TreeNode> = new Map();

    const filtered = this.settings.showHiddenFiles
      ? files
      : files.filter(f => !f.name.startsWith('.'));

    filtered.sort((a, b) => {
      const aIsFolder = a instanceof TFolder;
      const bIsFolder = b instanceof TFolder;
      if (aIsFolder !== bIsFolder) return aIsFolder ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    for (const file of filtered) {
      const pathParts = file.path.split('/');
      const fileName = pathParts[pathParts.length - 1];
      const isFolder = file instanceof TFolder;

      const node: TreeNode = {
        name: fileName,
        path: file.path,
        isFolder: isFolder,
        children: [],
      };

      if (pathParts.length === 1) {
        root.push(node);
        if (isFolder) {
          folders.set(file.path, node);
        }
      } else {
        const parentPath = pathParts.slice(0, -1).join('/');
        const parent = folders.get(parentPath);
        if (parent) {
          parent.children.push(node);
          if (isFolder) {
            folders.set(file.path, node);
          }
        } else {
          root.push(node);
        }
      }
    }

    return root;
  }

  private renderNode(node: TreeNode, container: HTMLElement, depth: number = 0): void {
    const itemEl = container.createDiv('vault-tree-item');
    itemEl.style.paddingLeft = `${depth * 16 + 8}px`;

    const icon = itemEl.createSpan('vault-tree-icon');
    icon.setText(node.isFolder ? '📂 ' : '📄 ');

    const nameEl = itemEl.createSpan('vault-tree-name');
    nameEl.setText(node.name);

    if (!node.isFolder) {
      nameEl.addClass('vault-tree-file');
      nameEl.onClickEvent(() => {
        const file = this.app.vault.getAbstractFileByPath(node.path);
        if (file instanceof TFile) {
          this.app.workspace.getLeaf(true).openFile(file);
        }
      });
    } else {
      nameEl.addClass('vault-tree-folder');
    }

    if (node.isFolder && node.children.length > 0) {
      const childContainer = container.createDiv('vault-tree-children');
      node.children.forEach(child => this.renderNode(child, childContainer, depth + 1));
    }
  }
}

// ─── Settings Tab ─────────────────────────────────────────────
class VaultTreeSettingTab extends PluginSettingTab {
  plugin: VaultTreePlugin;

  constructor(app: App, plugin: VaultTreePlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl('h2', { text: 'Vault Tree Settings' });

    new Setting(containerEl)
      .setName('Show hidden files')
      .setDesc('Display files starting with .')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.showHiddenFiles)
        .onChange(async (value) => {
          this.plugin.settings.showHiddenFiles = value;
          await this.plugin.saveSettings();
          this.plugin.refreshAllViews();
        }));

    new Setting(containerEl)
      .setName('Auto refresh')
      .setDesc('Automatically refresh tree when vault changes')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.autoRefresh)
        .onChange(async (value) => {
          this.plugin.settings.autoRefresh = value;
          await this.plugin.saveSettings();
        }));
  }
}

// ─── Main Plugin ──────────────────────────────────────────────
export default class VaultTreePlugin extends Plugin {
  settings!: VaultTreeSettings;
  private view: VaultTreeView | null = null;

  async onload(): Promise<void> {
    console.log('Vault Tree plugin loading...');

    await this.loadSettings();

    this.registerView(
      'vault-tree-view',
      (leaf) => {
        this.view = new VaultTreeView(this.app, leaf, this.settings);
        return this.view;
      }
    );

    this.addRibbonIcon('folder-tree', 'Open Vault Tree', () => {
      this.activateView();
    });

    this.addCommand({
      id: 'open-vault-tree',
      name: 'Open Vault Tree',
      callback: () => {
        this.activateView();
      },
    });

    this.addSettingTab(new VaultTreeSettingTab(this.app, this));

    if (this.settings.autoRefresh) {
      this.registerEvent(
        this.app.vault.on('modify', () => this.refreshAllViews())
      );
      this.registerEvent(
        this.app.vault.on('create', () => this.refreshAllViews())
      );
      this.registerEvent(
        this.app.vault.on('delete', () => this.refreshAllViews())
      );
      this.registerEvent(
        this.app.vault.on('rename', () => this.refreshAllViews())
      );
    }

    console.log('Vault Tree plugin loaded');
  }

  onunload(): void {
    console.log('Vault Tree plugin unloading...');
  }

  async activateView(): Promise<void> {
    const { workspace } = this.app;

    let leaf = workspace.getLeavesOfType('vault-tree-view')[0];

    if (!leaf) {
      leaf = workspace.getLeaf('split');
      await leaf.setViewState({
        type: 'vault-tree-view',
        active: true,
      });
    }

    workspace.revealLeaf(leaf);
  }

  refreshAllViews(): void {
    if (this.view) {
      this.view.refresh();
    }
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
