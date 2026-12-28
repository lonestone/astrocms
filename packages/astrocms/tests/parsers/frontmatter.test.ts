import { mkdtemp, rm, utimes, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  getFrontmatter,
  getByPath,
} from '../../backend/parsers/frontmatter.js'

const root = join(await mkdtemp(join(tmpdir(), 'astrocms-pf-')), 'site.md')
afterAll(() => rm(join(root, '..'), { recursive: true, force: true }))

async function writeWithMtime(content: string, mtime: Date) {
  await writeFile(root, content, 'utf-8')
  await utimes(root, mtime, mtime)
}

describe('getFrontmatter', () => {
  it('parses frontmatter of a markdown file', async () => {
    await writeWithMtime('---\ntitle: Hi\ntags:\n  - a\n---\nbody', new Date('2026-01-01T00:00:00Z'))
    expect(await getFrontmatter(root)).toEqual({ title: 'Hi', tags: ['a'] })
  })

  it('serves the cached value while mtime is unchanged', async () => {
    // Same mtime but different content on disk: the cache must win.
    await writeWithMtime('---\ntitle: Second\n---\nbody', new Date('2026-01-01T00:00:00Z'))
    expect(await getFrontmatter(root)).toEqual({ title: 'Hi', tags: ['a'] })
  })

  it('re-parses when the mtime changes', async () => {
    await writeWithMtime('---\ntitle: Third\n---\nbody', new Date('2026-02-02T00:00:00Z'))
    expect(await getFrontmatter(root)).toEqual({ title: 'Third' })
  })

  it('returns an empty object for missing files', async () => {
    expect(await getFrontmatter(join(root, '..', 'nope.md'))).toEqual({})
  })
})

describe('getByPath', () => {
  const obj = { a: { b: { c: 1 } }, list: [1, 2] }

  it('resolves dotted paths', () => {
    expect(getByPath(obj, 'a.b.c')).toBe(1)
    expect(getByPath(obj, 'list')).toEqual([1, 2])
  })

  it('returns undefined for missing or non-object levels', () => {
    expect(getByPath(obj, 'a.x.c')).toBeUndefined()
    expect(getByPath(obj, 'a.b.c.d')).toBeUndefined()
    expect(getByPath(null, 'a')).toBeUndefined()
  })
})