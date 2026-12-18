import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'CLS',
  description: 'CAS Light Simulator — In-Browser SystemVerilog, SVA & VCD Simulation Studio',
  base: '/light-simulator/',
  cleanUrls: true,
  appearance: 'force-dark',
  themeConfig: {
    siteTitle: 'CLS // CAS Light Simulator',
    nav: [
      { text: 'Home', link: '/' },
      { text: 'CLS Studio', link: '/studio' },
      { text: 'Examples', link: '/examples' },
      { text: 'SEREPA', link: 'https://serepa-core.github.io/serepa-site/' }
    ],
    sidebar: [
      {
        text: 'CAS Light Simulator',
        items: [
          { text: 'CLS Studio IDE', link: '/studio' },
          { text: 'Built-in Examples', link: '/examples' }
        ]
      }
    ],
    search: {
      provider: 'local'
    },
    footer: {
      message: 'CLS — CAS Light Simulator (WebAssembly Edition)',
      copyright: 'SEREPA-Core'
    }
  }
})
