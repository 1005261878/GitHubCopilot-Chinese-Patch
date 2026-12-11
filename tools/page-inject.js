// 注入到 Copilot 页面内的工具函数（保留每条字符串的来源文件，便于白名单精筛）
(() => {
  const vis = el => !!el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const tx = el => (el.innerText || el.textContent || '').trim();
  const baseName = u => u.split('/').pop().split('?')[0];

  window.__clickLabel = labels => {
    const btns = [...document.querySelectorAll('button,[role="button"],[role="tab"],[role="menuitem"],a')].filter(vis);
    const b = btns.find(el => labels.includes(tx(el)) || labels.includes(el.getAttribute('aria-label') || ''));
    if (b) { b.click(); return true; }
    return false;
  };

  window.__collectAll = async () => {
    const urls = [...new Set(
      performance.getEntriesByType('resource').map(e => e.name).filter(u => /\.js(\?|$)/i.test(u))
    )];
    const re = /(['"`])((?:\\.|(?!\1)[^\\])*?)\1/g;
    const bundleMap = {};
    for (const u of urls) {
      const base = baseName(u);
      try {
        const code = await (await fetch(u)).text();
        let m;
        while ((m = re.exec(code))) {
          const s = m[2];
          if (s && s.length >= 3 && s.length <= 170 && /[A-Za-z]/.test(s)) {
            (bundleMap[s] ||= []).push(base);
          }
        }
      } catch (e) {}
    }
    const bundle = Object.entries(bundleMap).map(([s, fs]) => ({ s, f: [...new Set(fs)] }));
    const dom = {};
    document.querySelectorAll('*').forEach(el => {
      if (!vis(el)) return;
      const t = tx(el);
      if (t && t.length <= 170) dom[t] = 1;
      ['aria-label', 'placeholder', 'title'].forEach(a => {
        const v = el.getAttribute(a);
        if (v && v.length <= 170) dom[v] = 1;
      });
    });
    return {
      resourceCount: urls.length,
      files: urls.map(baseName),
      bundle,
      domStrings: Object.keys(dom)
    };
  };
})();
