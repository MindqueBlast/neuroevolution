import { mountBrain } from './cortex.js';

export function setupExperience() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const route = window.navigateTo;
  const pages = ['home', 'simulation', 'learn', 'settings', 'brain-library'];
  const current = () => location.hash.slice(1) || 'home';
  let keyboard = false;
  addEventListener('pointerdown', () => (keyboard = false));
  addEventListener('keydown', () => (keyboard = true));
  function show(id, scroll = false) {
    const destination = id === 'story' ? 'home' : id;
    if (!pages.includes(destination)) return;
    const page = document.getElementById('page-' + destination);
    const changed = !page.classList.contains('active');
    document.body.dataset.view = destination;
    const title =
      destination === 'home'
        ? 'Interactive evolution lab'
        : document.querySelector('[data-page="' + destination + '"]').textContent.trim();
    document.title = 'Neuroevolution · ' + title;
    if (changed || scroll) route(destination);
    if (id === 'story')
      document.getElementById('story').scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
    else window.scrollTo(0, 0);
    document.querySelectorAll('.nav-link').forEach((link) => {
      if (link.dataset.page === destination) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (changed) {
      page.tabIndex = -1;
      page.focus({ preventScroll: true });
      if (!keyboard && !reduced.matches) {
        page.animate(
          [
            { opacity: 0.18, transform: 'translateY(9px)', filter: 'blur(3px)' },
            { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' },
          ],
          { duration: 265, easing: 'cubic-bezier(.2,.75,.25,1)' },
        );
      }
    }
    document.querySelector('.nav-links').classList.remove('mobile');
    document.getElementById('nav-menu-toggle').setAttribute('aria-expanded', 'false');
    if (innerWidth < 1020) document.querySelector('.nav-links').classList.add('hidden');
  }
  window.navigateTo = (id) => {
    if (current() !== id) history.pushState(null, '', '#' + id);
    show(id);
  };
  window.addEventListener('popstate', () => show(current()));
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    window.navigateTo(a.hash.slice(1));
  });
  show(pages.includes(current()) || current() === 'story' ? current() : 'home', true);
  mountBrain();
}
