# Built-in Examples & Usage

Open **[CAS Studio](/studio)** and click **Open...** in the top bar to switch between pre-loaded SystemVerilog projects (stored in browser `localStorage`), or edit the scratchpad directly and click **Run**:

## Included Projects

1. **`01_counter_4bit`** — 4-bit synchronous counter (`always_ff @(posedge clk or negedge rst_n)`) with reset, enable, `$display`, and VCD waveform output.
2. **`02_alu_sva_demo`** — Combinational/sequential 32-bit ALU with `case` decoding, `$display`, and compiler phase trace enabled.
3. **`03_serepa_taint_tracker`** — 3-stage SEREPA-inspired register taint-tracking demo (`LENC` tainting `secure_gprs` and triggering `trap_mcause24` on unprivileged read).

## Features Included

- **SystemVerilog Editor:** Dual Monaco panes (Testbench + Design RTL) with multi-file tabs.
- **Compiler & Engine Settings:** Top module override, timescale (`1ns`, `100ps`, `10ps`, `1ps`), Profiler & Topology, Compiler Phase Trace, VCD Wave Dump toggle/filename/depth, and `$display`/`$monitor`/`$finish` output toggles.
- **WaveViewer & `.vcd` Export:** Full interactive VCD waveform viewer and `.vcd` download button.
- **100% Serverless:** Runs the real CAS C++ simulator compiled to WebAssembly (`cas.wasm`) inside your browser.
