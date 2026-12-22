/**
 * RupeeOS Motion Utilities
 * Lightweight, GPU-friendly, accessibility-first motion helpers.
 */

/**
 * Returns whether the user has requested reduced motion via OS/browser settings.
 * @returns {boolean}
 */
export function observeReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Animates a numeric KPI value once on mount via requestAnimationFrame.
 * Respects `prefers-reduced-motion`, handles negative and decimal values cleanly,
 * and cancels any prior in-flight animation on the same element (never loops).
 *
 * @param {HTMLElement | null} el - Target element whose textContent will update.
 * @param {number} targetValue - Final numeric value to animate toward.
 * @param {(value: number) => string} [formatter] - Optional formatting callback.
 * @param {number} [duration=600] - Animation duration in milliseconds.
 */
export function animateCounter(el, targetValue, formatter, duration = 600) {
  if (!el) return;

  if (el.__rupeeCounterRaf) {
    cancelAnimationFrame(el.__rupeeCounterRaf);
    el.__rupeeCounterRaf = null;
  }

  const format =
    typeof formatter === 'function'
      ? formatter
      : (val) => String(Math.round(val));

  const target = Number(targetValue);
  if (!Number.isFinite(target)) {
    el.textContent =
      typeof formatter === 'function' ? formatter(targetValue) : String(targetValue ?? '');
    return;
  }

  if (
    observeReducedMotion() ||
    duration <= 0 ||
    typeof requestAnimationFrame !== 'function'
  ) {
    el.textContent = format(target);
    return;
  }

  const decimalPart = String(target).split('.')[1] || '';
  const decimals = Math.min(decimalPart.length, 4);
  const precisionFactor = decimals > 0 ? 10 ** decimals : 1;

  const startTime = performance.now();

  const tick = (now) => {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const rawCurrent = target * eased;

    let stepped =
      decimals > 0
        ? Math.round(rawCurrent * precisionFactor) / precisionFactor
        : Math.round(rawCurrent);

    if (Object.is(stepped, -0)) {
      stepped = 0;
    }

    if (progress < 1) {
      el.textContent = format(stepped);
      el.__rupeeCounterRaf = requestAnimationFrame(tick);
    } else {
      el.textContent = format(target);
      el.__rupeeCounterRaf = null;
    }
  };

  el.__rupeeCounterRaf = requestAnimationFrame(tick);
}

/**
 * Smoothly fades out and removes the initial loading overlay after bootstrap.
 *
 * @param {string} [loaderId='app-loader'] - DOM id of the loading overlay element.
 */
export function dismissLoadingScreen(loaderId = 'app-loader') {
  if (typeof document === 'undefined') return;

  const loader = document.getElementById(loaderId);
  if (!loader) return;

  if (observeReducedMotion()) {
    loader.remove();
    return;
  }

  let removed = false;
  const cleanup = () => {
    if (removed) return;
    removed = true;
    loader.removeEventListener('transitionend', onTransitionEnd);
    loader.remove();
  };

  const onTransitionEnd = (event) => {
    if (event.target === loader && event.propertyName === 'opacity') {
      cleanup();
    }
  };

  loader.setAttribute('aria-hidden', 'true');
  loader.addEventListener('transitionend', onTransitionEnd);
  loader.classList.add('loading-screen--hidden');

  // Fallback in case transitionend does not fire (e.g., hidden tab or zero transition)
  setTimeout(cleanup, 380);
}
