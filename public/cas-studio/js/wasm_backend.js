(function () {
    const STORAGE_KEY = "cas_studio_wasm_projects_v1";
    const IDB_NAME = "cls_studio_cache_v1";
    const IDB_STORE = "projects";
    const ORIGINAL_FETCH = window.fetch.bind(window);

    let casJsPromise = null;
    let cachedWasmBinary = null;
    let idbPromise = null;

    function openCacheDb() {
        if (idbPromise) return idbPromise;
        idbPromise = new Promise((resolve) => {
            if (!window.indexedDB) { resolve(null); return; }
            try {
                if (navigator.storage && navigator.storage.persist) {
                    navigator.storage.persist().catch(() => {});
                }
                const req = indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(IDB_STORE)) {
                        db.createObjectStore(IDB_STORE, { keyPath: "project_name" });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            } catch (_) {
                resolve(null);
            }
        });
        return idbPromise;
    }

    async function loadStoreAsync() {
        const db = await openCacheDb();
        if (db) {
            const items = await new Promise((resolve) => {
                try {
                    const tx = db.transaction(IDB_STORE, "readonly");
                    const req = tx.objectStore(IDB_STORE).getAll();
                    req.onsuccess = () => resolve(req.result || []);
                    req.onerror = () => resolve([]);
                } catch (_) { resolve([]); }
            });
            if (items.length > 0) {
                const map = {};
                items.forEach(p => { if (p && p.project_name) map[p.project_name] = p; });
                return map;
            }
        }
        // Migrate from localStorage or seed defaults
        let seeded = null;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) seeded = parsed;
            }
        } catch (_) {}
        if (!seeded) seeded = JSON.parse(JSON.stringify(DEFAULT_PROJECTS));
        await saveStoreAsync(seeded);
        return seeded;
    }

    async function saveStoreAsync(store) {
        const db = await openCacheDb();
        if (db) {
            await new Promise((resolve) => {
                try {
                    const tx = db.transaction(IDB_STORE, "readwrite");
                    const os = tx.objectStore(IDB_STORE);
                    os.clear();
                    Object.values(store).forEach(p => os.put(p));
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => resolve();
                } catch (_) { resolve(); }
            });
        }
        // Keep lightweight mirror in localStorage when within quota
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        } catch (_) {}
    }

    function formatWavesList(wavesObj) {
        return Object.entries(wavesObj || {}).map(([filename, val]) => {
            if (val && typeof val === "object") {
                return { filename, timestamp: val.timestamp || nowStr() };
            }
            return { filename, timestamp: nowStr() };
        });
    }

    function nowStr() {
        return new Date().toISOString().replace("T", " ").slice(0, 19);
    }

    const DEFAULT_PROJECTS = {
        "01_counter_4bit": {
            project_name: "01_counter_4bit",
            last_modified: "2026-12-18 00:00:00",
            settings: {
                top_module: "tb_counter",
                timescale: "1ns",
                enable_profiler: true,
                enable_debug: false,
                enable_vcd: true,
                vcd_filename: "trace.vcd",
                vcd_levels: 0,
                enable_display: true,
                enable_monitor: true,
                enable_finish_msg: true,
                extra_args: []
            },
            status: { active_tb_file: "testbench.sv", active_rtl_file: "design.sv" },
            waves: {},
            files: {
                "design.sv": `module counter_4bit (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       en,
    output logic [3:0] count
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n)
            count <= 4'd0;
        else if (en)
            count <= count + 4'd1;
    end
endmodule
`,
                "testbench.sv": `\`timescale 1ns/1ps

module tb_counter;
    logic clk = 0;
    logic rst_n = 0;
    logic en = 0;
    logic [3:0] count;

    counter_4bit dut (
        .clk   (clk),
        .rst_n (rst_n),
        .en    (en),
        .count (count)
    );

    always #5 clk = ~clk;

    initial begin
        $display("[TB] Starting 4-bit counter simulation");
        #12 rst_n = 1;
        en = 1;
        repeat (10) @(posedge clk);
        $display("[TB] Count after 10 clocks = %0d", count);
        en = 0;
        #20;
        $display("[TB] Simulation complete.");
        $finish;
    end
endmodule
`
            }
        },
        "02_alu_sva_demo": {
            project_name: "02_alu_sva_demo",
            last_modified: "2026-12-18 00:00:00",
            settings: {
                top_module: "tb_alu",
                timescale: "1ns",
                enable_profiler: true,
                enable_debug: true,
                enable_vcd: true,
                vcd_filename: "alu.vcd",
                vcd_levels: 0,
                enable_display: true,
                enable_monitor: true,
                enable_finish_msg: true,
                extra_args: []
            },
            status: { active_tb_file: "testbench.sv", active_rtl_file: "design.sv" },
            waves: {},
            files: {
                "design.sv": `module simple_alu (
    input  logic        clk,
    input  logic        valid_i,
    input  logic [1:0]  op_i,
    input  logic [31:0] a_i,
    input  logic [31:0] b_i,
    output logic [31:0] res_o,
    output logic        valid_o
);
    always_ff @(posedge clk) begin
        valid_o <= valid_i;
        case (op_i)
            2'b00: res_o <= a_i + b_i;
            2'b01: res_o <= a_i - b_i;
            2'b10: res_o <= a_i ^ b_i;
            2'b11: res_o <= a_i & b_i;
        endcase
    end
endmodule
`,
                "testbench.sv": `\`timescale 1ns/1ps

module tb_alu;
    logic clk = 0;
    logic valid_i = 0;
    logic [1:0] op_i = 0;
    logic [31:0] a_i = 0, b_i = 0;
    logic [31:0] res_o;
    logic valid_o;

    simple_alu dut (.*);

    always #5 clk = ~clk;

    initial begin
        @(negedge clk);
        valid_i = 1; op_i = 2'b00; a_i = 32'd15; b_i = 32'd27;
        @(posedge clk); #1;
        $display("ADD: 15 + 27 = %0d (valid=%0b)", res_o, valid_o);

        @(negedge clk);
        op_i = 2'b01; a_i = 32'd100; b_i = 32'd42;
        @(posedge clk); #1;
        $display("SUB: 100 - 42 = %0d", res_o);

        @(negedge clk);
        op_i = 2'b10; a_i = 32'hA5A5_00FF; b_i = 32'h00FF_A5A5;
        @(posedge clk); #1;
        $display("XOR: res = 0x%08h", res_o);

        $finish;
    end
endmodule
`
            }
        },
        "03_serepa_taint_tracker": {
            project_name: "03_serepa_taint_tracker",
            last_modified: "2026-12-18 00:00:00",
            settings: {
                top_module: "tb_serepa_taint",
                timescale: "1ns",
                enable_profiler: true,
                enable_debug: false,
                enable_vcd: true,
                vcd_filename: "serepa_taint.vcd",
                vcd_levels: 0,
                enable_display: true,
                enable_monitor: true,
                enable_finish_msg: true,
                extra_args: []
            },
            status: { active_tb_file: "testbench.sv", active_rtl_file: "design.sv" },
            waves: {},
            files: {
                "design.sv": `module serepa_taint_demo (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       is_lenc,
    input  logic       is_leak_op,
    input  logic [4:0] rs1,
    input  logic [4:0] rd,
    output logic       trap_mcause24,
    output logic [31:0] secure_gprs
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            secure_gprs  <= 32'b0;
            trap_mcause24 <= 1'b0;
        end else begin
            trap_mcause24 <= 1'b0;
            if (is_leak_op && secure_gprs[rs1]) begin
                trap_mcause24 <= 1'b1;
            end else if (is_lenc && rd != 5'd0) begin
                secure_gprs[rd] <= 1'b1;
            end
        end
    end
endmodule
`,
                "testbench.sv": `\`timescale 1ns/1ps

module tb_serepa_taint;
    logic clk = 0;
    logic rst_n = 0;
    logic is_lenc = 0;
    logic is_leak_op = 0;
    logic [4:0] rs1 = 0, rd = 0;
    logic trap_mcause24;
    logic [31:0] secure_gprs;

    serepa_taint_demo dut (.*);
    always #5 clk = ~clk;

    initial begin
        #12 rst_n = 1;
        // LENC into x5 -> marks x5 tainted in secure_gprs
        @(negedge clk);
        is_lenc = 1; rd = 5'd5;
        @(posedge clk); #1;
        $display("[SEREPA] Tainted x5 -> secure_gprs=0x%08h trap=%0b", secure_gprs, trap_mcause24);

        // Attempt unprivileged read of x5 -> triggers mcause=24 trap
        @(negedge clk);
        is_lenc = 0; is_leak_op = 1; rs1 = 5'd5;
        @(posedge clk); #1;
        $display("[SEREPA] Leak attempt on x5 -> trap_mcause24=%0b", trap_mcause24);
        $finish;
    end
endmodule
`
            }
        }
    };

    function loadStore() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
                    return parsed;
                }
            }
        } catch (_) {}
        const seeded = JSON.parse(JSON.stringify(DEFAULT_PROJECTS));
        saveStore(seeded);
        return seeded;
    }

    function saveStore(store) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
        } catch (e) {
            console.warn("Failed to persist CAS projects to localStorage:", e);
        }
    }

    function loadCasScript() {
        if (window.createCasModule) return Promise.resolve(window.createCasModule);
        if (casJsPromise) return casJsPromise;
        casJsPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "./wasm/cas.js";
            script.onload = () => {
                if (window.createCasModule) resolve(window.createCasModule);
                else reject(new Error("createCasModule not exported by ./wasm/cas.js"));
            };
            script.onerror = () => reject(new Error("Failed to load ./wasm/cas.js. Ensure the WASM build completed."));
            document.head.appendChild(script);
        });
        return casJsPromise;
    }

    async function getWasmBinary() {
        if (cachedWasmBinary) return cachedWasmBinary;
        const resp = await ORIGINAL_FETCH("./wasm/cas.wasm");
        if (!resp.ok) {
            throw new Error(`Failed to fetch ./wasm/cas.wasm (HTTP ${resp.status})`);
        }
        cachedWasmBinary = await resp.arrayBuffer();
        return cachedWasmBinary;
    }

    function jsonResponse(obj, status = 200) {
        return new Response(JSON.stringify(obj), {
            status,
            headers: { "Content-Type": "application/json" }
        });
    }

    async function handleSimulate(req) {
        if (!req.files || Object.keys(req.files).length === 0) {
            return jsonResponse({
                status: "error",
                output: "[ERROR] No source files provided.",
                vcd: null,
                vcd_filename: null,
                telemetry: null,
                debug_log: null
            });
        }

        let entryTb = (req.entry_tb && req.files[req.entry_tb] !== undefined) ? req.entry_tb : null;
        if (!entryTb) {
            const fnames = Object.keys(req.files);
            entryTb = fnames.find(f => f.startsWith("tb_") || f.startsWith("testbench"))
                || fnames.find(f => /\binitial\b/.test(String(req.files[f])) && String(req.files[f]).includes("endmodule"))
                || fnames.find(f => String(req.files[f]).includes("endmodule"))
                || fnames[0];
        }
        const processedFiles = Object.assign({}, req.files);
        const dumpRegex = /\$(dumpfile|dumpvars)\b/;
        const hardcodedLocations = [];

        for (const [fname, content] of Object.entries(req.files)) {
            const lines = String(content).split("\n");
            lines.forEach((line, idx) => {
                const clean = line.trim();
                if (clean.startsWith("//") || clean.startsWith("/*")) return;
                if (dumpRegex.test(clean)) hardcodedLocations.push(`${fname}:${idx + 1}`);
            });
        }

        const hasHardcodedVcd = hardcodedLocations.length > 0;
        if (req.enable_vcd && hasHardcodedVcd) {
            return jsonResponse({
                status: "error",
                output:
                    `[CAS VCD CONFLICT ERROR] Hardcoded waveform dump routine detected at ${hardcodedLocations.join(", ")}.\n` +
                    `Action Required:\n` +
                    `  1. Delete or comment out the manual $dumpfile/$dumpvars lines from your testbench, OR\n` +
                    `  2. Uncheck 'Enable VCD Wave Dump' in the left sidebar to allow manual dumping.`,
                vcd: null,
                vcd_filename: null,
                telemetry: null,
                debug_log: null
            });
        }

        let targetVcdName = (req.vcd_filename || "trace.vcd").trim();
        if (!targetVcdName.endsWith(".vcd")) targetVcdName += ".vcd";

        if (req.enable_vcd && !hasHardcodedVcd) {
            let vcdTarget = (entryTb && processedFiles[entryTb] && processedFiles[entryTb].includes("endmodule")) ? entryTb : null;
            if (!vcdTarget) {
                vcdTarget = Object.keys(processedFiles).find(f => /\binitial\b/.test(processedFiles[f]) && processedFiles[f].includes("endmodule"))
                    || Object.keys(processedFiles).find(f => processedFiles[f].includes("endmodule"));
            }
            if (vcdTarget) {
                const tbSrc = processedFiles[vcdTarget];
                const endmodPos = tbSrc.lastIndexOf("endmodule");
                if (endmodPos !== -1) {
                    const levels = (req.vcd_levels !== undefined && req.vcd_levels !== null && req.vcd_levels >= 0) ? req.vcd_levels : 0;
                    const injected = `\n// [CAS Auto-Generated VCD Waveform Injection]\ninitial begin\n    $dumpfile("${targetVcdName}");\n    $dumpvars(${levels});\nend\n\n`;
                    processedFiles[vcdTarget] = tbSrc.slice(0, endmodPos) + injected + tbSrc.slice(endmodPos);
                }
            }
        }

        const createCasModule = await loadCasScript();
        const wasmBinary = await getWasmBinary();

        const stdoutLines = [];
        const stderrLines = [];

        const mod = await createCasModule({
            noInitialRun: true,
            wasmBinary: wasmBinary.slice(0),
            print: (text) => stdoutLines.push(text),
            printErr: (text) => stderrLines.push(text)
        });

        const FS = mod.FS;
        const simDir = "/sim";
        try { FS.mkdir(simDir); } catch (_) {}
        try { FS.mkdir(`${simDir}/casdb-work`); } catch (_) {}

        for (const [fname, content] of Object.entries(processedFiles)) {
            const parts = `${simDir}/${fname}`.split("/").filter(Boolean);
            let cur = "";
            for (let i = 0; i < parts.length - 1; i++) {
                cur += "/" + parts[i];
                try { FS.mkdir(cur); } catch (_) {}
            }
            FS.writeFile(`${simDir}/${fname}`, String(content));
        }

        const filesToRun = [];
        const tbText = processedFiles[entryTb] || "";
        const allText = Object.values(processedFiles).join("\n");
        for (const fname of Object.keys(processedFiles)) {
            if (fname === entryTb) continue;
            const lower = fname.toLowerCase();
            if (lower.endsWith(".svh") || lower.endsWith(".vh") || lower.endsWith(".h")) continue;
            if (!lower.endsWith(".sv") && !lower.endsWith(".v")) continue;
            if (allText.includes(`\`include "${fname}"`) || allText.includes(`\`include '${fname}'`)) continue;
            filesToRun.push(`${simDir}/${fname}`);
        }
        filesToRun.push(`${simDir}/${entryTb}`);

        const options = ["--studio", "--work-dir", `${simDir}/casdb-work`];
        options.push(req.enable_profiler ? "--profile" : "--no-profile");
        options.push(req.enable_debug ? "--debug" : "--quiet");
        if (req.enable_vcd || hasHardcodedVcd) options.push("--vcd");
        else options.push("--no-vcd");
        if (!req.enable_display) options.push("--no-display");
        if (!req.enable_monitor) options.push("--no-monitor");
        if (!req.enable_finish_msg) options.push("--no-finish-msg");
        if (req.top_module && req.top_module.trim()) options.push("--top", req.top_module.trim());
        if (req.timescale && req.timescale.trim()) options.push("--timescale", req.timescale.trim());
        if (Array.isArray(req.extra_args)) {
            for (const ea of req.extra_args) {
                if (ea && !options.includes(ea)) options.push(String(ea));
            }
        }

        FS.chdir(simDir);
        let exitCode = 0;
        try {
            exitCode = mod.callMain([...options, ...filesToRun]) || 0;
        } catch (err) {
            if (typeof err === "object" && err !== null && typeof err.status === "number") {
                exitCode = err.status;
            } else {
                stderrLines.push(String(err));
                exitCode = 1;
            }
        }

        const rawOut = exitCode === 0
            ? stdoutLines.join("\n")
            : (stderrLines.join("\n") + "\n" + stdoutLines.join("\n"));

        let cleanOutput = rawOut.replaceAll(simDir + "/", "");
        let debugLog = "";
        let telemetryData = null;

        if (cleanOutput.includes("---BEGIN_CAS_DEBUG_LOG---") && cleanOutput.includes("---END_CAS_DEBUG_LOG---")) {
            const [b1, p1] = cleanOutput.split("---BEGIN_CAS_DEBUG_LOG---");
            const [dlog, b2] = p1.split("---END_CAS_DEBUG_LOG---");
            debugLog = dlog.trim();
            cleanOutput = b1 + b2;
        }

        if (cleanOutput.includes("---BEGIN_CAS_TELEMETRY---") && cleanOutput.includes("---END_CAS_TELEMETRY---")) {
            const [before, part] = cleanOutput.split("---BEGIN_CAS_TELEMETRY---");
            const [jsonStr, after] = part.split("---END_CAS_TELEMETRY---");
            cleanOutput = before + after;
            try { telemetryData = JSON.parse(jsonStr.trim()); } catch (_) {}
        }

        if (!telemetryData) {
            try {
                const tj = FS.readFile(`${simDir}/casdb-work/telemetry.json`, { encoding: "utf8" });
                telemetryData = JSON.parse(tj);
            } catch (_) {}
        }

        if (!debugLog && req.enable_debug) {
            const parts = [];
            for (const lname of ["compile.log", "elaborate.log", "simulate.log"]) {
                try {
                    const txt = FS.readFile(`${simDir}/casdb-work/${lname}`, { encoding: "utf8" });
                    if (txt && txt.trim()) parts.push(`=== ${lname} ===\n${txt.trim()}`);
                } catch (_) {}
            }
            debugLog = parts.join("\n\n");
        }

        let vcdContent = null;
        let vcdFile = null;
        if (req.enable_vcd || hasHardcodedVcd) {
            const candidates = [
                `${simDir}/${targetVcdName}`,
                `${simDir}/casdb-work/waves.vcd`,
                `${simDir}/trace.vcd`
            ];
            for (const dir of [simDir, `${simDir}/casdb-work`]) {
                try {
                    for (const ent of FS.readdir(dir)) {
                        if (ent.endsWith(".vcd")) {
                            const full = `${dir}/${ent}`;
                            if (!candidates.includes(full)) candidates.push(full);
                        }
                    }
                } catch (_) {}
            }
            for (const c of candidates) {
                try {
                    const txt = FS.readFile(c, { encoding: "utf8" });
                    if (txt && txt.trim().length > 0) {
                        vcdContent = txt;
                        vcdFile = c.endsWith("/waves.vcd") ? targetVcdName : c.split("/").pop();
                        break;
                    }
                } catch (_) {}
            }
        }

        if (vcdContent && vcdFile && req.project_name) {
            const store = await loadStoreAsync();
            if (store[req.project_name]) {
                store[req.project_name].waves = store[req.project_name].waves || {};
                store[req.project_name].waves[vcdFile] = { vcd: vcdContent, timestamp: nowStr() };
                store[req.project_name].last_modified = nowStr();
                await saveStoreAsync(store);
            }
        }

        return jsonResponse({
            status: exitCode === 0 ? "success" : "error",
            output: cleanOutput.trim() || (exitCode === 0 ? "[CAS] Simulation finished." : "[CAS] Simulation failed."),
            vcd: vcdContent,
            vcd_filename: vcdFile,
            telemetry: telemetryData,
            debug_log: debugLog
        });
    }

    window.fetch = async function (input, init = {}) {
        const url = typeof input === "string" ? input : (input && input.url) || "";
        if (!url.startsWith("/api/")) {
            return ORIGINAL_FETCH(input, init);
        }

        const method = (init.method || "GET").toUpperCase();
        const body = init.body ? JSON.parse(init.body) : {};

        if (url === "/api/simulate" && method === "POST") {
            return await handleSimulate(body);
        }

        const store = await loadStoreAsync();

        if (url === "/api/projects" && method === "GET") {
            const projects = Object.values(store).map((p) => ({
                name: p.project_name,
                last_modified: p.last_modified || nowStr(),
                vcd_count: p.waves ? Object.keys(p.waves).length : 0
            }));
            return jsonResponse({ projects });
        }

        if (url === "/api/projects/save" && method === "POST") {
            const name = body.project_name;
            if (!name) return jsonResponse({ detail: "Missing project_name" }, 400);
            const existing = store[name] || { waves: {} };
            const waves = Object.assign({}, existing.waves || {});
            if (body.vcd_filename && body.vcd_content) {
                waves[body.vcd_filename] = { vcd: body.vcd_content, timestamp: nowStr() };
            }
            store[name] = {
                project_name: name,
                last_modified: nowStr(),
                files: body.files || {},
                settings: body.settings || {},
                status: body.status || {},
                extra_args: (body.settings && body.settings.extra_args) || [],
                waves
            };
            await saveStoreAsync(store);
            return jsonResponse({ status: "success", project_name: name, waves: formatWavesList(waves) });
        }

        if (url === "/api/projects/rename" && method === "POST") {
            const { old_name, new_name } = body;
            if (!store[old_name]) return jsonResponse({ detail: "Not found" }, 404);
            const proj = store[old_name];
            delete store[old_name];
            proj.project_name = new_name;
            proj.last_modified = nowStr();
            store[new_name] = proj;
            await saveStoreAsync(store);
            return jsonResponse({ status: "success", new_name, project_name: new_name });
        }

        const waveMatch = url.match(/^\/api\/projects\/([^/]+)\/waves\/([^/]+)$/);
        if (waveMatch) {
            const pname = decodeURIComponent(waveMatch[1]);
            const wname = decodeURIComponent(waveMatch[2]);
            const proj = store[pname];
            if (!proj) return jsonResponse({ detail: "Project not found" }, 404);
            if (method === "GET") {
                const entry = proj.waves && proj.waves[wname];
                const vcd = (entry && typeof entry === "object") ? entry.vcd : entry;
                if (!vcd) return jsonResponse({ detail: "Wave not found" }, 404);
                return jsonResponse({ filename: wname, vcd });
            }
            if (method === "DELETE") {
                if (proj.waves) delete proj.waves[wname];
                await saveStoreAsync(store);
                return jsonResponse({ status: "success" });
            }
        }

        const projMatch = url.match(/^\/api\/projects\/([^/]+)$/);
        if (projMatch) {
            const pname = decodeURIComponent(projMatch[1]);
            if (method === "GET") {
                const proj = store[pname];
                if (!proj) return jsonResponse({ detail: "Not found" }, 404);
                return jsonResponse({
                    project_name: proj.project_name,
                    files: proj.files || {},
                    settings: proj.settings || {},
                    status: proj.status || {},
                    extra_args: proj.extra_args || [],
                    waves: formatWavesList(proj.waves)
                });
            }
            if (method === "DELETE") {
                delete store[pname];
                await saveStoreAsync(store);
                return jsonResponse({ status: "success" });
            }
        }

        return jsonResponse({ detail: "Unsupported API route: " + url }, 404);
    };
})();
