// Parent side of the SAI Stick Brawl iframe bridge. No game code lives here.
const GAME_ORIGIN = 'https://game.sai.markets';
const frame = document.querySelector('iframe.sai-game-frame');
const statusEl = document.getElementById('game-status');
const fsBtn = document.getElementById('game-fs');

const LABELS = {
  TITLE: 'Ready: press Fight! to start',
  LEVEL_INTRO: 'Level intro',
  FIGHTING: 'Fighting',
  KO_SLOWMO: 'K.O.!',
  LEVEL_CLEAR: 'Level cleared',
  PAUSED: 'Paused',
  GAME_OVER: 'Game over',
  VICTORY: 'Victory!'
};

if (frame) {
  const send = (msg) => {
    if (!frame.contentWindow) return;
    try { frame.contentWindow.postMessage(msg, GAME_ORIGIN); } catch (e) { /* frame not ready */ }
  };
  const pause = () => send({ type: 'sai-game:pause' });
  const setStatus = (t) => { if (statusEl) statusEl.textContent = t; };

  frame.addEventListener('load', () => send({ type: 'sai-game:hello' }));

  window.addEventListener('message', (e) => {
    if (e.origin !== GAME_ORIGIN || e.source !== frame.contentWindow) return; // strict origin check
    const d = e.data;
    if (!d || typeof d !== 'object' || typeof d.type !== 'string') return;
    switch (d.type) {
      case 'sai-game:ready':
        setStatus('Game loaded (v' + String(d.version || '').slice(0, 8) + ')');
        break;
      case 'sai-game:resize':
        // Layout is driven by CSS aspect-ratio; just honour the recommended minimum height.
        if (typeof d.recommendedMinHeight === 'number' && d.recommendedMinHeight > 0 && d.recommendedMinHeight < 2000) {
          frame.style.minHeight = Math.round(d.recommendedMinHeight) + 'px';
        }
        break;
      case 'sai-game:state': {
        const label = LABELS[d.state] || '';
        const lvl = Number.isFinite(d.level) ? ' · Level ' + d.level : '';
        const sc = Number.isFinite(d.score) ? ' · Score ' + d.score : '';
        const best = Number.isFinite(d.bestScore) ? ' · Best ' + d.bestScore : '';
        setStatus(label + lvl + sc + best);
        break;
      }
    }
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (!en.isIntersecting) pause();
    }, { threshold: 0.15 });
    io.observe(frame);
  }

  if (fsBtn) {
    const canFs = !!(frame.requestFullscreen || frame.webkitRequestFullscreen);
    if (!canFs) fsBtn.hidden = true;
    fsBtn.addEventListener('click', () => {
      const req = frame.requestFullscreen || frame.webkitRequestFullscreen;
      if (!req) return;
      try { const p = req.call(frame); if (p && p.catch) p.catch(() => {}); } catch (e) { /* not allowed */ }
    });
  }
}
