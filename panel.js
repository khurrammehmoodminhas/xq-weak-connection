/**
 * The floating Stall / Release / Drop panel (bottom-left). Loaded after netshim.js.
 */
(() => {
  const net = window.weakNetwork;
  let stalledAt = null;
  let ticker = null;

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

  const build = () => {
    if (document.getElementById('weak-net-panel') || !document.body) return;

    const panel = document.createElement('div');
    panel.id = 'weak-net-panel';
    Object.assign(panel.style, {
      position: 'fixed',
      left: '12px',
      bottom: '12px',
      zIndex: '2147483647',
      background: '#1f1b18',
      color: '#fff',
      font: '13px/1.4 system-ui, sans-serif',
      padding: '10px 12px',
      borderRadius: '8px',
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
      display: 'grid',
      gap: '8px',
      minWidth: '230px',
    });

    const title = document.createElement('b');
    title.textContent = 'Network (this window only)';
    const status = document.createElement('div');
    status.textContent = 'Connected';
    const buttons = document.createElement('div');
    Object.assign(buttons.style, { display: 'flex', gap: '6px', flexWrap: 'wrap' });
    const help = document.createElement('div');
    Object.assign(help.style, { opacity: '0.75', fontSize: '12px' });
    help.textContent =
      'Stall: silent but still "open". Release: traffic resumes. Drop: the old connection dies, network is back.';

    const showStatus = (text, color) => {
      status.textContent = text;
      status.style.color = color;
    };

    const addButton = (label, onClick) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      styleButton(button);
      button.addEventListener('click', onClick);
      buttons.appendChild(button);
    };

    addButton('Stall', () => {
      net.stall();
      setNetworkDown(true);
      stalledAt = Date.now();
      clearInterval(ticker);
      ticker = setInterval(() => {
        showStatus(`Stalled for ${Math.round((Date.now() - stalledAt) / 1000)}s`, '#ffb4a8');
      }, 250);
    });

    const resume = (how) => {
      clearInterval(ticker);
      const secs = stalledAt ? Math.round((Date.now() - stalledAt) / 1000) : 0;
      if (how === 'release') net.release();
      else net.drop();
      setNetworkDown(false);
      stalledAt = null;
      showStatus(
        `Connected (${how === 'release' ? 'released' : 'dropped'} after ${secs}s)`,
        '#b8f5c8',
      );
    };
    addButton('Release', () => resume('release'));
    addButton('Drop', () => resume('drop'));

    panel.append(title, status, buttons, help);
    document.body.appendChild(panel);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
  // The app re-renders the body; put the panel back if it goes.
  setInterval(build, 2000);
})();
