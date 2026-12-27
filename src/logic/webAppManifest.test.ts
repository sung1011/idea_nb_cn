import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('web app manifest, versions, and icon assets', () => {
  it('keeps package.json, versions.json, manifest, and index.html aligned for /idea_nb_cn/', () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
      version: string
    }
    const versions = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/versions.json'), 'utf8'),
    ) as { version: string }[]
    const manifest = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8'),
    ) as {
      name: string
      short_name: string
      start_url: string
      scope: string
      icons: { src: string }[]
    }
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')

    expect(pkg.version).toBe('0.12.0')
    expect(versions[0]?.version).toBe(pkg.version)
    expect(manifest.name).toBe('一起认')
    expect(manifest.short_name).toBe('一起认')
    expect(manifest.start_url).toBe('/idea_nb_cn/')
    expect(manifest.scope).toBe('/idea_nb_cn/')
    expect(html).toContain('<title>一起认</title>')
    expect(html).toContain('/idea_nb_cn/manifest.webmanifest')
    expect(existsSync(resolve(process.cwd(), 'public/sw.js'))).toBe(true)

    for (const icon of ['favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
      expect(existsSync(resolve(process.cwd(), `public/icons/${icon}`))).toBe(true)
    }
  })
})
