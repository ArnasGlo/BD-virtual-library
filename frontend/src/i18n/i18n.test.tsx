import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fireEvent, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter.tsx'
import en from './en.json'
import i18n, { localeTag } from './index.ts'
import LanguageSwitch from './LanguageSwitch.tsx'
import lt from './lt.json'

// Every leaf as "a.b.c", so the two files can be compared key by key.
function keys(tree: object, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'object'
      ? keys(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  )
}

function placeholders(tree: object): Record<string, string[]> {
  return Object.fromEntries(
    keys(tree).map((key) => {
      const value = key
        .split('.')
        .reduce<unknown>(
          (node, part) => (node as Record<string, unknown>)[part],
          tree,
        ) as string
      return [
        key,
        [...value.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort(),
      ]
    }),
  )
}

test('Lithuanian and English have the same keys', () => {
  expect(keys(en).sort()).toEqual(keys(lt).sort())
})

test('each English text uses the same placeholders as the Lithuanian one', () => {
  expect(placeholders(en)).toEqual(placeholders(lt))
})

test('every message key the backend sends has a text in both languages', () => {
  const source = readFileSync(
    // Tests run from the frontend folder; the backend sits next to it in the repo.
    resolve(
      process.cwd(),
      '../backend/src/Library.Api/Services/MessageKeys.cs',
    ),
    'utf8',
  )
  const backendKeys = [...source.matchAll(/=\s*"([^"]+)";/g)].map((m) => m[1])

  expect(backendKeys.length).toBeGreaterThan(40)
  const errorKeys = keys(lt.errors)
  expect(backendKeys.filter((key) => !errorKeys.includes(key))).toEqual([])
})

test('the switch changes the language, remembers it and sets the page language', async () => {
  renderWithRouter(<LanguageSwitch />)

  fireEvent.click(screen.getByText('EN'))

  expect(i18n.language).toBe('en')
  expect(localStorage.getItem('viko-library.language')).toBe('en')
  expect(document.documentElement.lang).toBe('en')
  expect(localeTag()).toBe('en-GB')
})
