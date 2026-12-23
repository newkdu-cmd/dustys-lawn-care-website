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
  let touchOrigin = null;
  const opensKeyboard = control => !control.matches('select');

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
    // Safari can report the full pre-keyboard viewport until its animation ends,
    // or sometimes throughout the focus session. Move text controls into a
    // conservative upper-screen band immediately; refine using actual geometry.
    const fallbackHeight = Math.max(120, restingHeight * .43);
    const safeHeight = opensKeyboard(active) && !keyboardSeen
      ? Math.min(visible.height, fallbackHeight)
      : visible.height;
    // Reserve space for the keyboard accessory toolbar and field label.
    const top = visible.top + 12;
    const bottom = visible.top + safeHeight - 42;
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
    settleUntil = Date.now() + 1400;
    // Safari updates its visual viewport in stages while animating the keypad.
    for (const delay of [0, 100, 250, 450, 750, 1050]) timers.push(setTimeout(keepFieldVisible, delay));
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
    // Synchronous correction while the native focus is being acquired, before
    // waiting for a viewport event that may arrive late or never.
    keepFieldVisible();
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
  // The keyboard may close without losing focus; tapping the same field must
  // start a fresh positioning cycle even if focusin does not fire again.
  form.addEventListener('click', event => {
    if (isControl(event.target) && event.target === document.activeElement &&
        (!root.classList.contains('quote-editing') || manuallyScrolled)) {
      beginEditing(event.target);
    }
  });
  // Typing may happen after the final resize event. Recheck on real input,
  // provided the user hasn't swiped away to review another section.
  form.addEventListener('input', event => {
    if (event.target === active && !manuallyScrolled) keepFieldVisible();
  });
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
  document.addEventListener('touchstart', event => {
    const touch = event.touches?.[0];
    touchOrigin = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  document.addEventListener('touchmove', event => {
    const touch = event.touches?.[0];
    // A tiny movement from tapping a field is not an intentional scroll.
    if (!active || !touchOrigin || !touch) return;
    if (Math.hypot(touch.clientX - touchOrigin.x, touch.clientY - touchOrigin.y) >= 16) {
      manuallyScrolled = true;
      cancelChecks();
    }
  }, { passive: true });
  document.addEventListener('touchend', () => { touchOrigin = null; }, { passive: true });
  document.addEventListener('touchcancel', () => { touchOrigin = null; }, { passive: true });
  viewport?.addEventListener('resize', onViewportResize, { passive: true });
  viewport?.addEventListener('scroll', () => {
    if (!active || manuallyScrolled || Date.now() > settleUntil) return;
    clearTimeout(viewportScrollTimer);
    viewportScrollTimer = setTimeout(keepFieldVisible, 80);
  }, { passive: true });
  window.addEventListener('resize', onViewportResize, { passive: true });
  const onMediaChange = () => {
    if (!media.matches) endEditing();
    else if (isControl(document.activeElement)) beginEditing(document.activeElement);
    else restingHeight = view().height;
  };
  if (media.addEventListener) media.addEventListener('change', onMediaChange);
  else media.addListener?.(onMediaChange);
  // JS setup succeeded; the CSS-only focus fallback is no longer needed.
  root.classList.add('quote-mobile-ready');
  // Restored or autofocused fields may already have focus when this script loads.
  if (isControl(document.activeElement)) beginEditing(document.activeElement);
})();
