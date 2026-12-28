import { describe, expect, it } from 'vitest'
import { matchGlob } from '../../backend/parsers/glob.js'

describe('matchGlob', () => {
  it('matches ** across directories', () => {
    expect(matchGlob('blog/2026/post.md', 'blog/**/*.md')).toBe(true)
    expect(matchGlob('about.md', 'blog/**/*.md')).toBe(false)
  })

  it('matches * within one directory level only', () => {
    expect(matchGlob('blog/post.md', 'blog/*.md')).toBe(true)
    expect(matchGlob('blog/2026/post.md', 'blog/*.md')).toBe(false)
  })

  it('matches brace groups', () => {
    expect(matchGlob('page.mdx', '*.{md,mdx}')).toBe(true)
    expect(matchGlob('page.txt', '*.{md,mdx}')).toBe(false)
  })

  it('accepts an array of patterns', () => {
    expect(matchGlob('docs/a.md', ['blog/*.md', 'docs/*.md'])).toBe(true)
    expect(matchGlob('other/a.md', ['blog/*.md', 'docs/*.md'])).toBe(false)
  })

  it('matches character classes and negations', () => {
    expect(matchGlob('post1.md', 'post[0-9].md')).toBe(true)
    expect(matchGlob('postA.md', 'post[^0-9].md')).toBe(true)
  })
})