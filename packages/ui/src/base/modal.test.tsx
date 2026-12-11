// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Modal } from './modal';

// #272 spec §6: the panel is capped at the viewport and its content area
// scrolls; the title stays outside it. jsdom has no layout, so structure and
// classes are asserted; the browser check in the #272 plan covers layout.
// Tests marked [C] are characterization tests: they pin behavior that was
// already correct before #272.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function paint() {
  act(() =>
    root.render(
      <Modal open onClose={() => {}} title="Details">
        <p>Body</p>
      </Modal>,
    ),
  );
}

function panel(): HTMLElement {
  return document.querySelector<HTMLElement>('[role="dialog"]')!;
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  paint();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('Modal height (#272)', () => {
  it('caps the panel at the viewport height less the overlay padding', () => {
    for (const token of ['flex', 'flex-col', 'max-h-[calc(100dvh-2rem)]']) {
      expect(panel().classList).toContain(token);
    }
  });

  it('scrolls a content area that holds the children and not the title', () => {
    const areas = panel().querySelectorAll<HTMLElement>('[data-modal-content]');
    expect(areas).toHaveLength(1);
    const area = areas[0];
    for (const token of ['min-h-0', 'flex-1', 'flex', 'flex-col', 'overflow-y-auto', 'p-1', '-mx-1']) {
      expect(area.classList).toContain(token);
    }
    expect(area.textContent).toBe('Body');
    const title = panel().querySelector('h2')!;
    expect(area.contains(title)).toBe(false);
    expect(title.classList).toContain('shrink-0');
    expect(area.hasAttribute('tabindex')).toBe(false);
  });

  it('keeps its role, labelling, width and place under the overlay [C]', () => {
    const dialog = panel();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('tabindex')).toBe('-1');
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent).toBe('Details');
    for (const token of ['w-full', 'max-w-lg', 'p-6']) {
      expect(dialog.classList).toContain(token);
    }
    for (const token of ['fixed', 'inset-0', 'p-4']) {
      expect(dialog.parentElement!.classList).toContain(token);
    }
  });
});
