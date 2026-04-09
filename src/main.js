"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const obsidian_1 = require("obsidian");
const DEFAULT_SETTINGS = {
    showHiddenFiles: false,
    autoRefresh: true,
};
// ─── Vault Tree View ─────────────────────────────────────────
class VaultTreeView extends obsidian_1.View {
    constructor(app, leaf, settings) {
        super(leaf);
        this.treeContainer = null;
        this.viewMode = 'tree';
        this.settings = settings;
    }
    getViewType() {
        return 'vault-tree-view';
    }
    getDisplayText() {
        return 'Vault Tree';
    }
    async onOpen() {
        this.render();
    }
    async onClose() {
        // Cleanup
    }
    refresh() {
        this.render();
    }
    render() {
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
        }
        else {
            this.renderRecentView(content);
        }
    }
    renderTreeView(container) {
        this.treeContainer = container;
        const vault = this.app.vault;
        const files = vault.getAllLoadedFiles();
        const rootNodes = this.buildTree(files);
        if (this.treeContainer) {
            rootNodes.forEach(node => {
                this.renderNode(node, this.treeContainer);
            });
            if (rootNodes.length === 0) {
                const emptyEl = this.treeContainer.createDiv('vault-tree-empty');
                emptyEl.setText('No files found');
            }
        }
    }
    renderRecentView(container) {
        const vault = this.app.vault;
        const files = vault.getAllLoadedFiles().filter(f => f instanceof obsidian_1.TFile);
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
    getParentPath(filePath) {
        const parts = filePath.split('/');
        if (parts.length <= 1)
            return '';
        parts.pop();
        return parts.join('/') + '/';
    }
    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        if (minutes < 1)
            return '刚刚';
        if (minutes < 60)
            return `${minutes} 分钟前`;
        if (hours < 24)
            return `${hours} 小时前`;
        if (days < 7)
            return `${days} 天前`;
        return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
    }
    buildTree(files) {
        const root = [];
        const folders = new Map();
        const filtered = this.settings.showHiddenFiles
            ? files
            : files.filter(f => !f.name.startsWith('.'));
        filtered.sort((a, b) => {
            const aIsFolder = a instanceof obsidian_1.TFolder;
            const bIsFolder = b instanceof obsidian_1.TFolder;
            if (aIsFolder !== bIsFolder)
                return aIsFolder ? -1 : 1;
            return a.name.localeCompare(b.name);
        });
        for (const file of filtered) {
            const pathParts = file.path.split('/');
            const fileName = pathParts[pathParts.length - 1];
            const isFolder = file instanceof obsidian_1.TFolder;
            const node = {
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
            }
            else {
                const parentPath = pathParts.slice(0, -1).join('/');
                const parent = folders.get(parentPath);
                if (parent) {
                    parent.children.push(node);
                    if (isFolder) {
                        folders.set(file.path, node);
                    }
                }
                else {
                    root.push(node);
                }
            }
        }
        return root;
    }
    renderNode(node, container, depth = 0) {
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
                if (file instanceof obsidian_1.TFile) {
                    this.app.workspace.getLeaf(true).openFile(file);
                }
            });
        }
        else {
            nameEl.addClass('vault-tree-folder');
        }
        if (node.isFolder && node.children.length > 0) {
            const childContainer = container.createDiv('vault-tree-children');
            node.children.forEach(child => this.renderNode(child, childContainer, depth + 1));
        }
    }
}
// ─── Settings Tab ─────────────────────────────────────────────
class VaultTreeSettingTab extends obsidian_1.PluginSettingTab {
    constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
    }
    display() {
        const { containerEl } = this;
        containerEl.empty();
        containerEl.createEl('h2', { text: 'Vault Tree Settings' });
        new obsidian_1.Setting(containerEl)
            .setName('Show hidden files')
            .setDesc('Display files starting with .')
            .addToggle(toggle => toggle
            .setValue(this.plugin.settings.showHiddenFiles)
            .onChange(async (value) => {
            this.plugin.settings.showHiddenFiles = value;
            await this.plugin.saveSettings();
            this.plugin.refreshAllViews();
        }));
        new obsidian_1.Setting(containerEl)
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
class VaultTreePlugin extends obsidian_1.Plugin {
    constructor() {
        super(...arguments);
        this.view = null;
    }
    async onload() {
        console.log('Vault Tree plugin loading...');
        await this.loadSettings();
        this.registerView('vault-tree-view', (leaf) => {
            this.view = new VaultTreeView(this.app, leaf, this.settings);
            return this.view;
        });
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
            this.registerEvent(this.app.vault.on('modify', () => this.refreshAllViews()));
            this.registerEvent(this.app.vault.on('create', () => this.refreshAllViews()));
            this.registerEvent(this.app.vault.on('delete', () => this.refreshAllViews()));
            this.registerEvent(this.app.vault.on('rename', () => this.refreshAllViews()));
        }
        console.log('Vault Tree plugin loaded');
    }
    onunload() {
        console.log('Vault Tree plugin unloading...');
    }
    async activateView() {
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
    refreshAllViews() {
        if (this.view) {
            this.view.refresh();
        }
    }
    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }
    async saveSettings() {
        await this.saveData(this.settings);
    }
}
exports.default = VaultTreePlugin;
//# sourceMappingURL=main.js.map