/* Keep a focused quote field in the visible viewport when a phone keyboard opens. */
(() => {
  const form = document.querySelector('.quote-form');
  if (!form) return;
  const media = matchMedia('(max-width: 820px)');
  const root = document.documentElement;
  const viewport = window.visualViewport;
  const controlSelector = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="submit"]):not([type="button"]), select, textarea';
  const view = () => ({
    top: viewport ? viewport.offsetTop : 0,
    height: viewport ? viewport.height : window.innerHeight,
  });
  let restingHeight = view().height;
  let active = null;
  let keyboardSeen = false;
  let manuallyScrolled = false;
  let timers = [];
  let blurTimer = null;
  let viewportScrollTimer = null;
  let settleUntil = 0;

  const isControl = element => Boolean(element && element.matches?.(controlSelector) && form.contains(element));
  const cancelChecks = () => {
    timers.forEach(clearTimeout);
    timers = [];
    clearTimeout(viewportScrollTimer);
    viewportScrollTimer = null;
  };
  const setEditing = editing => root.classList.toggle('quote-editing', editing);
  const endEditing = () => {
    cancelChecks();
    active = null;
    keyboardSeen = false;
    manuallyScrolled = false;
    setEditing(false);
  };

  function keepFieldVisible() {
    if (!media.matches || !active || active !== document.activeElement || manuallyScrolled) return;
    if (!root.classList.contains('quote-editing')) return;
    const visible = view();
    // Reserve space for the iOS form accessory bar and for the field label.
    const top = visible.top + 12;
    const bottom = visible.top + visible.height - 42;
    if (bottom - top < 72) return;
    const rect = active.getBoundingClientRect();
    const labelTop = active.closest('label')?.getBoundingClientRect().top ?? rect.top;
    const groupTop = Math.min(rect.top, Math.max(labelTop, rect.top - 42));
    if (groupTop >= top && rect.bottom <= bottom) return;
    // For regular fields, place the label and input near the middle of the
    // visible space. Very tall fields align their start instead.
    const span = rect.bottom - groupTop;
    const delta = span <= bottom - top
      ? (groupTop + rect.bottom) / 2 - (top + bottom) / 2
      : rect.top - top - 8;
    if (Math.abs(delta) >= 2) window.scrollBy({ top: delta, left: 0, behavior: 'auto' });
  }

  function scheduleChecks() {
    cancelChecks();
    if (!active || manuallyScrolled) return;
    settleUntil = Date.now() + 1000;
    // Safari updates its visual viewport in stages while animating the keypad.
    for (const delay of [0, 120, 340, 650]) timers.push(setTimeout(keepFieldVisible, delay));
  }

  function beginEditing(control) {
    if (!media.matches || !isControl(control)) {
      endEditing();
      return;
    }
    if (!active) {
      restingHeight = Math.max(restingHeight, view().height);
      keyboardSeen = false;
    }
    active = control;
    manuallyScrolled = false;
    if (restingHeight - view().height > 90) keyboardSeen = true;
    setEditing(true);
    scheduleChecks();
  }

  function onViewportResize() {
    const currentHeight = view().height;
    if (!active || !media.matches) {
      restingHeight = currentHeight;
      return;
    }
    if (active !== document.activeElement) {
      endEditing();
      return;
    }
    const reduction = restingHeight - currentHeight;
    if (reduction > 90) {
      keyboardSeen = true;
      setEditing(true);
    } else if (keyboardSeen && reduction < 60) {
      // Some keyboards close without blurring the field. Restore navigation.
      cancelChecks();
      keyboardSeen = false;
      restingHeight = currentHeight;
      setEditing(false);
      return;
    }
    if (root.classList.contains('quote-editing')) scheduleChecks();
  }

  form.addEventListener('focusin', event => beginEditing(event.target));
  form.addEventListener('focusout', () => {
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
      if (!isControl(document.activeElement)) endEditing();
    }, 0);
  });
  form.addEventListener('change', event => {
    if (event.target?.matches?.('select') && !keyboardSeen) {
      cancelChecks();
      setEditing(false);
    }
  });
  // Do not fight an intentional swipe while the user reviews another field.
  document.addEventListener('touchmove', () => {
    if (active) {
      manuallyScrolled = true;
      cancelChecks();
    }
  }, { passive: true });
  viewport?.addEventListener('resize', onViewportResize, { passive: true });
  viewport?.addEventListener('scroll', () => {
    if (!active || manuallyScrolled || Date.now() > settleUntil) return;
    clearTimeout(viewportScrollTimer);
    viewportScrollTimer = setTimeout(keepFieldVisible, 80);
  }, { passive: true });
  window.addEventListener('resize', onViewportResize, { passive: true });
  media.addEventListener('change', () => {
    if (!media.matches) endEditing();
    else if (isControl(document.activeElement)) beginEditing(document.activeElement);
    else restingHeight = view().height;
  });
})();
