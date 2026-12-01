/**
 * The floating Stall / Release / Drop panel. Loaded after netshim.js.
 *
 * Drag it by its title bar. "–" shrinks it to a small round icon (red while stalled, green when
 * connected); click the icon to open it again, or drag the icon out of the way.
 */
(() => {
  const net = window.weakNetwork;
  const COLORS = { connected: '#b8f5c8', stalled: '#ffb4a8', iconOk: '#2e7d4f', iconStalled: '#c0392b' };
  const DRAG_THRESHOLD_PX = 4;

  // Survives the app re-rendering the page (the panel is rebuilt with the same state).
  const ui = {
    position: { left: 12, top: null }, // top null = pinned 12px from the bottom until first drag
    minimized: false,
    statusText: 'Connected',
    statusColor: COLORS.connected,
    stalledAt: null,
    ticker: null,
  };

  const setNetworkDown = (down) => window.weakNetworkSetDown && window.weakNetworkSetDown(down);

  const styleButton = (button) => {
    Object.assign(button.style, {
      padding: '4px 10px',
      borderRadius: '5px',
      border: '1px solid #fff',
      background: 'transparent',
      color: '#fff',
      cursor: 'pointer',
      font: '600 12px system-ui, sans-serif',
    });
  };

  const placeBox = (box) => {
    box.style.left = `${ui.position.left}px`;
    if (ui.position.top === null) {
      box.style.top = '';
      box.style.bottom = '12px';
    } else {
      box.style.bottom = '';
      box.style.top = `${ui.position.top}px`;
    }
  };

  // Drags `box` by `handle`; calls onClick instead when the pointer barely moved.
  const makeDraggable = (box, handle, onClick) => {
    handle.style.cursor = 'grab';
    handle.style.touchAction = 'none';
    handle.addEventListener('pointerdown', (down) => {
      if (down.button !== 0 || down.target.closest('button')) return;
      const rect = box.getBoundingClientRect();
      const offsetX = down.clientX - rect.left;
      const offsetY = down.clientY - rect.top;
      let moved = false;
      handle.setPointerCapture(down.pointerId);
      handle.style.cursor = 'grabbing';

      const onMove = (move) => {
        if (!moved && Math.hypot(move.clientX - down.clientX, move.clientY - down.clientY) < DRAG_THRESHOLD_PX) return;
        moved = true;
        const maxLeft = window.innerWidth - box.offsetWidth;
        const maxTop = window.innerHeight - box.offsetHeight;
        ui.position = {
          left: Math.min(Math.max(0, move.clientX - offsetX), maxLeft),
          top: Math.min(Math.max(0, move.clientY - offsetY), maxTop),
        };
        placeBox(box);
      };
      const onUp = () => {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.style.cursor = 'grab';
        if (!moved && onClick) onClick();
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
    });
  };

  const render = () => {
    const panel = document.getElementById('weak-net-panel');
    const icon = document.getElementById('weak-net-icon');
    if (panel) {
      panel.style.display = ui.minimized ? 'none' : 'grid';
      placeBox(panel);
      panel.querySelector('[data-status]').textContent = ui.statusText;
      panel.querySelector('[data-status]').style.color = ui.statusColor;
    }
    if (icon) {
      icon.style.display = ui.minimized ? 'flex' : 'none';
      icon.style.background = ui.stalledAt ? COLORS.iconStalled : COLORS.iconOk;
      icon.title = `${ui.statusText} (click to open, drag to move)`;
      placeBox(icon);
    }
  };

  const showStatus = (text, color) => {
    ui.statusText = text;
    ui.statusColor = color;
    render();
  };

  const stall = () => {
    net.stall();
    setNetworkDown(true);
    ui.stalledAt = Date.now();
    clearInterval(ui.ticker);
    ui.ticker = setInterval(() => {
      showStatus(`Stalled for ${Math.round((Date.now() - ui.stalledAt) / 1000)}s`, COLORS.stalled);
    }, 250);
    showStatus('Stalled for 0s', COLORS.stalled);
  };

  const resume = (how) => {
    clearInterval(ui.ticker);
    const secs = ui.stalledAt ? Math.round((Date.now() - ui.stalledAt) / 1000) : 0;
    if (how === 'release') net.release();
    else net.drop();
    setNetworkDown(false);
    ui.stalledAt = null;
    showStatus(`Connected (${how === 'release' ? 'released' : 'dropped'} after ${secs}s)`, COLORS.connected);
  };

  const buildPanel = () => {
    const panel = document.createElement('div');
    panel.id = 'weak-net-panel';
    Object.assign(panel.style, {
      position: 'fixed',
      zIndex: '2147483647',
      background: '#1f1b18',
      color: '#fff',
      font: '13px/1.4 system-ui, sans-serif',
      padding: '8px 12px 10px',
      borderRadius: '8px',
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
      gap: '8px',
      width: '250px',
      userSelect: 'none',
    });

    const header = document.createElement('div');
    Object.assign(header.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' });
    const title = document.createElement('b');
    title.textContent = '⠿ Network (this window)';
    const minimize = document.createElement('button');
    minimize.type = 'button';
    minimize.textContent = '–';
    minimize.title = 'Minimize';
    styleButton(minimize);
    minimize.style.padding = '0 8px';
    minimize.addEventListener('click', () => {
      ui.minimized = true;
      render();
    });
    header.append(title, minimize);

    const status = document.createElement('div');
    status.dataset.status = '';

    const buttons = document.createElement('div');
    Object.assign(buttons.style, { display: 'flex', gap: '6px', flexWrap: 'wrap' });
    [
      ['Stall', stall],
      ['Release', () => resume('release')],
      ['Drop', () => resume('drop')],
    ].forEach(([label, onClick]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      styleButton(button);
      button.addEventListener('click', onClick);
      buttons.appendChild(button);
    });

    const help = document.createElement('div');
    Object.assign(help.style, { opacity: '0.75', fontSize: '12px' });
    help.textContent =
      'Stall: silent but still "open". Release: traffic resumes. Drop: the old connection dies, network is back.';

    panel.append(header, status, buttons, help);
    makeDraggable(panel, header);

    return panel;
  };

  const buildIcon = () => {
    const icon = document.createElement('div');
    icon.id = 'weak-net-icon';
    Object.assign(icon.style, {
      position: 'fixed',
      zIndex: '2147483647',
      width: '40px',
      height: '40px',
      borderRadius: '50%',
      color: '#fff',
      font: '700 11px system-ui, sans-serif',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
      userSelect: 'none',
    });
    icon.textContent = 'NET';
    makeDraggable(icon, icon, () => {
      ui.minimized = false;
      render();
    });

    return icon;
  };

  const build = () => {
    if (!document.body) return;
    if (!document.getElementById('weak-net-panel')) document.body.appendChild(buildPanel());
    if (!document.getElementById('weak-net-icon')) document.body.appendChild(buildIcon());
    render();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
  // The app re-renders the body; put the panel back if it goes.
  setInterval(build, 2000);
})();
