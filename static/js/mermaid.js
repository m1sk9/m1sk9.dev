// Diagrams stay inert on the page so the wheel keeps scrolling the article;
// pele's pan/zoom is enabled only inside the click-to-open overlay.
(() => {
  const overlayZoom = { zoom: { always: true } };

  const openOverlay = (source) => {
    const overlay = document.createElement('div');
    overlay.className = 'mermaid-overlay';
    const stage = document.createElement('div');
    stage.className = 'mermaid-overlay-stage';
    overlay.append(stage);
    document.body.append(overlay);
    document.documentElement.style.overflow = 'hidden';
    pele.mount(stage, source, overlayZoom);

    const close = () => {
      overlay.remove();
      document.documentElement.style.overflow = '';
      document.removeEventListener('keydown', onKeydown);
    };
    const onKeydown = (event) => {
      if (event.key === 'Escape') close();
    };
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', onKeydown);
  };

  for (const el of document.querySelectorAll('pre.mermaid')) {
    const source = el.textContent;
    pele.mount(el, source, { zoom: false });
    el.addEventListener('click', () => openOverlay(source));
  }
})();
