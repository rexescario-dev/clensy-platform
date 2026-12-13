// #272 O-1, spec §6.3 invariant 2 (revision 5). Chromium's focus scroll
// brings a textarea's text cursor into view, not its box, so a focused
// textarea can stay partly hidden in a dialog's scroll region. This module
// corrects that, for textareas only (invariant 2.1 leaves every other
// control to the browser):
// - keyboard and code focus are corrected at once (2.2, 2.3);
// - pointer-originated focus waits until no press is held and 500 ms have
//   passed since the last start or end of a press, so nothing moves under a
//   click, drag, double- or triple-click (2.2);
// - a pending correction is abandoned when the user scrolls the region (2.2);
// - only the textarea's nearest region scrolls, instantly (2.2, 2.6).

const SETTLE_MS = 500;
const USER_SCROLL_MS = 150;
const HELD_POLL_MS = 50;
const MODIFIER_KEYS = new Set(['Alt', 'AltGraph', 'CapsLock', 'Control', 'Fn', 'Meta', 'OS', 'Shift']);
const REGION_SELECTOR = '[data-modal-content],[data-dialog-scroll]';

interface PressTracker {
  dragging: boolean;
  dragPointer: number | null;
  lastKey: number;
  lastPress: number;
  presses: Set<number>;
  touches: number;
}

// One tracker per document, installed when this module first runs in the
// browser and never removed (2.2 "Press tracking"). Its listeners are on
// `window` in capture, so no element's handler can hide an event from it.
const tracker: PressTracker = {
  dragging: false,
  dragPointer: null,
  lastKey: -Infinity,
  lastPress: -Infinity,
  presses: new Set(),
  touches: 0,
};

interface Pending {
  abandoned: boolean;
  target: HTMLTextAreaElement;
  timer: ReturnType<typeof setTimeout> | undefined;
}

// A React 19 ref callback with cleanup for a dialog scroll region
// (`Modal`'s content area, `FormDialog`'s region).
export function revealFocusedTextarea(area: HTMLElement | null): (() => void) | undefined {
  if (!area) return undefined;
  let pending: Pending | null = null;
  let scrollInputAt = -Infinity;

  const cancel = () => {
    if (pending) clearTimeout(pending.timer);
    pending = null;
  };
  const settle = () => {
    const current = pending;
    if (!current) return;
    const since = performance.now() - tracker.lastPress;
    if (held() || since < SETTLE_MS) {
      current.timer = setTimeout(settle, held() ? HELD_POLL_MS : SETTLE_MS - since);
      return;
    }
    pending = null;
    if (current.abandoned || document.activeElement !== current.target) return;
    reveal(area, current.target);
  };
  const onScrollInput = () => {
    scrollInputAt = performance.now();
  };
  const onScroll = () => {
    if (pending && performance.now() - scrollInputAt < USER_SCROLL_MS) pending.abandoned = true;
  };
  const onFocusOut = (event: FocusEvent) => {
    if (pending && event.target === pending.target) cancel();
  };
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLTextAreaElement)) return;
    if (target.closest('[role="dialog"]') !== area.closest('[role="dialog"]')) return;
    if (target.parentElement?.closest(REGION_SELECTOR) !== area) return;
    cancel();
    if (!pointerOriginated()) {
      reveal(area, target);
      return;
    }
    pending = { abandoned: false, target, timer: undefined };
    pending.timer = setTimeout(settle, 0);
  };

  const passive = { passive: true };
  area.addEventListener('wheel', onScrollInput, passive);
  area.addEventListener('touchmove', onScrollInput, passive);
  area.addEventListener('scroll', onScroll, passive);
  area.addEventListener('focusin', onFocusIn);
  area.addEventListener('focusout', onFocusOut);
  return () => {
    cancel();
    area.removeEventListener('wheel', onScrollInput);
    area.removeEventListener('touchmove', onScrollInput);
    area.removeEventListener('scroll', onScroll);
    area.removeEventListener('focusin', onFocusIn);
    area.removeEventListener('focusout', onFocusOut);
  };
}

function endDrag(): void {
  if (tracker.dragPointer !== null) tracker.presses.delete(tracker.dragPointer);
  tracker.dragPointer = null;
  tracker.dragging = false;
}

function endPress(): void {
  tracker.lastPress = performance.now();
}

function held(): boolean {
  return tracker.presses.size > 0 || tracker.touches > 0 || tracker.dragging;
}

function installTracker(target: Window): void {
  const capture = { capture: true, passive: true };
  target.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'touch') tracker.presses.add(event.pointerId);
      tracker.lastPress = performance.now();
    },
    capture,
  );
  target.addEventListener(
    'pointerup',
    (event) => {
      if (event.pointerType === 'touch') return;
      if (tracker.dragPointer === event.pointerId) endDrag();
      tracker.presses.delete(event.pointerId);
      endPress();
    },
    capture,
  );
  target.addEventListener(
    'pointercancel',
    (event) => {
      if (event.pointerType === 'touch') return;
      // Chromium fires pointercancel at dragstart while the button is down.
      if (tracker.dragPointer === event.pointerId) return;
      if (tracker.presses.delete(event.pointerId)) endPress();
    },
    capture,
  );
  target.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch' || event.buttons !== 0) return;
      const draggingBefore = tracker.dragPointer !== null || tracker.dragging;
      const removed = tracker.presses.delete(event.pointerId);
      if (draggingBefore) endDrag();
      if (removed || draggingBefore) endPress();
    },
    capture,
  );
  target.addEventListener(
    'touchstart',
    (event) => {
      tracker.touches = event.touches.length;
      tracker.lastPress = performance.now();
    },
    capture,
  );
  const touchEnd = (event: TouchEvent) => {
    tracker.touches = event.touches.length;
    endPress();
  };
  target.addEventListener('touchend', touchEnd, capture);
  target.addEventListener('touchcancel', touchEnd, capture);
  target.addEventListener(
    'dragstart',
    () => {
      const last = [...tracker.presses].pop();
      tracker.dragPointer = last ?? null;
      tracker.dragging = true;
      tracker.lastPress = performance.now();
    },
    capture,
  );
  // dragend is deliberately not an end: Escape fires it with the button down.
  target.addEventListener(
    'drop',
    () => {
      if (!tracker.dragging && tracker.dragPointer === null) return;
      endDrag();
      endPress();
    },
    capture,
  );
  target.addEventListener(
    'keydown',
    (event) => {
      if (MODIFIER_KEYS.has(event.key) || event.isComposing || event.keyCode === 229) return;
      tracker.lastKey = performance.now();
    },
    capture,
  );
  target.addEventListener('blur', () => {
    const wasHeld = held();
    tracker.presses.clear();
    tracker.touches = 0;
    endDrag();
    if (wasHeld) endPress();
  });
}

function pointerOriginated(): boolean {
  if (held()) return true;
  return tracker.lastPress > tracker.lastKey && performance.now() - tracker.lastPress < SETTLE_MS;
}

// Scrolls `area` just enough to show the whole textarea, with the scroll
// padding as margin, reduced equally on both sides when it does not fit
// (2.4). Works in viewport pixels scaled by the region's rendered-to-layout
// ratio, so CSS zoom and browser zoom agree (2.6).
function reveal(area: HTMLElement, textarea: HTMLTextAreaElement): void {
  if (area.scrollHeight <= area.clientHeight) return;
  const box = area.getBoundingClientRect();
  const scale = area.offsetHeight > 0 ? box.height / area.offsetHeight : 1;
  const style = getComputedStyle(area);
  const portTop = box.top + area.clientTop * scale;
  const portHeight = area.clientHeight * scale;
  const rect = textarea.getBoundingClientRect();
  if (rect.height > portHeight) return;
  const room = (portHeight - rect.height) / 2;
  const top = portTop + Math.min((parseFloat(style.scrollPaddingTop) || 0) * scale, room);
  const bottom = portTop + portHeight - Math.min((parseFloat(style.scrollPaddingBottom) || 0) * scale, room);
  let delta = 0;
  if (rect.top < top) delta = rect.top - top;
  else if (rect.bottom > bottom) delta = rect.bottom - bottom;
  if (delta !== 0) area.scrollTo({ behavior: 'instant', top: area.scrollTop + delta / scale });
}

// SSR: 'use client' modules are also evaluated on the server.
if (typeof window !== 'undefined') installTracker(window);
