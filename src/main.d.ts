import { Plugin } from 'obsidian';
interface VaultTreeSettings {
    showHiddenFiles: boolean;
    autoRefresh: boolean;
}
export default class VaultTreePlugin extends Plugin {
    settings: VaultTreeSettings;
    private view;
    onload(): Promise<void>;
    onunload(): void;
    activateView(): Promise<void>;
    refreshAllViews(): void;
    loadSettings(): Promise<void>;
    saveSettings(): Promise<void>;
}
export {};
//# sourceMappingURL=main.d.ts.map