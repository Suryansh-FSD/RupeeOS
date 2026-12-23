import '../styles/auth.css';
import { getBrandMarkSvg } from '../components/icons.js';
import { mountAuthPanel } from '../components/authModal.js';

/**
 * Renders the full-screen RupeeOS Liquid Glass Authentication page (#auth).
 * @param {HTMLElement} container
 * @param {{
 *   initialTab?: 'signin' | 'signup' | 'forgot',
 *   navigate: (routeId: string) => void,
 *   onAuthenticated: () => Promise<void> | void
 * }} ctx
 * @returns {() => void} cleanup function
 */
export function render(container, ctx) {
  const { initialTab = 'signin', navigate, onAuthenticated } = ctx;

  container.innerHTML = `
    <div class="auth-viewport">
      <div class="auth-ambient-glow" aria-hidden="true"></div>

      <div class="auth-topbar">
        <a href="#landing" class="auth-back-pill" id="auth-back-landing">
          <span aria-hidden="true">${getBrandMarkSvg(15)}</span>
          <span>← RupeeOS</span>
        </a>
      </div>

      <div id="auth-page-mount" style="width: 100%; display: flex; justify-content: center;"></div>
    </div>
  `;

  container.querySelector('#auth-back-landing')?.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('landing');
  });

  const mountTarget = container.querySelector('#auth-page-mount');
  const cleanupPanel = mountAuthPanel(mountTarget, {
    initialTab,
    onAuthenticated,
    onDemoMode: () => navigate('dashboard')
  });

  return cleanupPanel;
}
