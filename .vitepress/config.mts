import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'CAS',
  description: 'Cycle Accurate Simulator — In-Browser SystemVerilog & SVA Simulation Studio',
  base: '/light-simulator/',
  cleanUrls: true,
  appearance: 'force-dark',
  themeConfig: {
    siteTitle: 'CAS // Light Simulator',
    nav: [
      { text: 'Home', link: '/' },
      { text: 'CAS Studio', link: '/studio' },
      { text: 'Examples', link: '/examples' },
      { text: 'SEREPA', link: 'https://serepa-core.github.io/serepa-site/' }
    ],
    sidebar: [
      {
        text: 'Workspace',
        items: [
          { text: 'CAS Studio IDE', link: '/studio' },
          { text: 'Built-in Examples', link: '/examples' }
        ]
      }
    ],
    search: {
      provider: 'local'
    },
    footer: {
      message: 'CAS — Cycle Accurate Simulator (WebAssembly Edition)',
      copyright: 'SEREPA-Core'
    }
  }
})
