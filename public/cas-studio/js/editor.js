window.StudioEditor = {
    tbEditor: null,
    rtlEditor: null,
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
    activeTbFile: "testbench.sv",
    activeRtlFile: "design.sv",
    filePanes: {},
    tbDecorations: [],
    rtlDecorations: [],

    init() {
        require.config({ paths: { 'vs': 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' }});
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

            this.tbEditor = monaco.editor.create(document.getElementById('editor-tb'), {
                value: this.projectFiles[this.activeTbFile],
                language: 'systemverilog',
                theme: 'cas-dark',
                fontSize: 13,
                fontFamily: 'JetBrains Mono',
                automaticLayout: true,
                minimap: { enabled: false }
            });

            this.rtlEditor = monaco.editor.create(document.getElementById('editor-rtl'), {
                value: this.projectFiles[this.activeRtlFile],
                language: 'systemverilog',
                theme: 'cas-dark',
                fontSize: 13,
                fontFamily: 'JetBrains Mono',
                automaticLayout: true,
                minimap: { enabled: false }
            });

            this.tbEditor.onDidChangeModelContent(() => {
                this.projectFiles[this.activeTbFile] = this.tbEditor.getValue();
            });

            this.rtlEditor.onDidChangeModelContent(() => {
                this.projectFiles[this.activeRtlFile] = this.rtlEditor.getValue();
            });

            this.initFileDropAndImport();
            this.renderTabs();
        });
    },

    getFilePane(fname) {
        if (this.filePanes[fname]) return this.filePanes[fname];
        return (fname.startsWith("tb_") || fname.startsWith("testbench")) ? 'tb' : 'rtl';
    },

    async importFileList(fileList, pane) {
        if (!fileList || fileList.length === 0) return;
        let firstImported = null;
        for (const file of Array.from(fileList)) {
            const fname = file.name.replace(/^.*[\\\/]/, '').trim();
            if (!fname) continue;
            const text = await file.text();
            this.projectFiles[fname] = text;
            this.filePanes[fname] = pane;
            if (!firstImported) firstImported = fname;
        }
        if (firstImported) {
            if (pane === 'tb') {
                if (this.activeTbFile && this.tbEditor) {
                    this.projectFiles[this.activeTbFile] = this.tbEditor.getValue();
                }
                this.activeTbFile = firstImported;
                if (this.tbEditor) this.tbEditor.setValue(this.projectFiles[firstImported]);
            } else {
                if (this.activeRtlFile && this.rtlEditor) {
                    this.projectFiles[this.activeRtlFile] = this.rtlEditor.getValue();
                }
                this.activeRtlFile = firstImported;
                if (this.rtlEditor) this.rtlEditor.setValue(this.projectFiles[firstImported]);
            }
            this.renderTabs();
        }
    },

    initFileDropAndImport() {
        const bindPane = (colId, inputId, pane) => {
            const col = document.getElementById(colId);
            const inp = document.getElementById(inputId);
            if (inp) {
                inp.addEventListener('change', async (e) => {
                    await this.importFileList(e.target.files, pane);
                    inp.value = '';
                });
            }
            if (col) {
                col.addEventListener('dragover', (e) => {
                    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
                        e.preventDefault();
                        e.stopPropagation();
                        col.classList.add('drop-target-active');
                    }
                });
                col.addEventListener('dragleave', (e) => {
                    if (!col.contains(e.relatedTarget)) {
                        col.classList.remove('drop-target-active');
                    }
                });
                col.addEventListener('drop', async (e) => {
                    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                        e.preventDefault();
                        e.stopPropagation();
                        col.classList.remove('drop-target-active');
                        await this.importFileList(e.dataTransfer.files, pane);
                    }
                });
            }
        };
        bindPane('col-tb', 'import-tb-input', 'tb');
        bindPane('col-rtl', 'import-rtl-input', 'rtl');
    },

    renderTabs() {
        const tbContainer = document.getElementById('tb-tabs-list');
        const rtlContainer = document.getElementById('rtl-tabs-list');
        tbContainer.innerHTML = '';
        rtlContainer.innerHTML = '';

        for (const fname in this.projectFiles) {
            const isTbActive = (fname === this.activeTbFile);
            const isRtlActive = (fname === this.activeRtlFile);

            const pane = this.getFilePane(fname);
            const isTbFile = (pane === 'tb');
            const targetContainer = isTbFile ? tbContainer : rtlContainer;
            const isActive = isTbFile ? isTbActive : isRtlActive;

            const tab = document.createElement('div');
            tab.className = 'editor-tab' + (isActive ? ' active' : '');
            
            const titleSpan = document.createElement('span');
            titleSpan.textContent = fname;
            titleSpan.onclick = () => this.switchTab(fname, isTbFile ? 'tb' : 'rtl');
            tab.appendChild(titleSpan);

            if (fname !== "testbench.sv" && fname !== "design.sv") {
                const closeBtn = document.createElement('span');
                closeBtn.className = 'tab-close-btn';
                closeBtn.textContent = '×';
                closeBtn.title = "Delete file";
                closeBtn.onclick = (e) => {
                    e.stopPropagation();
                    this.deleteFile(fname, isTbFile ? 'tb' : 'rtl');
                };
                tab.appendChild(closeBtn);
            }

            targetContainer.appendChild(tab);
        }
    },

    switchTab(fname, pane) {
        if (pane === 'tb') {
            this.projectFiles[this.activeTbFile] = this.tbEditor.getValue();
            this.activeTbFile = fname;
            this.tbEditor.setValue(this.projectFiles[fname]);
        } else {
            this.projectFiles[this.activeRtlFile] = this.rtlEditor.getValue();
            this.activeRtlFile = fname;
            this.rtlEditor.setValue(this.projectFiles[fname]);
        }
        this.renderTabs();
    },

    promptNewFile(pane) {
        const defaultName = (pane === 'tb') ? "tb_helper.sv" : "module.sv";
        const fname = prompt(`Enter new ${pane === 'tb' ? 'testbench' : 'design'} file name:`, defaultName);
        if (!fname || !fname.trim()) return;

        const cleanName = fname.trim();
        if (this.projectFiles[cleanName]) {
            alert(`File '${cleanName}' already exists!`);
            return;
        }

        this.filePanes[cleanName] = pane;
        this.projectFiles[cleanName] = `// ${cleanName}\n`;
        if (pane === 'tb') this.switchTab(cleanName, 'tb');
        else this.switchTab(cleanName, 'rtl');
    },

    importFilesPrompt(pane) {
        const inp = document.getElementById(pane === 'tb' ? 'import-tb-input' : 'import-rtl-input');
        if (inp) inp.click();
    },

    deleteFile(fname, pane) {
        if (!confirm(`Delete file '${fname}'?`)) return;

        delete this.projectFiles[fname];
        if (pane === 'tb') {
            if (this.activeTbFile === fname) this.activeTbFile = "testbench.sv";
            this.tbEditor.setValue(this.projectFiles[this.activeTbFile]);
        } else {
            if (this.activeRtlFile === fname) this.activeRtlFile = "design.sv";
            this.rtlEditor.setValue(this.projectFiles[this.activeRtlFile]);
        }
        this.renderTabs();
    },

    jumpToSource(filename, lineNumber) {
        lineNumber = parseInt(lineNumber, 10);
        if (!filename || isNaN(lineNumber)) return;

        filename = filename.replace(/^.*[\\\/]/, '').trim();

        const isTbFile = filename.startsWith("tb_") || filename.startsWith("testbench");
        const targetEditor = isTbFile ? this.tbEditor : this.rtlEditor;
        const currentActiveFile = isTbFile ? this.activeTbFile : this.activeRtlFile;

        if (this.projectFiles[filename] && currentActiveFile !== filename) {
            this.switchTab(filename, isTbFile ? 'tb' : 'rtl');
        }

        targetEditor.revealLineInCenter(lineNumber);
        targetEditor.setPosition({ lineNumber: lineNumber, column: 1 });
        targetEditor.focus();

        const newDecoration = [{
            range: new monaco.Range(lineNumber, 1, lineNumber, 1),
            options: {
                isWholeLine: true,
                className: 'cas-highlight-line'
            }
        }];

        if (isTbFile) {
            this.tbDecorations = this.tbEditor.deltaDecorations(this.tbDecorations, newDecoration);
            setTimeout(() => {
                this.tbDecorations = this.tbEditor.deltaDecorations(this.tbDecorations, []);
            }, 3000);
        } else {
            this.rtlDecorations = this.rtlEditor.deltaDecorations(this.rtlDecorations, newDecoration);
            setTimeout(() => {
                this.rtlDecorations = this.rtlEditor.deltaDecorations(this.rtlDecorations, []);
            }, 3000);
        }
    },

    relayout() {
        setTimeout(() => {
            if (this.tbEditor) this.tbEditor.layout();
            if (this.rtlEditor) this.rtlEditor.layout();
        }, 50);
    }
};

window.jumpToSource = (fname, line) => window.StudioEditor.jumpToSource(fname, line);
window.importFilesPrompt = (pane) => window.StudioEditor.importFilesPrompt(pane);