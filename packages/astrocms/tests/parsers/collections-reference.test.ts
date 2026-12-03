import { mkdir, mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'

/**
 * A content.config.ts using reference() from 'astro:content', chained with
 * .optional() or wrapped in z.array(), parses and exposes the reference as a
 * string field (the id of the referenced entry).
 */

const CONFIG = `
import { defineCollection, reference } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const authors = defineCollection({
  loader: glob({ pattern: '**/*.md', base: 'src/content/authors' }),
  schema: z.object({ name: z.string() }),
})

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: 'src/content/blog' }),
  schema: z.object({
    title: z.string(),
    author: reference('authors').optional(),
    reviewer: reference('authors'),
    related: z.array(reference('blog')).default([]),
  }),
})

export const collections = { authors, blog }
`

let root: string | undefined

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

afterAll(async () => {
  if (root) await rm(root, { recursive: true, force: true })
})

describe('parseCollections with reference()', () => {
  it('parses references as string fields', async () => {
    root = await mkdtemp(join(tmpdir(), 'astrocms-reference-'))
    await mkdir(join(root, 'src'), { recursive: true })
    await writeFile(join(root, 'src/content.config.ts'), CONFIG, 'utf-8')

    vi.stubEnv('ASTROCMS_ROOT', root)
    vi.resetModules()
    const { getCollections } = await import('../../backend/parsers/collections.js')
    const { collections, error } = await getCollections()

    expect(error).toBeUndefined()
    expect(collections.blog.schema).toEqual([
      { name: 'title', type: 'string', required: true },
      { name: 'author', type: 'string', required: false },
      { name: 'reviewer', type: 'string', required: true },
      { name: 'related', type: 'string-array', required: false },
    ])
  })
})
