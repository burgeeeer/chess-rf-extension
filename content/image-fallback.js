// Only public Chess CDN images are sent to wsrv.nl, and only while bypass is on.
(() => {
  if (globalThis.__chessImageFallback) return;
  globalThis.__chessImageFallback = true;

  function fallbackUrl(value) {
    try {
      const url = new URL(value, location.href);
      if (url.protocol !== 'https:' || url.username || url.password) return null;
      if (!['chesscomfiles.com', 'chesscdn.com'].some(domain =>
        url.hostname === domain || url.hostname.endsWith('.' + domain))) return null;
      return 'https://wsrv.nl/?url=' + encodeURIComponent(url.href);
    } catch { return null; }
  }

  let enabled = false;
  let useFallback = false;
  let scheduled = false;
  const changed = new Map();
  const pending = new Set();

  function replaceAttribute(element, name, value) {
    let saved = changed.get(element);
    if (!saved) changed.set(element, saved = new Map());
    const current = element.getAttribute(name);
    const previous = saved.get(name);
    if (previous?.replacement === value) return;
    saved.set(name, { original: current, replacement: value });
    element.setAttribute(name, value);
  }

  function repair(element, failed = false) {
    if (!enabled || !(element instanceof Element)) return;
    if (element.matches('img, picture source') && (useFallback || failed)) {
      const src = element.getAttribute('src');
      const next = src && fallbackUrl(src);
      if (next) replaceAttribute(element, 'src', next);
      const srcset = element.getAttribute('srcset');
      if (srcset) {
        // CDN URLs have no literal spaces; preserve width/density descriptors.
        const nextSet = srcset.replace(/https:\/\/[^\s,]+/g, url => fallbackUrl(url) || url);
        if (nextSet !== srcset) replaceAttribute(element, 'srcset', nextSet);
      }
      if (element.tagName === 'IMG' && element.parentElement?.tagName === 'PICTURE') {
        element.parentElement.querySelectorAll('source').forEach(source => repair(source, failed));
      }
    }
    if (!useFallback) return;
    // Chess pieces and board themes use CSS backgrounds rather than <img>.
    const background = getComputedStyle(element).backgroundImage;
    if (!background || background === 'none') return;
    const nextBackground = background.replace(/url\(["']?(https:\/\/[^"')]+)["']?\)/g,
      (match, url) => { const next = fallbackUrl(url); return next ? `url("${next}")` : match; });
    if (nextBackground !== background) {
      const style = element.getAttribute('style');
      const scratch = document.createElement('span');
      if (style) scratch.setAttribute('style', style);
      scratch.style.setProperty('background-image', nextBackground, 'important');
      replaceAttribute(element, 'style', scratch.getAttribute('style'));
    }
  }

  function scan(root) {
    if (!enabled) return;
    repair(root);
    root.querySelectorAll?.(useFallback ? '*' : 'img').forEach(element => {
      repair(element, element.tagName === 'IMG' && element.complete && element.naturalWidth === 0);
    });
  }

  function restore() {
    for (const [element, attributes] of changed) {
      for (const [name, { original, replacement }] of attributes) {
        // Do not undo newer changes made by the website itself.
        if (element.getAttribute(name) !== replacement) continue;
        if (original === null) element.removeAttribute(name);
        else element.setAttribute(name, original);
      }
    }
    changed.clear();
  }

  function update(state) {
    enabled = Boolean(state.enabled);
    useFallback = enabled && Boolean(state.imageFallback);
    if (!enabled) restore();
    else scan(document.documentElement);
  }

  document.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement) repair(event.target, true);
  }, true);

  new MutationObserver(records => {
    if (!enabled) return;
    for (const record of records) {
      if (record.type === 'attributes') {
        const own = changed.get(record.target)?.get(record.attributeName);
        if (own?.replacement === record.target.getAttribute(record.attributeName)) continue;
        // A piece changes identity through its class. Remove our old background
        // before reading the newly selected theme/piece from the stylesheet.
        const oldStyle = changed.get(record.target)?.get('style');
        if (record.attributeName === 'class' && oldStyle && record.target.getAttribute('style') === oldStyle.replacement) {
          if (oldStyle.original === null) record.target.removeAttribute('style');
          else record.target.setAttribute('style', oldStyle.original);
          changed.get(record.target).delete('style');
        }
        pending.add(record.target);
      } else record.addedNodes.forEach(node => { if (node instanceof Element) pending.add(node); });
    }
    if (scheduled || !pending.size) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      for (const root of pending) if (root.isConnected) scan(root);
      pending.clear();
      for (const element of changed.keys()) if (!element.isConnected) changed.delete(element);
    });
  }).observe(document.documentElement, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['src', 'srcset', 'style', 'class'],
  });

  chrome.runtime.onMessage.addListener(message => {
    if (message.type === 'IMAGE_FALLBACK_STATE') update(message.state);
  });
  chrome.runtime.sendMessage({ type: 'GET_IMAGE_FALLBACK' }).then(response => {
    if (response?.ok) update(response.state);
  }).catch(() => {});
})();
