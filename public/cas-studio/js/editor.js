window.StudioEditor = {
    projectFiles: {
        "testbench.sv": `module tb_counter;
    logic clk;
    logic rst_n;
    logic [3:0] d;
    logic [3:0] q;

    counter u_dut (.clk(clk), .rst_n(rst_n), .d(d), .q(q));

    initial begin
        clk = 0; rst_n = 0; d = 4'd2;
        #5 rst_n = 1;
        #5 clk = 1; #5 clk = 0;
        #5 clk = 1; #5 clk = 0;
        #5 $finish;
    end
endmodule`,
        "design.sv": `module counter (
    input  logic       clk,
    input  logic       rst_n,
    input  logic [3:0] d,
    output logic [3:0] q
);

always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
        q <= 0;
    end else begin
        q <= q + d;
    end
end
endmodule`
    },

    layout: {
        type: 'pane',
        id: 'pane-1',
        tabs: ['testbench.sv', 'design.sv'],
        activeTab: 'testbench.sv',
        flex: 1
    },
    nextPaneId: 2,
    focusedPaneId: 'pane-1',
    pendingImportPaneId: 'pane-1',
    editors: {},        // paneId -> monaco editor instance
    decorations: {},    // paneId -> decoration ids
    dragState: null,    // { type: 'tab', fname, sourcePaneId }
    monacoReady: false,

    get activeTbFile() {
        return this.getActiveEntryFile();
    },
    set activeTbFile(v) {
        if (v && this.projectFiles[v] !== undefined) {
            this.openFileInPane(v, this.focusedPaneId);
        }
    },
    get activeRtlFile() {
        const p = this.findPane(this.layout, this.focusedPaneId);
        return (p && p.activeTab) || Object.keys(this.projectFiles)[0] || 'design.sv';
    },

    getActiveEntryFile() {
        const focused = this.findPane(this.layout, this.focusedPaneId);
        if (focused && focused.activeTab && (focused.activeTab.startsWith('tb_') || focused.activeTab.startsWith('testbench'))) {
            return focused.activeTab;
        }
        if (this.projectFiles['testbench.sv'] !== undefined) return 'testbench.sv';
        for (const k of Object.keys(this.projectFiles)) {
            if (k.startsWith('tb_') || k.startsWith('testbench')) return k;
        }
        return (focused && focused.activeTab) || Object.keys(this.projectFiles)[0] || 'testbench.sv';
    },

    init() {
        const fileInp = document.getElementById('import-files-input');
        if (fileInp) {
            fileInp.addEventListener('change', async (e) => {
                await this.importFileList(e.target.files, this.pendingImportPaneId || this.focusedPaneId, 'center');
                fileInp.value = '';
            });
        }

        require.config({ paths: { 'vs': 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' } });
        require(['vs/editor/editor.main'], () => {
            monaco.editor.defineTheme('cas-dark', {
                base: 'vs-dark',
                inherit: true,
                rules: [
                    { token: 'keyword', foreground: '569cd6', fontStyle: 'bold' },
                    { token: 'identifier', foreground: '9cdcfe' },
                    { token: 'number', foreground: 'b5cea8' },
                    { token: 'string', foreground: 'ce9178' },
                    { token: 'comment', foreground: '6a9955', fontStyle: 'italic' }
                ],
                colors: {
                    'editor.background': '#0b0d10',
                    'editor.lineHighlightBackground': '#141820',
                    'editorCursor.foreground': '#ef232a'
                }
            });

            this.monacoReady = true;
            this.renderLayout();
        });
    },

    syncAllEditors() {
        for (const paneId of Object.keys(this.editors)) {
            const pane = this.findPane(this.layout, paneId);
            const ed = this.editors[paneId];
            if (pane && pane.activeTab && ed) {
                this.projectFiles[pane.activeTab] = ed.getValue();
            }
        }
    },

    findPane(node, paneId) {
        if (!node) return null;
        if (node.type === 'pane') return node.id === paneId ? node : null;
        for (const child of node.children) {
            const found = this.findPane(child, paneId);
            if (found) return found;
        }
        return null;
    },

    findFirstPane(node) {
        if (!node) return null;
        if (node.type === 'pane') return node;
        for (const child of node.children) {
            const found = this.findFirstPane(child);
            if (found) return found;
        }
        return null;
    },

    collectAllPanes(node, out = []) {
        if (!node) return out;
        if (node.type === 'pane') out.push(node);
        else node.children.forEach(c => this.collectAllPanes(c, out));
        return out;
    },

    disposeAllEditors() {
        for (const id of Object.keys(this.editors)) {
            try { this.editors[id].dispose(); } catch (_) {}
        }
        this.editors = {};
        this.decorations = {};
    },

    renderLayout() {
        const wrapper = document.getElementById('editors-wrapper');
        if (!wrapper) return;

        this.syncAllEditors();
        this.disposeAllEditors();
        wrapper.innerHTML = '';

        if (!this.findPane(this.layout, this.focusedPaneId)) {
            const first = this.findFirstPane(this.layout);
            this.focusedPaneId = first ? first.id : null;
        }

        const domNode = this.buildNodeDOM(this.layout);
        if (domNode) wrapper.appendChild(domNode);
        this.relayout();
    },

    buildNodeDOM(node) {
        if (!node) return null;
        if (node.type === 'split') {
            const container = document.createElement('div');
            container.className = `editor-split-container ${node.dir}`;
            container.style.flex = String(node.flex || 1);

            const elA = this.buildNodeDOM(node.children[0]);
            const divider = document.createElement('div');
            divider.className = `split-divider ${node.dir}`;
            const elB = this.buildNodeDOM(node.children[1]);

            this.attachSplitDivider(divider, container, node.dir, elA, elB, node.children[0], node.children[1]);

            container.appendChild(elA);
            container.appendChild(divider);
            container.appendChild(elB);
            return container;
        }

        // Pane node
        const col = document.createElement('div');
        col.className = 'editor-column' + (node.id === this.focusedPaneId ? ' focused-pane' : '');
        col.dataset.paneId = node.id;
        col.style.flex = String(node.flex || 1);

        const headerBar = document.createElement('div');
        headerBar.className = 'editor-header-bar';

        const tabsList = document.createElement('div');
        tabsList.className = 'file-tabs-container';

        node.tabs.forEach((fname) => {
            if (this.projectFiles[fname] === undefined) return;
            const tab = document.createElement('div');
            tab.className = 'editor-tab' + (fname === node.activeTab ? ' active' : '');
            tab.draggable = true;

            tab.addEventListener('dragstart', (e) => {
                this.dragState = { type: 'tab', fname, sourcePaneId: node.id };
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', fname);
            });
            tab.addEventListener('dragend', () => {
                this.dragState = null;
                this.clearAllDropPreviews();
            });

            const titleSpan = document.createElement('span');
            titleSpan.textContent = fname;
            titleSpan.onclick = () => this.switchTabInPane(node.id, fname);
            tab.appendChild(titleSpan);

            const closeBtn = document.createElement('span');
            closeBtn.className = 'tab-close-btn';
            closeBtn.textContent = '×';
            closeBtn.title = 'Close tab';
            closeBtn.onclick = (e) => {
                e.stopPropagation();
                this.closeTabInPane(node.id, fname);
            };
            tab.appendChild(closeBtn);

            tabsList.appendChild(tab);
        });

        const actionsWrap = document.createElement('div');
        actionsWrap.style.display = 'flex';
        actionsWrap.style.alignItems = 'center';
        actionsWrap.style.flexShrink = '0';

        const addBtn = document.createElement('button');
        addBtn.className = 'btn-add-tab';
        addBtn.textContent = '+';
        addBtn.title = 'New file in this pane';
        addBtn.onclick = () => this.promptNewFile(node.id);

        actionsWrap.appendChild(addBtn);

        headerBar.appendChild(tabsList);
        headerBar.appendChild(actionsWrap);

        const body = document.createElement('div');
        body.className = 'editor-body';

        const overlay = document.createElement('div');
        overlay.className = 'editor-drop-overlay';
        const preview = document.createElement('div');
        preview.className = 'editor-drop-zone-preview';
        overlay.appendChild(preview);

        col.appendChild(headerBar);
        col.appendChild(body);
        col.appendChild(overlay);

        this.attachPaneDragDrop(col, headerBar, overlay, preview, node.id);

        if (node.tabs.length === 0 || !node.activeTab || this.projectFiles[node.activeTab] === undefined) {
            body.innerHTML = `
                <div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:var(--text-muted);text-align:center;padding:24px;pointer-events:none;">
                    <div style="font-size:14px;font-weight:600;color:var(--text-main);">Empty Workspace</div>
                    <div style="font-size:12px;max-width:360px;line-height:1.5;">Drag &amp; drop <code style="color:#fca5a5;">.sv</code> / <code style="color:#fca5a5;">.v</code> files from Windows anywhere here, or click <strong style="color:var(--text-main);">+ New File</strong> to start coding.</div>
                </div>
            `;
        } else if (this.monacoReady) {
            const initialVal = (node.activeTab && this.projectFiles[node.activeTab] !== undefined)
                ? this.projectFiles[node.activeTab]
                : '';
            const ed = monaco.editor.create(body, {
                value: initialVal,
                language: 'systemverilog',
                theme: 'cas-dark',
                automaticLayout: true,
                wordWrap: 'on',
                wrappingIndent: 'indent',
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                fontSize: 13,
                fontFamily: "'JetBrains Mono', monospace",
                padding: { top: 8, bottom: 8 }
            });
            ed.onDidFocusEditorWidget(() => {
                if (this.focusedPaneId !== node.id) {
                    this.focusedPaneId = node.id;
                    document.querySelectorAll('.editor-column').forEach(el => {
                        el.classList.toggle('focused-pane', el.dataset.paneId === node.id);
                    });
                }
            });
            ed.onDidChangeModelContent(() => {
                if (node.activeTab) {
                    this.projectFiles[node.activeTab] = ed.getValue();
                }
            });
            this.editors[node.id] = ed;
        }

        return col;
    },

    attachSplitDivider(divider, container, dir, elA, elB, nodeA, nodeB) {
        let dragging = false;
        divider.addEventListener('mousedown', (e) => {
            e.preventDefault();
            dragging = true;
        });
        const onMove = (e) => {
            if (!dragging) return;
            const rect = container.getBoundingClientRect();
            if (dir === 'row' && rect.width > 0) {
                const pct = Math.min(82, Math.max(18, ((e.clientX - rect.left) / rect.width) * 100));
                elA.style.flex = `0 0 ${pct}%`;
                elB.style.flex = `1 1 0%`;
                nodeA.flex = pct;
                nodeB.flex = 100 - pct;
            } else if (dir === 'col' && rect.height > 0) {
                const pct = Math.min(82, Math.max(18, ((e.clientY - rect.top) / rect.height) * 100));
                elA.style.flex = `0 0 ${pct}%`;
                elB.style.flex = `1 1 0%`;
                nodeA.flex = pct;
                nodeB.flex = 100 - pct;
            }
            this.relayout();
        };
        const onUp = () => {
            if (dragging) {
                dragging = false;
                this.relayout();
            }
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    },

    computeDropZone(col, clientX, clientY, headerBar) {
        const hRect = headerBar.getBoundingClientRect();
        if (clientY <= hRect.bottom + 8) return 'center';
        const rect = col.getBoundingClientRect();
        const relX = (clientX - rect.left) / Math.max(1, rect.width);
        const relY = (clientY - hRect.bottom) / Math.max(1, rect.bottom - hRect.bottom);
        if (relX < 0.25) return 'left';
        if (relX > 0.75) return 'right';
        if (relY < 0.25) return 'top';
        if (relY > 0.75) return 'bottom';
        return 'center';
    },

    showDropPreview(overlay, preview, zone) {
        overlay.classList.add('active');
        if (zone === 'left') {
            preview.style.cssText = 'left:4px;top:4px;bottom:4px;width:48%;right:auto;';
        } else if (zone === 'right') {
            preview.style.cssText = 'right:4px;top:4px;bottom:4px;width:48%;left:auto;';
        } else if (zone === 'top') {
            preview.style.cssText = 'left:4px;right:4px;top:4px;height:48%;bottom:auto;';
        } else if (zone === 'bottom') {
            preview.style.cssText = 'left:4px;right:4px;bottom:4px;height:48%;top:auto;';
        } else {
            preview.style.cssText = 'left:4px;right:4px;top:4px;bottom:4px;';
        }
    },

    clearAllDropPreviews() {
        document.querySelectorAll('.editor-drop-overlay').forEach(el => el.classList.remove('active'));
    },

    attachPaneDragDrop(col, headerBar, overlay, preview, paneId) {
        const isSupportedDrag = (e) => {
            if (this.dragState && this.dragState.type === 'tab') return true;
            return e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
        };

        col.addEventListener('dragover', (e) => {
            if (!isSupportedDrag(e)) return;
            e.preventDefault();
            e.stopPropagation();
            const zone = this.computeDropZone(col, e.clientX, e.clientY, headerBar);
            this.showDropPreview(overlay, preview, zone);
        });

        col.addEventListener('dragleave', (e) => {
            if (!col.contains(e.relatedTarget)) {
                overlay.classList.remove('active');
            }
        });

        col.addEventListener('drop', async (e) => {
            if (!isSupportedDrag(e)) return;
            e.preventDefault();
            e.stopPropagation();
            const zone = this.computeDropZone(col, e.clientX, e.clientY, headerBar);
            this.clearAllDropPreviews();

            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                await this.importFileList(e.dataTransfer.files, paneId, zone);
                return;
            }

            if (this.dragState && this.dragState.type === 'tab') {
                const { fname, sourcePaneId } = this.dragState;
                this.dragState = null;
                this.moveOrSplitTab(fname, sourcePaneId, paneId, zone);
            }
        });
    },

    switchTabInPane(paneId, fname) {
        const pane = this.findPane(this.layout, paneId);
        if (!pane || this.projectFiles[fname] === undefined) return;
        this.focusedPaneId = paneId;
        if (pane.activeTab === fname) {
            this.renderLayout();
            return;
        }
        this.syncAllEditors();
        pane.activeTab = fname;
        if (!pane.tabs.includes(fname)) pane.tabs.push(fname);
        this.renderLayout();
    },

    closeTabInPane(paneId, fname) {
        const pane = this.findPane(this.layout, paneId);
        if (!pane) return;
        this.syncAllEditors();

        const allPanes = this.collectAllPanes(this.layout);
        const appearsElsewhere = allPanes.some(p => p.id !== paneId && p.tabs.includes(fname));

        if (!appearsElsewhere) {
            delete this.projectFiles[fname];
        }

        pane.tabs = pane.tabs.filter(t => t !== fname);
        if (pane.tabs.length === 0) {
            if (allPanes.length > 1) {
                this.layout = this.removePaneNode(this.layout, paneId) || this.layout;
            } else {
                pane.activeTab = null;
            }
        }
        if (pane.tabs.length > 0 && !pane.tabs.includes(pane.activeTab)) {
            pane.activeTab = pane.tabs[0];
        }
        this.renderLayout();
    },

    removePaneNode(node, paneId) {
        if (!node) return null;
        if (node.type === 'pane') return node.id === paneId ? null : node;
        const left = this.removePaneNode(node.children[0], paneId);
        const right = this.removePaneNode(node.children[1], paneId);
        if (!left) return right;
        if (!right) return left;
        node.children = [left, right];
        return node;
    },

    splitPane(node, targetPaneId, zone, newPane) {
        if (node.type === 'pane') {
            if (node.id !== targetPaneId) return node;
            const dir = (zone === 'left' || zone === 'right') ? 'row' : 'col';
            const first = (zone === 'left' || zone === 'top') ? newPane : node;
            const second = (zone === 'left' || zone === 'top') ? node : newPane;
            node.flex = 1;
            newPane.flex = 1;
            return { type: 'split', dir, children: [first, second], flex: 1 };
        }
        node.children = [
            this.splitPane(node.children[0], targetPaneId, zone, newPane),
            this.splitPane(node.children[1], targetPaneId, zone, newPane)
        ];
        return node;
    },

    moveOrSplitTab(fname, sourcePaneId, targetPaneId, zone) {
        const srcPane = this.findPane(this.layout, sourcePaneId);
        const dstPane = this.findPane(this.layout, targetPaneId);
        if (!srcPane || !dstPane) return;
        if (sourcePaneId === targetPaneId && zone === 'center') return;
        if (sourcePaneId === targetPaneId && srcPane.tabs.length <= 1) return;

        this.syncAllEditors();

        // Remove from source pane
        srcPane.tabs = srcPane.tabs.filter(t => t !== fname);
        if (srcPane.activeTab === fname) {
            srcPane.activeTab = srcPane.tabs[0] || null;
        }

        if (zone === 'center') {
            if (!dstPane.tabs.includes(fname)) dstPane.tabs.push(fname);
            dstPane.activeTab = fname;
            this.focusedPaneId = dstPane.id;
        } else {
            const newId = 'pane-' + (this.nextPaneId++);
            const newPane = { type: 'pane', id: newId, tabs: [fname], activeTab: fname, flex: 1 };
            this.layout = this.splitPane(this.layout, targetPaneId, zone, newPane);
            this.focusedPaneId = newId;
        }

        if (srcPane.tabs.length === 0) {
            this.layout = this.removePaneNode(this.layout, srcPane.id) || this.layout;
        }

        this.renderLayout();
    },

    openFileInPane(fname, targetPaneId, zone = 'center') {
        if (this.projectFiles[fname] === undefined) return;
        this.syncAllEditors();
        const pane = this.findPane(this.layout, targetPaneId) || this.findFirstPane(this.layout);
        if (!pane) return;

        if (zone === 'center') {
            if (!pane.tabs.includes(fname)) pane.tabs.push(fname);
            pane.activeTab = fname;
            this.focusedPaneId = pane.id;
        } else {
            const newId = 'pane-' + (this.nextPaneId++);
            const newPane = { type: 'pane', id: newId, tabs: [fname], activeTab: fname, flex: 1 };
            this.layout = this.splitPane(this.layout, pane.id, zone, newPane);
            this.focusedPaneId = newId;
        }
        this.renderLayout();
    },

    async importFileList(fileList, targetPaneId, zone = 'center') {
        if (!fileList || fileList.length === 0) return;
        this.syncAllEditors();
        let first = null;
        for (const file of Array.from(fileList)) {
            const fname = file.name.replace(/^.*[\\\/]/, '').trim();
            if (!fname) continue;
            const text = await file.text();
            this.projectFiles[fname] = text;
            if (!first) first = fname;
            else {
                const p = this.findPane(this.layout, targetPaneId) || this.findFirstPane(this.layout);
                if (p && !p.tabs.includes(fname)) p.tabs.push(fname);
            }
        }
        if (first) {
            this.openFileInPane(first, targetPaneId || this.focusedPaneId, zone);
        }
    },

    promptNewFile(paneId) {
        const fname = prompt('Enter new file name (e.g. design.sv, tb_unit.sv, defs.svh):', 'module.sv');
        if (!fname || !fname.trim()) return;
        const cleanName = fname.trim();
        if (this.projectFiles[cleanName] !== undefined) {
            this.openFileInPane(cleanName, paneId || this.focusedPaneId, 'center');
            return;
        }
        this.projectFiles[cleanName] = `// ${cleanName}\n`;
        this.openFileInPane(cleanName, paneId || this.focusedPaneId, 'center');
    },

    importFilesPrompt(paneId) {
        this.pendingImportPaneId = paneId || this.focusedPaneId;
        const inp = document.getElementById('import-files-input');
        if (inp) inp.click();
    },

    loadProjectFiles(files, activeFile) {
        this.disposeAllEditors();
        for (const k of Object.keys(this.projectFiles)) delete this.projectFiles[k];
        Object.assign(this.projectFiles, files || {});
        const tabNames = Object.keys(this.projectFiles);
        const active = (activeFile && this.projectFiles[activeFile] !== undefined)
            ? activeFile
            : (tabNames[0] || null);
        this.layout = {
            type: 'pane',
            id: 'pane-1',
            tabs: tabNames,
            activeTab: active,
            flex: 1
        };
        this.nextPaneId = 2;
        this.focusedPaneId = 'pane-1';
        this.renderLayout();
    },

    resetScratchpad() {
        this.loadProjectFiles({}, null);
    },

    jumpToSource(filename, lineNumber) {
        lineNumber = parseInt(lineNumber, 10);
        if (!filename || isNaN(lineNumber)) return;
        filename = filename.replace(/^.*[\\\/]/, '').trim();

        const panes = this.collectAllPanes(this.layout);
        let targetPane = panes.find(p => p.activeTab === filename) || panes.find(p => p.tabs.includes(filename));
        if (!targetPane && this.projectFiles[filename] !== undefined) {
            this.openFileInPane(filename, this.focusedPaneId, 'center');
            targetPane = this.findPane(this.layout, this.focusedPaneId);
        } else if (targetPane && targetPane.activeTab !== filename) {
            this.switchTabInPane(targetPane.id, filename);
        }
        if (!targetPane) return;

        const ed = this.editors[targetPane.id];
        if (!ed) return;
        ed.revealLineInCenter(lineNumber);
        ed.setPosition({ lineNumber, column: 1 });
        ed.focus();

        const deco = [{
            range: new monaco.Range(lineNumber, 1, lineNumber, 1),
            options: { isWholeLine: true, className: 'cas-highlight-line' }
        }];
        this.decorations[targetPane.id] = ed.deltaDecorations(this.decorations[targetPane.id] || [], deco);
        setTimeout(() => {
            if (this.editors[targetPane.id]) {
                this.decorations[targetPane.id] = this.editors[targetPane.id].deltaDecorations(this.decorations[targetPane.id] || [], []);
            }
        }, 3000);
    },

    relayout() {
        setTimeout(() => {
            for (const ed of Object.values(this.editors)) {
                if (ed && typeof ed.layout === 'function') ed.layout();
            }
        }, 40);
    }
};

window.jumpToSource = (fname, line) => window.StudioEditor.jumpToSource(fname, line);
window.importFilesPrompt = (paneId) => window.StudioEditor.importFilesPrompt(paneId);
