// @vitest-environment node
import { describe, expect, it } from 'vitest'

/**
 * **The engine is framework-free and offline, checked rather than asserted.**
 *
 * CLAUDE.md: "Le moteur de simulation (src/simulation/) n'importe jamais
 * React et ne fait aucun appel réseau." `simulation/index.ts` says the same in
 * its docstring. Nothing checked either sentence — the pattern REPRISE keeps
 * recording, a rule written down and no mechanism behind it.
 *
 * Every non-test, non-dev source under `src/simulation/` is read as text and
 * must not import React, the DOM layers of this app, or reach for any network
 * primitive. The dev scripts and tests are exempt: they are tooling that
 * reads the screens' pure builders on purpose.
 */
const SOURCES = import.meta.glob('/src/simulation/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const FORBIDDEN_IMPORT = /from\s+['"](react|react-dom|react-router-dom|motion)(\/[^'"]*)?['"]|from\s+['"][./]*\/(features|pages|components)\//
const NETWORK = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\s*\(|new\s+(WebSocket|EventSource|XMLHttpRequest)\b/

function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
}

describe('the engine stays an engine', () => {
  const files = Object.entries(SOURCES).filter(
    ([path]) => !/\.test\.ts$/.test(path) && !path.includes('/dev/') && !path.includes('/testing/'),
  )

  it('found the engine', () => {
    expect(files.length).toBeGreaterThan(50)
  })

  it('imports no React and no screen code', () => {
    expect(files.filter(([, source]) => FORBIDDEN_IMPORT.test(code(source))).map(([path]) => path)).toEqual([])
  })

  it('makes no network call', () => {
    expect(files.filter(([, source]) => NETWORK.test(code(source))).map(([path]) => path)).toEqual([])
  })

  it('sees what it is looking for', () => {
    expect(FORBIDDEN_IMPORT.test("import { useState } from 'react'")).toBe(true)
    expect(FORBIDDEN_IMPORT.test("import x from '../../features/meeting/order.ts'")).toBe(true)
    expect(NETWORK.test('await fetch(url)')).toBe(true)
    expect(FORBIDDEN_IMPORT.test("import { x } from './react-ish.ts'")).toBe(false)
  })
})
