// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom/vitest';
import {vi} from 'vitest';
// Keep existing Jest-style assertions and mocks while running the same cases in Vitest.
globalThis.jest=vi;

// jsdom has no media playback engine; playback itself is checked in the browser.
Object.defineProperty(HTMLMediaElement.prototype, 'play', {
  configurable: true, value: jest.fn().mockResolvedValue(undefined)
});
Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
  configurable: true, value: jest.fn()
});
