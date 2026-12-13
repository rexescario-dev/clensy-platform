// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FormDialog } from './dialogs/form-dialog';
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

// #272 O-1 (spec §6.3 invariant 2, revision 5; §7.3 item 1.4). Geometry is
// stubbed as in form-dialog.test.tsx: the content area spans viewport
// y 100–300, 200px visible, with 4px scroll padding. A rows=3 textarea with
// the app's classes measures 78px in Chromium; the stubs use a round 80px,
// and no result depends on the exact height. These cases need no pointer,
// so the clock is not faked; each test starts with a window blur and a key press, so earlier presses in the
// file cannot make its focus pointer-originated.
describe('Modal focus visibility (#272 O-1)', () => {
  function rect(top: number, height: number): DOMRect {
    return { bottom: top + height, height, left: 0, right: 300, toJSON: () => ({}), top, width: 300, x: 0, y: top } as DOMRect;
  }

  function stubRegion(area: HTMLElement, overflow = true) {
    Object.defineProperty(area, 'clientHeight', { configurable: true, value: 200 });
    Object.defineProperty(area, 'scrollHeight', { configurable: true, value: overflow ? 1000 : 200 });
    area.style.scrollPaddingTop = '4px';
    area.style.scrollPaddingBottom = '4px';
    area.getBoundingClientRect = () => rect(100, 200);
    area.scrollTo = ((options: ScrollToOptions) => {
      area.scrollTop = options.top ?? area.scrollTop;
    }) as typeof area.scrollTo;
  }

  function paintVoidLike(): { area: HTMLElement; reason: HTMLTextAreaElement } {
    act(() =>
      root.render(
        <Modal open onClose={() => {}} title="Void">
          <input aria-label="Amount" />
          <textarea aria-label="Reason" rows={3} />
        </Modal>,
      ),
    );
    const area = panel().querySelector<HTMLElement>('[data-modal-content]')!;
    stubRegion(area);
    const reason = panel().querySelector<HTMLTextAreaElement>('textarea')!;
    reason.getBoundingClientRect = () => rect(280, 80); // partly below: bottom 360, visible to 296
    return { area, reason };
  }

  function tabTo(element: HTMLElement) {
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
      element.focus();
    });
    expect(document.activeElement).toBe(element);
  }

  beforeEach(() => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
  });

  it('pads the content area so the browser stops 4px short of its edge', () => {
    const area = panel().querySelector<HTMLElement>('[data-modal-content]')!;
    expect(area.classList).toContain('scroll-py-1');
    expect(area.classList).toContain('p-1');
  });

  it('shows a textarea partly below the content area whole when the keyboard moves focus down to it', () => {
    const { area, reason } = paintVoidLike();
    tabTo(reason);
    expect(area.scrollTop).toBe(64);
  });

  it('shows a textarea partly above the content area whole when the keyboard moves focus up to it', () => {
    const { area, reason } = paintVoidLike();
    area.scrollTop = 500;
    reason.getBoundingClientRect = () => rect(90, 80); // top 90, visible from 104
    tabTo(reason);
    expect(area.scrollTop).toBe(486);
  });

  it('scrolls only the content area: not the page, the panel or anything else', () => {
    const { area, reason } = paintVoidLike();
    const page = document.scrollingElement ?? document.documentElement;
    const scrolls: string[] = [];
    for (const element of [page, panel(), panel().parentElement!]) {
      element.scrollTo = (() => scrolls.push(element.tagName)) as typeof element.scrollTo;
    }
    tabTo(reason);
    expect(area.scrollTop).toBe(64);
    expect(scrolls).toEqual([]);
    expect(page.scrollTop).toBe(0);
    expect(panel().scrollTop).toBe(0);
  });

  it('divides the geometric gap by the rendered-to-layout scale (CSS zoom)', () => {
    const { area, reason } = paintVoidLike();
    Object.defineProperty(area, 'clientHeight', { configurable: true, value: 100 });
    Object.defineProperty(area, 'offsetHeight', { configurable: true, value: 100 });
    tabTo(reason); // scale 2: limit 300 − 4·2 = 292, gap 68, scroll 34
    expect(area.scrollTop).toBe(34);
  });

  it('scales the top scroll padding too when it scrolls up (CSS zoom)', () => {
    const { area, reason } = paintVoidLike();
    Object.defineProperty(area, 'clientHeight', { configurable: true, value: 100 });
    Object.defineProperty(area, 'offsetHeight', { configurable: true, value: 100 });
    area.scrollTop = 500;
    reason.getBoundingClientRect = () => rect(90, 80);
    tabTo(reason); // scale 2: limit 100 + 4·2 = 108, gap −18, scroll −9
    expect(area.scrollTop).toBe(491);
  });

  it('scrolls only the nearest region: the FormDialog region, not the Modal content area around it', () => {
    act(() =>
      root.render(
        <FormDialog open onClose={() => {}} title="Notes" onSubmit={() => {}} submitLabel="Save">
          <input aria-label="Name" />
          <textarea aria-label="Notes" rows={3} />
        </FormDialog>,
      ),
    );
    const outer = panel().querySelector<HTMLElement>('[data-modal-content]')!;
    const inner = panel().querySelector<HTMLElement>('[data-dialog-scroll]')!;
    stubRegion(outer);
    stubRegion(inner);
    const notes = panel().querySelector<HTMLTextAreaElement>('textarea')!;
    notes.getBoundingClientRect = () => rect(280, 80);
    tabTo(notes);
    expect(inner.scrollTop).toBe(64);
    expect(outer.scrollTop).toBe(0);
  });

  it('does not correct a textarea that belongs to another dialog inside the content area (guard) [C]', () => {
    act(() =>
      root.render(
        <Modal open onClose={() => {}} title="Outer">
          <div role="dialog" aria-label="Drawer">
            <textarea aria-label="Drawer notes" rows={3} />
          </div>
        </Modal>,
      ),
    );
    const area = panel().querySelector<HTMLElement>('[data-modal-content]')!;
    stubRegion(area);
    const notes = area.querySelector<HTMLTextAreaElement>('textarea')!;
    notes.getBoundingClientRect = () => rect(280, 80);
    tabTo(notes);
    expect(area.scrollTop).toBe(0);
  });
});
