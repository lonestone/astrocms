import { describe, expect, it } from 'vitest'
import {
  combineFrontmatterAndBody,
  extractBody,
  extractRawFrontmatter,
  parseFileFrontmatter,
  parseFrontmatterYaml,
  serializeFrontmatterYaml,
} from '../shared/frontmatter.js'

describe('extractRawFrontmatter', () => {
  it('extracts the YAML block between fences', () => {
    expect(extractRawFrontmatter('---\ntitle: Hi\n---\nbody')).toBe('title: Hi')
  })

  it('tolerates leading whitespace and blank lines', () => {
    expect(extractRawFrontmatter('\n\n  ---\na: 1\n---\nx')).toBe('a: 1')
  })

  it('handles CRLF line endings', () => {
    expect(extractRawFrontmatter('---\r\ntitle: Hi\r\n---\r\nbody')).toBe('title: Hi')
  })

  it('returns undefined without frontmatter', () => {
    expect(extractRawFrontmatter('# Just a heading')).toBeUndefined()
  })

  it('does not match a closing fence deeper in the document', () => {
    // The regex is non-greedy, so the first `---` line wins.
    expect(extractRawFrontmatter('---\na: ---\nb: 2\n---\nbody')).toBe('a: ---\nb: 2')
  })
})

describe('extractBody', () => {
  it('strips frontmatter and one following newline', () => {
    expect(extractBody('---\ntitle: Hi\n---\nbody here')).toBe('body here')
  })

  it('keeps a blank line when the author left one', () => {
    expect(extractBody('---\ntitle: Hi\n---\n\nbody here')).toBe('\nbody here')
  })

  it('leaves documents without frontmatter untouched', () => {
    expect(extractBody('plain body')).toBe('plain body')
  })
})

describe('parseFrontmatterYaml', () => {
  it('parses mappings', () => {
    expect(parseFrontmatterYaml('title: Hi\ntags:\n  - a\n  - b')).toEqual({
      title: 'Hi',
      tags: ['a', 'b'],
    })
  })

  it('returns an empty object for non-object documents', () => {
    expect(parseFrontmatterYaml('just a string')).toEqual({})
    expect(parseFrontmatterYaml('')).toEqual({})
  })
})

describe('serializeFrontmatterYaml', () => {
  it('drops empty scalars and empty arrays', () => {
    expect(
      serializeFrontmatterYaml({ a: 1, b: '', c: null, d: undefined, e: [], f: [1] })
    ).toBe('a: 1\nf:\n  - 1')
  })

  it('returns an empty string when nothing remains', () => {
    expect(serializeFrontmatterYaml({ a: '', b: [] })).toBe('')
  })
})

describe('combineFrontmatterAndBody', () => {
  it('round-trips the frontmatter block through extract/parse', () => {
    const doc = combineFrontmatterAndBody({ title: 'Hi', tags: ['a'] }, 'body')
    expect(extractRawFrontmatter(doc)).toBe('title: Hi\ntags:\n  - a')
    // combineFrontmatterAndBody leaves a blank line, which extractBody
    // preserves as a leading newline.
    expect(extractBody(doc)).toBe('\nbody')
  })

  it('returns just the body when there is no frontmatter', () => {
    expect(combineFrontmatterAndBody({}, 'body')).toBe('body')
  })
})

describe('parseFileFrontmatter', () => {
  it('parses markdown fences', () => {
    expect(parseFileFrontmatter('---\na: 1\n---\nbody', '.md')).toEqual({ a: 1 })
    expect(parseFileFrontmatter('---\na: 1\n---\nbody', '.mdx')).toEqual({ a: 1 })
  })

  it('parses whole yaml documents', () => {
    expect(parseFileFrontmatter('a: 1', '.yaml')).toEqual({ a: 1 })
    expect(parseFileFrontmatter('a: 1', '.yml')).toEqual({ a: 1 })
  })

  it('parses json documents', () => {
    expect(parseFileFrontmatter('{"a":1}', '.json')).toEqual({ a: 1 })
  })

  it('returns an empty object on invalid content', () => {
    expect(parseFileFrontmatter('{invalid', '.json')).toEqual({})
    expect(parseFileFrontmatter('a: [', '.yaml')).toEqual({})
  })

  it('returns an empty object for unsupported extensions', () => {
    expect(parseFileFrontmatter('---\na: 1\n---\nbody', '.txt')).toEqual({})
  })
})