/* Let the mobile browser finish native focus scrolling; correct only once if it still covers a field. */
(() => {
  const form = document.querySelector('.quote-form');
  if (!form) return;

  const media = matchMedia('(max-width: 820px)');
  const root = document.documentElement;
  const viewport = window.visualViewport;
  const selector = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="submit"]):not([type="button"]), select, textarea';
  const isControl = el => Boolean(el?.matches?.(selector) && form.contains(el));
  const view = () => ({
    top: viewport?.offsetTop ?? 0,
    height: viewport?.height ?? window.innerHeight,
  });
  let restingHeight = view().height;
  let active = null;
  let keyboardSeen = false;
  let correction = null;
  let blurTimer = null;
  let touchOrigin = null;
  const editing = () => root.classList.contains('quote-editing');
  const setEditing = on => root.classList.toggle('quote-editing', on);
  const cancelCorrection = () => {
    clearTimeout(correction);
    correction = null;
  };

  function endEditing() {
    cancelCorrection();
    active = null;
    keyboardSeen = false;
    setEditing(false);
  }

  function correctOnce(control) {
    correction = null;
    if (!media.matches || active !== control || document.activeElement !== control || !editing()) return;

    const visible = view();
    // If Safari hasn't reported keyboard geometry, use a conservative estimate.
    // This is a one-time fallback, not a continuous scroll target.
    const height = keyboardSeen || restingHeight - visible.height > 90
      ? visible.height
      : Math.min(visible.height, Math.max(120, restingHeight * .45));
    const top = visible.top + 12;
    const bottom = visible.top + height - 36;
    const rect = control.getBoundingClientRect();
    if (bottom - top < 60 || rect.bottom <= bottom) return;

    // Let Safari manage the caret in very tall textareas if their start is
    // already visible. Otherwise expose the start or the entire regular field.
    let delta;
    if (rect.height <= bottom - top) delta = rect.bottom - bottom + 12;
    else if (rect.top > bottom - 48) delta = rect.top - top - 12;
    else return;

    if (delta > 2) {
      // Explicit instant scrolling avoids CSS smooth-scroll interfering with
      // the last part of the keyboard animation. No scroll listener retries it.
      window.scrollBy({ top: delta, left: 0, behavior: 'instant' });
    }
  }

  function beginEditing(control) {
    if (!media.matches || !isControl(control)) {
      endEditing();
      return;
    }
    cancelCorrection();
    if (!active || !editing()) {
      restingHeight = Math.max(restingHeight, view().height);
      keyboardSeen = restingHeight - view().height > 90;
    }
    active = control;
    setEditing(true);

    // Native focus and keyboard scrolling get the first chance. Do not scroll
    // synchronously, during viewport events, or on every keystroke.
    if (!control.matches('select')) correction = setTimeout(() => correctOnce(control), 550);
  }

  function onViewportResize() {
    const height = view().height;
    if (!active || !media.matches || !editing()) {
      restingHeight = height;
      return;
    }
    if (document.activeElement !== active) {
      endEditing();
      return;
    }
    const reduction = restingHeight - height;
    if (reduction > 90) keyboardSeen = true;
    else if (keyboardSeen && reduction < 60) {
      // Closing a keyboard can retain input focus. Restore navigation without
      // moving the document, and wait for a fresh tap before re-arming.
      cancelCorrection();
      keyboardSeen = false;
      restingHeight = height;
      setEditing(false);
    }
  }

  form.addEventListener('focusin', event => beginEditing(event.target));
  form.addEventListener('click', event => {
    if (isControl(event.target) && event.target === document.activeElement && !editing()) beginEditing(event.target);
  });
  form.addEventListener('focusout', () => {
    cancelCorrection();
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
      if (!isControl(document.activeElement)) endEditing();
    }, 0);
  });
  form.addEventListener('change', event => {
    if (event.target?.matches?.('select') && !keyboardSeen) {
      cancelCorrection();
      setEditing(false);
    }
  });

  // Explicit dragging takes priority over the only scheduled correction.
  document.addEventListener('touchstart', event => {
    const touch = event.touches?.[0];
    touchOrigin = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  document.addEventListener('touchmove', event => {
    const touch = event.touches?.[0];
    if (touchOrigin && touch && Math.hypot(touch.clientX - touchOrigin.x, touch.clientY - touchOrigin.y) >= 16) cancelCorrection();
  }, { passive: true });
  document.addEventListener('touchend', () => { touchOrigin = null; }, { passive: true });
  document.addEventListener('touchcancel', () => { touchOrigin = null; }, { passive: true });

  viewport?.addEventListener('resize', onViewportResize, { passive: true });
  window.addEventListener('resize', onViewportResize, { passive: true });
  const onMediaChange = () => {
    if (!media.matches) endEditing();
    else if (isControl(document.activeElement)) beginEditing(document.activeElement);
    else restingHeight = view().height;
  };
  if (media.addEventListener) media.addEventListener('change', onMediaChange);
  else media.addListener?.(onMediaChange);
  root.classList.add('quote-mobile-ready');
  if (isControl(document.activeElement)) beginEditing(document.activeElement);
})();
