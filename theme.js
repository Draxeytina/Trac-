/* Dark or light, chosen on each device. This runs before anything is drawn, so the page never opens in the wrong colours. */
const THEME = (() => {
  const KEY = 'trace-theme', bars = [...document.querySelectorAll('meta[name=theme-color]')].map(m => [m, m.content]);
  const get = () => { try { const v = localStorage[KEY]; return v === 'light' || v === 'dark' ? v : '' } catch { return '' } };
  const show = () => {
    const v = get();
    if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme;
    /* The first of the two bar colours is for light, the second for dark. */
    for (const [m, own] of bars) m.content = v ? bars[v === 'light' ? 0 : 1][1] : own;
  };
  const set = v => { try { if (v) localStorage[KEY] = v; else localStorage.removeItem(KEY) } catch {} show() };
  show();
  return { get, set };
})();
