---
layout: home

hero:
  name: "CAS"
  text: "Cycle Accurate Simulator Studio"
  tagline: "Full IEEE 1800 SystemVerilog, SVA assertions, VCD waveform viewer, and compiler telemetry — running 100% in your browser via WebAssembly."
  actions:
    - theme: brand
      text: Launch CAS Studio
      link: /studio
    - theme: alt
      text: Built-in Examples
      link: /examples
    - theme: alt
      text: SEREPA Architecture
      link: https://serepa-core.github.io/serepa-site/

features:
  - title: Full CAS Studio Interface
    details: Dual-pane Monaco SystemVerilog editor for testbench and RTL, project explorer, compiler flags, and live console with clickable source error links.
  - title: 100% Client-Side WebAssembly
    details: Powered by the CAS C++ frontend, elaborator, bytecode compiler, and stratified event scheduler compiled to WebAssembly — zero backend server required.
  - title: Built-In VCD WaveViewer
    details: Auto-injected or manual $dumpfile/$dumpvars VCD capture with hierarchical signal tree, zoomable canvas renderer, cursors, and .vcd export.
  - title: Profiler & Phase Telemetry
    details: Real-time elaboration topology, net/process/slice counts, scheduler delta/NBA metrics, and 5-phase compiler trace inside the Inspector sidebar.
---
