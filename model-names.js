(() => {
  'use strict';
  const KEY = '__accModelNames';
  if (window[KEY]) { window[KEY].panel.hidden = !window[KEY].panel.hidden; return; }
  const storageKey = 'acc-model-name-aliases-v1';
  function cleanName(value) {
    return value.replace(/SAAD-PL1-DCID-200-MIS-DDE/gi, '')
      .replace(/(\.rvt)[\s\S]*$/i, '$1')
      .replace(/^[\s_-]+|[\s_-]+$/g, '');
  }
  function completeName(el, text) {
    if (!/\.{3}|…/.test(text)) return text;
    const parts = text.split(/\.{3}|…/);
    const matches = value => typeof value === 'string' && value.length < 600 && value.length > text.length &&
      value.startsWith(parts[0]) && value.endsWith(parts[parts.length - 1]) && !/\.{3}|…/.test(value);
    // Start at the label's own React props, then walk towards its row.
    // Never choose between several matching model names in a shared table.
    for (let p = el, level = 0; p && level < 5; p = p.parentElement, level++) {
      const found = new Set(), seen = new WeakSet();
      let budget = 1500;
      function visit(obj, depth) {
        if (--budget < 0) return;
        if (matches(obj)) { found.add(obj); return; }
        if (!obj || typeof obj !== 'object' || depth > 6 || seen.has(obj) || obj instanceof Node) return;
        seen.add(obj);
        for (const key of Object.keys(obj)) {
          if (/^(return|child|sibling|alternate|stateNode|_owner|_store)$/.test(key)) continue;
          const descriptor = Object.getOwnPropertyDescriptor(obj, key);
          if (descriptor && 'value' in descriptor) visit(descriptor.value, depth + 1);
          if (budget < 0) break;
        }
      }
      for (const attr of p.attributes) if (matches(attr.value)) found.add(attr.value);
      for (const key of Object.keys(p)) {
        if (key.startsWith('__reactProps$')) visit(p[key], 0);
        if (key.startsWith('__reactFiber$')) {
          let fiber = p[key];
          for (let i = 0; fiber && i < 3; i++, fiber = fiber.return) visit(fiber.memoizedProps, 0);
        }
      }
      if (found.size === 1) return [...found][0];
      if (found.size > 1) return text;
    }
    return text;
  }
  let aliases = {};
  try { aliases = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch (_) {}
  const records = new Map(), originals = new Map();
  let refreshTimer, stopped = false, renderedNames = '';
  const panel = document.createElement('div');
  panel.id = 'acc-model-names-panel';
  panel.style.cssText = 'position:fixed;right:20px;top:85px;width:470px;max-width:90vw;max-height:75vh;overflow:auto;background:white;color:#172b3a;box-shadow:0 8px 40px #0005;border:1px solid #aab8c2;border-radius:10px;padding:16px;z-index:2147483647;font:14px/1.5 Arial;text-align:left;direction:ltr';
  const heading = document.createElement('strong'); heading.textContent = 'ACC Model Names'; panel.append(heading);
  const info = document.createElement('p'); info.textContent = 'Open the models dropdown and scroll to discover names. Set a display alias below. Hover a name to see its full available text.'; panel.append(info);
  const toolbar = document.createElement('div'); panel.append(toolbar);
  const list = document.createElement('div'); panel.append(list);
  function button(label, action) { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'margin:0 6px 10px 0;padding:6px 10px;cursor:pointer'; b.onclick = action; toolbar.append(b); }
  button('Hide panel', () => { panel.hidden = true; });
  button('Rescan', scan);
  button('Remove from page', () => {
    stopped = true; observer.disconnect(); clearInterval(refreshTimer);
    for (const [node, r] of records) if (node.isConnected && node.nodeValue === r.applied) node.nodeValue = r.original;
    for (const [el, title] of originals) if (el.isConnected) title === null ? el.removeAttribute('title') : el.setAttribute('title', title);
    panel.remove(); delete window[KEY];
  });
  document.body.append(panel);
  window[KEY] = { panel };
  function render() {
    const names = [...new Set([...records.values()].map(r => r.full))].sort();
    const signature = JSON.stringify(names);
    if (signature === renderedNames) return;
    const focused = document.activeElement;
    if (list.contains(focused)) return;
    renderedNames = signature;
    list.replaceChildren();
    const count = document.createElement('p'); count.textContent = names.length + ' names discovered'; list.append(count);
    for (const full of names) {
      const row = document.createElement('label'); row.style.cssText = 'display:block;border-top:1px solid #ddd;padding:8px 0;overflow-wrap:anywhere';
      const caption = document.createElement('div'); caption.textContent = full; row.append(caption);
      const input = document.createElement('input'); input.type = 'text'; input.placeholder = cleanName(full); input.value = typeof aliases[full] === 'string' ? aliases[full] : ''; input.style.cssText = 'box-sizing:border-box;width:100%;padding:7px;margin-top:4px';
      input.onchange = () => { const value = input.value.trim(); if (value) aliases[full] = value; else delete aliases[full]; try { localStorage.setItem(storageKey, JSON.stringify(aliases)); } catch (_) { info.textContent = 'Aliases applied, but browser storage is unavailable. They will not survive reload.'; } apply(); };
      row.append(input); list.append(row);
    }
  }
  function apply() {
    observer.disconnect();
    for (const [node, r] of records) {
      if (!node.isConnected) { records.delete(node); continue; }
      if (node.nodeValue !== r.original && node.nodeValue !== r.applied) { records.delete(node); continue; }
      const alias = typeof aliases[r.full] === 'string' ? aliases[r.full] : '';
      r.applied = cleanName(alias || r.full);
      if (node.nodeValue !== r.applied) node.nodeValue = r.applied;
      const el = node.parentElement;
      if (!originals.has(el)) originals.set(el, el.getAttribute('title'));
      const title = r.full + (alias ? '\nDisplay: ' + alias : '');
      if (el.getAttribute('title') !== title) el.setAttribute('title', title);
    }
    if (!stopped) observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label'] });
  }
  function scan() {
    if (stopped) return;
    for (const [node, record] of records) {
      if (!node.isConnected || (node.nodeValue !== record.original && node.nodeValue !== record.applied)) records.delete(node);
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (!el || panel.contains(el) || el.closest('script,style,textarea,input,[contenteditable="true"]') || records.has(node)) continue;
      const raw = node.nodeValue, text = raw.trim();
      if (text.length < 8 || text.length > 600 || !/(?:\.rvt|\.nwc|\.ifc|\.nwd|NAVIS[_ -]?EXPORT|Model ACC|HUMAIN[-_]|SAAD[-_])/i.test(text)) continue;
      let full = completeName(el, text);
      for (let p = el, i = 0; p && i < 3; p = p.parentElement, i++) {
        const candidate = p.getAttribute('title') || p.getAttribute('aria-label');
        if (candidate && candidate.length >= full.length && candidate.length < 600 && /(?:rvt|nwc|ifc|nwd|HUMAIN|SAAD|Model ACC|NAVIS)/i.test(candidate)) full = candidate;
      }
      records.set(node, { original: raw, full, applied: raw });
    }
    apply(); render();
  }
  const observer = new MutationObserver(changes => {
    if (changes.every(c => panel.contains(c.target))) return;
    // MutationObserver runs before the next paint. Reconcile here so ACC's
    // abbreviated labels are not deliberately left visible for a timer tick.
    scan();
  });
  scan();
  // Reconcile React text updates even during continuous page mutations.
  refreshTimer = setInterval(() => { if (!document.hidden) scan(); }, 750);
})();
