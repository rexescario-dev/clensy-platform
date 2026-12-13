// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Modal } from '../modal';
import { FormDialog } from './form-dialog';

// #180 (Dashboard UX Foundation, Amendment #180 §8.3): while a `FormDialog`
// is submitting it refuses every user-initiated dismissal, with no feedback
// and no replay; a topmost submitting `FormDialog` consumes Escape. The
// fixture's `onClose` handlers really close their dialog, so "stays open" is
// observable in the DOM, and `closes` records every `onClose` call. Tests
// marked [C] are characterization tests: they pin behavior that was already
// correct before #180.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const state = { formOpen: false, message: null as string | null, modalOpen: false, submitting: false };
let closes: string[] = [];
let submits = 0;
let container: HTMLDivElement;
let root: Root;

function cancel(): HTMLButtonElement {
  return [...formDialog()!.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent === 'Cancel',
  )!;
}

function clickBackdrop(dialog: HTMLElement) {
  act(() => dialog.parentElement!.click());
}

function dialogs(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')];
}

function Fixture() {
  return (
    <>
      <button type="button">Trigger</button>
      <Modal
        open={state.modalOpen}
        onClose={() => {
          closes.push('modal');
          state.modalOpen = false;
          root.render(<Fixture />);
        }}
        title="Under"
      >
        <button type="button">Under action</button>
      </Modal>
      <FormDialog
        open={state.formOpen}
        onClose={() => {
          closes.push('form');
          state.formOpen = false;
          root.render(<Fixture />);
        }}
        title="Edit"
        onSubmit={() => {
          submits += 1;
        }}
        submitLabel="Save"
        submitting={state.submitting}
        pinnedMessage={state.message === null ? undefined : <p role="alert">{state.message}</p>}
      >
        <input aria-label="Name" />
      </FormDialog>
    </>
  );
}

function formDialog(): HTMLElement | null {
  return dialogs().find((dialog) => dialog.querySelector('form')) ?? null;
}

function nameField(): HTMLInputElement {
  return document.querySelector<HTMLInputElement>('input[aria-label="Name"]')!;
}

function openForm(submitting: boolean) {
  state.formOpen = true;
  state.submitting = submitting;
  paint();
}

function paint() {
  act(() => root.render(<Fixture />));
}

function pressEscapeIn(element: HTMLElement) {
  act(() => element.focus());
  expect(document.activeElement).toBe(element);
  act(() => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  });
}

function trigger(): HTMLButtonElement {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent === 'Trigger',
  )!;
}

function underAction(): HTMLButtonElement {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent === 'Under action',
  )!;
}

function underDialog(): HTMLElement | null {
  return dialogs().find((dialog) => !dialog.querySelector('form')) ?? null;
}

beforeEach(() => {
  state.formOpen = false;
  state.modalOpen = false;
  state.submitting = false;
  state.message = null;
  submits = 0;
  closes = [];
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  paint();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('FormDialog dismissal (#180)', () => {
  it('closes on Escape when idle [C]', () => {
    openForm(false);
    pressEscapeIn(nameField());
    expect(closes).toEqual(['form']);
    expect(formDialog()).toBeNull();
  });

  it('closes on a backdrop click when idle [C]', () => {
    openForm(false);
    clickBackdrop(formDialog()!);
    expect(closes).toEqual(['form']);
    expect(formDialog()).toBeNull();
  });

  it('closes on Cancel when idle [C]', () => {
    openForm(false);
    act(() => cancel().click());
    expect(closes).toEqual(['form']);
    expect(formDialog()).toBeNull();
  });

  it('ignores Escape while submitting', () => {
    openForm(true);
    pressEscapeIn(nameField());
    expect(closes).toEqual([]);
    expect(formDialog()).not.toBeNull();
  });

  it('ignores a backdrop click while submitting', () => {
    openForm(true);
    clickBackdrop(formDialog()!);
    expect(closes).toEqual([]);
    expect(formDialog()).not.toBeNull();
  });

  it('keeps Cancel disabled while submitting [C]', () => {
    openForm(true);
    expect(cancel().disabled).toBe(true);
    act(() => cancel().click());
    expect(closes).toEqual([]);
    expect(formDialog()).not.toBeNull();
  });

  it('changes nothing visible when it refuses a dismissal', () => {
    openForm(true);
    act(() => nameField().focus());
    const before = document.body.innerHTML;
    pressEscapeIn(nameField());
    clickBackdrop(formDialog()!);
    expect(document.body.innerHTML).toBe(before);
    expect(closes).toEqual([]);
  });

  it('still closes when the caller sets open to false while submitting, and restores focus [C]', () => {
    act(() => trigger().focus());
    openForm(true);
    state.formOpen = false;
    paint();
    expect(formDialog()).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(closes).toEqual([]);
  });

  it('does not replay a refused Escape when submitting ends', () => {
    openForm(true);
    pressEscapeIn(nameField());
    state.submitting = false;
    paint();
    expect(closes).toEqual([]);
    expect(formDialog()).not.toBeNull();
  });

  it('closes on Escape and the backdrop again once submitting is false [C]', () => {
    openForm(true);
    state.submitting = false;
    paint();
    pressEscapeIn(nameField());
    expect(closes).toEqual(['form']);
    openForm(false);
    clickBackdrop(formDialog()!);
    expect(closes).toEqual(['form', 'form']);
  });

  it('consumes Escape when the submitting FormDialog is on top', () => {
    state.modalOpen = true;
    paint();
    openForm(true);
    pressEscapeIn(nameField());
    expect(closes).toEqual([]);
    expect(formDialog()).not.toBeNull();
    expect(underDialog()).not.toBeNull();
  });

  it('lets Escape close a dialog on top of a submitting FormDialog [C]', () => {
    openForm(true);
    state.modalOpen = true;
    paint();
    pressEscapeIn(underAction());
    expect(closes).toEqual(['modal']);
    expect(formDialog()).not.toBeNull();
  });

  it('closes only the top FormDialog when idle and stacked [C]', () => {
    state.modalOpen = true;
    paint();
    openForm(false);
    pressEscapeIn(nameField());
    expect(closes).toEqual(['form']);
    expect(underDialog()).not.toBeNull();
  });
});

describe('FormDialog height (#272)', () => {
  function region(): HTMLElement {
    const regions = formDialog()!.querySelectorAll<HTMLElement>('[data-dialog-scroll]');
    expect(regions).toHaveLength(1);
    return regions[0];
  }

  function save(): HTMLButtonElement {
    return [...formDialog()!.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === 'Save',
    )!;
  }

  it('scrolls the children in one region, with the action row outside it', () => {
    openForm(false);
    const scroll = region();
    for (const token of ['min-h-0', 'flex-1', 'flex', 'flex-col', 'gap-4', 'overflow-y-auto']) {
      expect(scroll.classList).toContain(token);
    }
    expect(scroll.hasAttribute('tabindex')).toBe(false);
    expect(scroll.contains(nameField())).toBe(true);
    expect(scroll.contains(cancel())).toBe(false);
    expect(scroll.contains(save())).toBe(false);
    const form = formDialog()!.querySelector('form')!;
    for (const token of ['flex', 'min-h-0', 'flex-1', 'flex-col']) {
      expect(form.classList).toContain(token);
    }
    expect(cancel().parentElement!.classList).toContain('shrink-0');
  });

  it('shows a pinned message outside the region and before the action row', () => {
    state.message = 'Unable to save.';
    openForm(false);
    const alert = formDialog()!.querySelector<HTMLElement>('[role="alert"]')!;
    expect(alert.textContent).toBe('Unable to save.');
    expect(region().contains(alert)).toBe(false);
    expect(formDialog()!.querySelector('form')!.contains(alert)).toBe(true);
    expect(region().compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alert.compareDocumentPosition(cancel()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alert.closest('[data-dialog-message]')!.classList).toContain('shrink-0');
  });

  it('renders no message wrapper without a pinned message [C]', () => {
    openForm(false);
    expect(formDialog()!.querySelector('[data-dialog-message]')).toBeNull();
  });

  it('submits from its submit button, which stays inside the form [C]', () => {
    openForm(false);
    expect(save().type).toBe('submit');
    expect(formDialog()!.querySelector('form')!.contains(save())).toBe(true);
    act(() => save().click());
    expect(submits).toBe(1);
  });
});

// #272 O-1 (spec §6.3 invariant 2, revision 5; §7.3 item 1.4). jsdom has no
// layout, so the region's geometry is stubbed: it spans viewport y 100–300,
// 200px visible, with the 4px scroll padding scroll-py-1 gives it in the
// browser (inline here, since jsdom has no Tailwind). A rows=3 textarea with
// the app's classes measures 78px in Chromium; the stubs use a round 80px,
// and no result depends on the exact height. jsdom has no Element.scrollTo,
// so the region gets one that sets scrollTop. The press tracker is shared by the module for the whole file,
// so the fake clock is installed once for this block (fake performance.now()
// restarts at 0 on each install and must only move forward), and every test
// starts with no touch held, a window blur (clears held presses) and the
// clock 60s past any earlier press or key press.
describe('FormDialog focus visibility (#272 O-1)', () => {
  function rect(top: number, height: number): DOMRect {
    return { bottom: top + height, height, left: 0, right: 300, toJSON: () => ({}), top, width: 300, x: 0, y: top } as DOMRect;
  }

  function openNotes(overflow = true): {
    label: HTMLLabelElement;
    name: HTMLInputElement;
    notes: HTMLTextAreaElement;
    region: HTMLElement;
  } {
    act(() =>
      root.render(
        <FormDialog open onClose={() => {}} title="Address" onSubmit={() => {}} submitLabel="Save">
          <input aria-label="Name" />
          <label htmlFor="notes">Notes</label>
          <textarea id="notes" rows={3} />
        </FormDialog>,
      ),
    );
    const region = document.querySelector<HTMLElement>('[data-dialog-scroll]')!;
    Object.defineProperty(region, 'clientHeight', { configurable: true, value: 200 });
    Object.defineProperty(region, 'scrollHeight', { configurable: true, value: overflow ? 1000 : 200 });
    region.style.scrollPaddingTop = '4px';
    region.style.scrollPaddingBottom = '4px';
    region.getBoundingClientRect = () => rect(100, 200);
    region.scrollTo = ((options: ScrollToOptions) => {
      region.scrollTop = options.top ?? region.scrollTop;
    }) as typeof region.scrollTo;
    const notes = document.querySelector<HTMLTextAreaElement>('textarea')!;
    notes.getBoundingClientRect = () => rect(280, 80); // partly below: bottom 360, visible to 296
    return {
      label: document.querySelector<HTMLLabelElement>('label')!,
      name: document.querySelector<HTMLInputElement>('input[aria-label="Name"]')!,
      notes,
      region,
    };
  }

  function pointer(type: string, target: EventTarget, buttons: number, pointerType = 'mouse', pointerId = 1) {
    act(() => {
      target.dispatchEvent(new PointerEvent(type, { pointerId, bubbles: true, buttons, pointerType }));
    });
  }

  function click(target: EventTarget) {
    pointer('pointerdown', target, 1);
    pointer('pointerup', target, 0);
  }

  function drag(type: string, target: EventTarget) {
    // jsdom 29 has no DragEvent; the tracker reads only the event type.
    act(() => {
      target.dispatchEvent(new Event(type, { bubbles: true }));
    });
  }

  function touch(type: string, target: EventTarget, touches: number) {
    act(() => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'touches', { value: { length: touches } });
      target.dispatchEvent(event);
    });
  }

  function key(name: string, init: KeyboardEventInit = {}) {
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { ...init, key: name }));
    });
  }

  function focus(element: HTMLElement) {
    act(() => element.focus());
    expect(document.activeElement).toBe(element);
  }

  function wait(ms: number) {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    // A touchend with no touches left also resets the touch count directly,
    // so a test whose touch never ends cannot hold the next one.
    const touchEnd = new Event('touchend');
    Object.defineProperty(touchEnd, 'touches', { value: { length: 0 } });
    window.dispatchEvent(touchEnd);
    window.dispatchEvent(new Event('blur'));
    vi.advanceTimersByTime(60_000);
  });

  it('pads the region so the browser stops 4px short of its edge', () => {
    openForm(false);
    const region = document.querySelector<HTMLElement>('[data-dialog-scroll]')!;
    expect(region.classList).toContain('scroll-py-1');
    expect(region.classList).toContain('p-1');
  });

  it('shows a textarea partly below the region whole at once when the keyboard moves focus down to it', () => {
    const { notes, region } = openNotes();
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('shows a textarea partly above the region whole at once on code focus', () => {
    const { notes, region } = openNotes();
    region.scrollTop = 500;
    notes.getBoundingClientRect = () => rect(90, 80); // top 90, visible from 104
    focus(notes);
    expect(region.scrollTop).toBe(486);
  });

  it('waits for a held press to end and then 500ms before showing a clicked textarea whole', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1);
    focus(notes);
    wait(2000);
    expect(region.scrollTop).toBe(0);
    pointer('pointerup', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('restarts the 500ms when another press starts within it (a double-click)', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(300);
    click(notes);
    wait(300);
    expect(region.scrollTop).toBe(0);
    wait(200);
    expect(region.scrollTop).toBe(64);
  });

  it('treats focus from a label click as pointer-originated', () => {
    const { label, notes, region } = openNotes();
    click(label);
    focus(notes);
    expect(region.scrollTop).toBe(0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('moves nothing during a double-click right after a mouse press held over 500ms', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1);
    focus(notes);
    wait(700);
    pointer('pointerup', notes, 0);
    wait(150);
    click(notes);
    wait(100);
    click(notes);
    expect(region.scrollTop).toBe(0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('keeps a drag-and-drop held through pointercancel and dragend until its drop', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    pointer('pointerdown', notes, 1);
    drag('dragstart', notes);
    pointer('pointercancel', notes, 1);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    drag('drop', notes);
    drag('dragend', notes);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('moves nothing after Escape cancels a drag while the button stays down', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    pointer('pointerdown', notes, 1);
    drag('dragstart', notes);
    pointer('pointercancel', notes, 1);
    drag('dragend', notes); // Escape: dragend with the button still down
    wait(1500);
    expect(region.scrollTop).toBe(0);
    pointer('pointerup', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('holds a drag the page never sees dropped until a buttonless move, delaying keyboard focus too', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name);
    pointer('pointercancel', name, 1);
    drag('dragend', name); // dropped outside the window: no drop, no pointerup
    key('Tab');
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointermove', document.body, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('ends the hold of a dragstart cancelled by page code at its pointerup', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name); // cancelled: no pointercancel, no dragend
    pointer('pointerup', name, 0);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('ends the hold of a drag whose dragend never reaches the document at the next buttonless move', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name);
    pointer('pointercancel', name, 1); // source removed: its dragend is not seen
    pointer('pointermove', document.body, 0);
    wait(500);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('treats focus arriving after a touch held over 500ms as pointer-originated', () => {
    const { notes, region } = openNotes();
    touch('touchstart', notes, 1);
    pointer('pointerdown', notes, 0, 'touch', 2);
    pointer('pointercancel', notes, 0, 'touch', 2); // a pan begins; the finger stays down
    wait(700);
    touch('touchend', notes, 0);
    focus(notes); // after touchend, then the compatibility mouse events
    act(() => {
      notes.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      notes.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      notes.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(region.scrollTop).toBe(0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('keeps a touch held from touchstart to touchend even after a pointercancel', () => {
    const { notes, region } = openNotes();
    touch('touchstart', notes, 1);
    pointer('pointercancel', notes, 0, 'touch', 2);
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    touch('touchend', notes, 0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('ends a held touch at touchcancel and waits 500ms from the cancellation, not from the touch start', () => {
    const { notes, region } = openNotes();
    touch('touchstart', notes, 1);
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0); // still held: nothing moves
    touch('touchcancel', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('clears a held touch on window blur, so the next keyboard focus is corrected at once', () => {
    const { name, notes, region } = openNotes();
    touch('touchstart', name, 1); // its touchend is never seen
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('keeps a mouse press held while it moves with the button down', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1);
    focus(notes);
    pointer('pointermove', notes, 1); // a drag-selection in progress
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointerup', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('does not restart the 500ms on a buttonless move that clears no press (hover)', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(300);
    pointer('pointermove', document.body, 0);
    wait(199);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('does not restart the 500ms on a pointercancel of a mouse pointer that is not held', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(300);
    pointer('pointercancel', document.body, 0, 'mouse', 7);
    wait(199);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('restarts the 500ms when a buttonless move clears a stale press', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1); // its pointerup is never seen
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointermove', document.body, 0); // the same mouse, no button held
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it.each(['mouse', 'pen'])('ends a %s press at its pointercancel and waits 500ms from it', (pointerType) => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1, pointerType, 3);
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointercancel', notes, 0, pointerType, 3);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('makes the next focus keyboard-originated after a key press, without shortening a pending wait', () => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    key('a');
    wait(100);
    expect(region.scrollTop).toBe(0);
    wait(400);
    expect(region.scrollTop).toBe(64);
    region.scrollTop = 0;
    focus(name);
    click(name);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('does not count modifier-only or IME-composition key presses as keyboard input', () => {
    const { notes, region } = openNotes();
    click(notes);
    key('Shift');
    key('a', { isComposing: true });
    key('Process', { keyCode: 229 });
    focus(notes);
    expect(region.scrollTop).toBe(0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('abandons a pending correction when a touch pan scrolls the region, and corrects the next keyboard focus afresh', () => {
    const { name, notes, region } = openNotes();
    touch('touchstart', notes, 1);
    touch('touchend', notes, 0);
    focus(notes);
    wait(100);
    act(() => {
      region.dispatchEvent(new Event('touchmove'));
      region.scrollTop = 40;
      region.dispatchEvent(new Event('scroll')); // within 150ms of the touch move
    });
    wait(1000);
    expect(region.scrollTop).toBe(40); // the user's scroll stands; no correction ran
    key('Tab');
    focus(name);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(104); // 40 + 64: a new focus is classified and corrected afresh
  });

  it('does not run an earlier pending correction when focus leaves and returns within the interval', () => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(100);
    focus(name);
    wait(100);
    key('Tab');
    focus(notes); // keyboard-originated: corrected at once
    expect(region.scrollTop).toBe(64);
    act(() => {
      region.scrollTop = 0; // reset, with no wheel or touch input
    });
    wait(1000);
    expect(region.scrollTop).toBe(0);
  });

  it("does not end a drag-and-drop press on another pointer's pointerup", () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    pointer('pointerdown', notes, 1);
    drag('dragstart', notes);
    pointer('pointercancel', notes, 1);
    pointer('pointerdown', document.body, 1, 'pen', 9);
    pointer('pointerup', document.body, 0, 'pen', 9);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    drag('drop', notes);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it("ends another pointer's own press on its pointercancel during a drag", () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    pointer('pointerdown', notes, 1);
    drag('dragstart', notes);
    pointer('pointercancel', notes, 1);
    pointer('pointerdown', document.body, 1, 'pen', 9);
    pointer('pointercancel', document.body, 1, 'pen', 9);
    wait(1000);
    expect(region.scrollTop).toBe(0); // the pen's cancel does not end the drag hold
    drag('drop', notes);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('ends a drag-and-drop press on a buttonless move of any mouse or pen, not only the dragging one', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name);
    pointer('pointercancel', name, 1);
    drag('dragend', name); // dropped where the page sees no drop
    key('Tab');
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointermove', document.body, 0, 'pen', 9); // another pointer, no buttons held
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('restarts the 500ms when the window loses focus during a held press, for the focus that returns', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1); // its pointerup is never seen
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    act(() => {
      notes.blur(); // as the browser does when the window loses focus
      window.dispatchEvent(new Event('blur'));
    });
    wait(100);
    focus(notes); // the window regains focus and the textarea with it
    expect(region.scrollTop).toBe(0); // pointer-originated: within 500ms of the blur that ended the press
    wait(399);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it.each(['wheel', 'touchmove'])('abandons a pending correction when the region scrolls 149ms after a %s', (input) => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    act(() => {
      region.dispatchEvent(new Event(input));
    });
    wait(149);
    act(() => {
      region.scrollTop = 40;
      region.dispatchEvent(new Event('scroll'));
    });
    wait(1000);
    expect(region.scrollTop).toBe(40); // the user's scroll stands
    key('Tab');
    focus(name);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(104); // a new focus is corrected afresh
  });

  it.each(['wheel', 'touchmove'])('still corrects when the region scrolls 151ms after a %s', (input) => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    act(() => {
      region.dispatchEvent(new Event(input));
    });
    wait(151);
    act(() => {
      region.scrollTop = 40;
      region.dispatchEvent(new Event('scroll'));
    });
    wait(1000);
    expect(region.scrollTop).toBe(104);
  });

  it('abandons a pending correction when the user scrolls the region (guard) [C]', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    act(() => {
      region.dispatchEvent(new Event('wheel'));
      region.scrollTop = 40;
      region.dispatchEvent(new Event('scroll'));
    });
    wait(1000);
    expect(region.scrollTop).toBe(40);
  });

  it('still corrects after a wheel or touch move that does not scroll the region, typing, or content inserted above', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    act(() => {
      region.dispatchEvent(new Event('wheel'));
      region.dispatchEvent(new Event('touchmove'));
    });
    wait(200);
    act(() => {
      region.scrollTop = 12; // the caret scroll while typing, or scroll anchoring
      region.dispatchEvent(new Event('scroll'));
    });
    wait(300);
    expect(region.scrollTop).toBe(76);
  });

  it('drops a pending correction when focus moves away before it runs, and corrects a later focus afresh', () => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    focus(name);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('clears a stale press on window blur and on a buttonless move of the same pointer', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1); // its pointerup is never seen
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
    region.scrollTop = 0;
    focus(name);
    pointer('pointerdown', name, 1, 'pen', 7);
    pointer('pointermove', document.body, 0, 'pen', 7);
    wait(500);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('stops correcting once the dialog unmounts (guard) [C]', () => {
    const { notes, region } = openNotes();
    act(() => root.render(<></>));
    document.body.appendChild(region); // the detached region, still holding its textarea
    key('Tab');
    focus(notes);
    const scrolled = region.scrollTop;
    region.remove(); // before asserting, so a failure leaves no textarea behind
    expect(scrolled).toBe(0);
  });

  it('shows a textarea exactly as tall as the region less its padding whole, with the padding', () => {
    const { notes, region } = openNotes();
    notes.getBoundingClientRect = () => rect(250, 192);
    focus(notes);
    expect(region.scrollTop).toBe(146);
  });

  it('shows a textarea exactly as tall as the region whole, with no margin', () => {
    const { notes, region } = openNotes();
    notes.getBoundingClientRect = () => rect(250, 200);
    focus(notes);
    expect(region.scrollTop).toBe(150);
  });

  it('splits the free space equally for a textarea too tall for the padding but not for the region', () => {
    const { notes, region } = openNotes();
    notes.getBoundingClientRect = () => rect(250, 196);
    focus(notes);
    expect(region.scrollTop).toBe(148);
  });

  it('splits the free space equally for a textarea too tall for the padding above the region', () => {
    const { notes, region } = openNotes();
    region.scrollTop = 500;
    notes.getBoundingClientRect = () => rect(90, 199);
    focus(notes);
    expect(region.scrollTop).toBe(489.5);
  });

  it('does not scroll to a textarea taller than the region (guard) [C]', () => {
    const { notes, region } = openNotes();
    notes.getBoundingClientRect = () => rect(250, 201);
    focus(notes);
    expect(region.scrollTop).toBe(0);
  });

  it('does not scroll when the focused textarea is already fully visible (guard) [C]', () => {
    const { notes, region } = openNotes();
    region.scrollTop = 300;
    notes.getBoundingClientRect = () => rect(150, 80);
    focus(notes);
    expect(region.scrollTop).toBe(300);
  });

  it('does not scroll a region that does not overflow (guard) [C]', () => {
    const { notes, region } = openNotes(false);
    focus(notes);
    expect(region.scrollTop).toBe(0);
  });

  it('leaves every control other than a textarea to the browser (guard) [C]', () => {
    const { name, region } = openNotes();
    name.getBoundingClientRect = () => rect(280, 40);
    key('Tab');
    act(() => name.blur());
    focus(name);
    expect(region.scrollTop).toBe(0);
  });

  // Rules of §6.3 item 2.2 that no earlier test pinned on its own (#272 O-1,
  // second post-closeout follow-up, 2026-12-13).

  it('does not shorten a pending pointer wait for a key press later than the last press', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(100);
    click(notes); // the 500ms now runs to 600
    wait(100);
    key('a'); // strictly later than the last press
    wait(300);
    expect(region.scrollTop).toBe(0);
    wait(99);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('does not end a held mouse press on a key press, so keyboard focus waits for the release', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', document.body, 1);
    wait(10);
    key('Tab');
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointerup', document.body, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('does not scroll to a pending textarea that has lost focus without a focusout (removed from the page)', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    const parent = notes.parentNode!;
    const next = notes.nextSibling;
    act(() => notes.remove()); // jsdom fires no focusout here
    wait(1000);
    const scrolled = region.scrollTop;
    act(() => parent.insertBefore(notes, next));
    expect(scrolled).toBe(0);
  });

  it('classifies focus less than 500ms after a press end as pointer-originated, and at 500ms as code focus', () => {
    const { name, notes, region } = openNotes();
    click(notes);
    wait(499);
    focus(notes);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
    region.scrollTop = 0;
    focus(name);
    click(name);
    wait(500);
    focus(notes); // no longer "less than 500ms ago": corrected at once
    expect(region.scrollTop).toBe(64);
  });

  it.each(['Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn'])(
    'does not count the %s key alone as keyboard input',
    (modifier) => {
      const { notes, region } = openNotes();
      click(notes);
      key(modifier);
      focus(notes);
      expect(region.scrollTop).toBe(0);
      wait(500);
      expect(region.scrollTop).toBe(64);
    },
  );

  it('counts an auto-repeated key press as keyboard input', () => {
    const { notes, region } = openNotes();
    click(notes);
    key('ArrowDown', { repeat: true });
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('keeps a press held while it moves with only a non-primary button down', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 2);
    focus(notes);
    pointer('pointermove', notes, 2); // the secondary button is still down
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointerup', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it("does not clear a stale press on another pointer's buttonless move", () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1); // mouse 1; its pointerup is never seen
    focus(notes);
    wait(1000);
    pointer('pointermove', document.body, 0, 'pen', 9); // another pointer, no buttons held
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointermove', document.body, 0); // mouse 1 itself, no buttons held
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('holds a touch-started drag-and-drop from its dragstart until its drop', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    touch('touchstart', notes, 1);
    pointer('pointerdown', notes, 0, 'touch', 2);
    drag('dragstart', notes); // no mouse or pen press is held
    pointer('pointercancel', notes, 0, 'touch', 2);
    touch('touchcancel', notes, 0);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    drag('drop', notes);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('does not restart the 500ms on a drop when no drag is held', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(300);
    drag('drop', notes);
    wait(199);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('keeps a touch held while another finger stays down after a touchend', () => {
    const { notes, region } = openNotes();
    touch('touchstart', notes, 1);
    touch('touchstart', notes, 2);
    focus(notes);
    touch('touchend', notes, 1); // one finger lifts; the other stays down
    wait(1000);
    expect(region.scrollTop).toBe(0);
    touch('touchend', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('ends a drag-and-drop press on window blur, so the next keyboard focus is corrected at once', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name);
    pointer('pointercancel', name, 1);
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('does not restart the 500ms when the window loses focus with nothing held', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(300);
    act(() => {
      notes.blur(); // as the browser does when the window loses focus
      window.dispatchEvent(new Event('blur'));
    });
    wait(100);
    focus(notes); // the window regains focus: 400ms after the click, still pointer-originated
    wait(99);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64); // 500ms after the click, not after the blur
  });

  it('takes the most recent of two held presses as the drag, so the other one ending does not end it', () => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    pointer('pointerdown', name, 1); // mouse 1, held
    pointer('pointerdown', notes, 1, 'pen', 2); // pen 2, pressed later: it starts the drag
    drag('dragstart', notes);
    pointer('pointercancel', notes, 1, 'pen', 2);
    pointer('pointerup', name, 0); // mouse 1 ends its own press only
    wait(1000);
    expect(region.scrollTop).toBe(0);
    drag('drop', notes);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('cancels a correction pending at unmount, even if its textarea is focused again', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes); // pointer-originated: pending
    act(() => root.render(<></>));
    document.body.appendChild(region); // the detached region, still holding its textarea
    act(() => notes.focus());
    const refocused = document.activeElement === notes;
    wait(1000);
    const scrolled = region.scrollTop;
    region.remove(); // before asserting, so a failure leaves no textarea behind
    expect(refocused).toBe(true);
    expect(scrolled).toBe(0);
  });

  it('removes every listener it added to the region when the dialog unmounts', () => {
    const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
    const remove = vi.spyOn(EventTarget.prototype, 'removeEventListener');
    try {
      const { region } = openNotes();
      act(() => root.render(<></>));
      const on = (spy: typeof add) =>
        spy.mock.calls
          .filter((_, index) => spy.mock.contexts[index] === region)
          .map(([type, listener, options]) => ({
            capture: typeof options === 'boolean' ? options : Boolean(options?.capture),
            listener,
            type,
          }));
      const added = on(add);
      const removed = on(remove);
      expect(added.length).toBeGreaterThan(0); // not vacuous
      const left = added.filter(
        (a) => !removed.some((r) => r.type === a.type && r.listener === a.listener && r.capture === a.capture),
      );
      expect(left.map(({ type }) => type)).toEqual([]);
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  });

  it('uses the top scroll padding above the region and the bottom one below it', () => {
    const { name, notes, region } = openNotes();
    region.style.scrollPaddingTop = '8px';
    region.style.scrollPaddingBottom = '12px';
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(72); // bottom 360 − (300 − 12)
    region.scrollTop = 500;
    notes.getBoundingClientRect = () => rect(90, 80);
    focus(name);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(482); // top 90 − (100 + 8)
  });

  it("measures the scrollport inside the region's top border", () => {
    const { notes, region } = openNotes();
    region.getBoundingClientRect = () => rect(100, 204); // a 2px border on each side
    Object.defineProperty(region, 'clientTop', { configurable: true, value: 2 });
    region.scrollTop = 500;
    notes.getBoundingClientRect = () => rect(90, 80);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(484); // top 90 − (100 + 2 + 4)
  });
});
