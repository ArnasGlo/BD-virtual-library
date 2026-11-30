import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import i18n from '../i18n/index.ts'

// Testing Library only cleans up on its own when test globals are enabled; they are not.
afterEach(cleanup)

// Tests read the Lithuanian text; one that switches to English switches back here.
afterEach(() => i18n.changeLanguage('lt'))

// jsdom lacks these browser APIs; Mantine calls them on render.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub

// Select's dropdown scrolls the selected option into view.
Element.prototype.scrollIntoView = vi.fn()
