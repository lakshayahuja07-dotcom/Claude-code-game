// Mobile slide-down drawer: accessible toggle, Escape/outside-click close, focus return.
const btn = document.querySelector('.menu-btn');
const drawer = document.getElementById('drawer');

if (btn && drawer) {
  const mq = window.matchMedia('(min-width: 768px)');
  const setOpen = (open, returnFocus) => {
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    drawer.classList.toggle('open', open);
    if (open) drawer.removeAttribute('inert'); else drawer.setAttribute('inert', '');
    if (open) {
      const first = drawer.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    } else if (returnFocus) btn.focus({ preventScroll: true });
  };
  setOpen(false);
  btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
  drawer.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') setOpen(false, true);
  });
  document.addEventListener('pointerdown', (e) => {
    if (btn.getAttribute('aria-expanded') === 'true' && !drawer.contains(e.target) && !btn.contains(e.target)) setOpen(false);
  });
  mq.addEventListener('change', (e) => { if (e.matches) setOpen(false); });
}

// Footer year
const yr = document.getElementById('yr');
if (yr) yr.textContent = String(new Date().getFullYear());
