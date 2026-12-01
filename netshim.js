/**
 * Injected into the page before the app loads (see index.js). Wraps WebSocket so the connection can
 * go silent in both directions while it still reports itself open — what a weak mobile network
 * does — and then either release what was held (a latency spike) or drop it (the old connection
 * died, the network is back). Nothing in the app is changed; it only sees its traffic stop.
 */
(() => {
  const RealWebSocket = window.WebSocket;
  const net = { stalled: false, sockets: new Set() };
  window.weakNetwork = net;

  class StallableWebSocket extends EventTarget {
    constructor(url, protocols) {
      super();
      this.url = url;
      this.readyState = 0;
      this.onopen = null;
      this.onmessage = null;
      this.onclose = null;
      this.onerror = null;
      this.protocol = '';
      this.extensions = '';
      this.bufferedAmount = 0;
      this.outbound = [];
      this.inbound = [];
      this.heldClose = null;
      this.detached = false;

      if (net.stalled) {
        // No network: a new connection never completes.
        setTimeout(() => this.fail(), 300);

        return;
      }

      const ws = new RealWebSocket(url, protocols);
      this.ws = ws;
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        this.readyState = 1;
        this.fire('open', new Event('open'));
      };
      ws.onmessage = (event) => {
        if (this.detached) return;
        if (net.stalled) this.inbound.push(event.data);
        else this.deliver(event.data);
      };
      ws.onclose = (event) => {
        if (this.detached) return;
        const init = { code: event.code, reason: event.reason, wasClean: event.wasClean };
        if (net.stalled) this.heldClose = init;
        else this.finish(init);
      };
      ws.onerror = () => {
        if (!this.detached && !net.stalled) this.fire('error', new Event('error'));
      };
      net.sockets.add(this);
    }

    set binaryType(value) {
      this.type = value;
    }

    get binaryType() {
      return this.type || 'arraybuffer';
    }

    fire(type, event) {
      const handler = this[`on${type}`];
      if (handler) handler.call(this, event);
    }

    deliver(data) {
      this.fire('message', new MessageEvent('message', { data }));
    }

    finish(init) {
      this.readyState = 3;
      net.sockets.delete(this);
      this.fire('close', new CloseEvent('close', init));
    }

    fail() {
      this.readyState = 3;
      this.fire('error', new Event('error'));
      this.fire('close', new CloseEvent('close', { code: 1006, wasClean: false }));
    }

    send(data) {
      if (this.detached) return;
      if (net.stalled) this.outbound.push(data);
      else this.ws.send(data);
    }

    close(code, reason) {
      this.readyState = 2;
      this.outbound = [];
      this.inbound = [];
      if (!this.ws) return;
      // A close frame on a stalled line would never arrive either: report it closed right away.
      this.detached = true;
      try {
        this.ws.close(code, reason);
      } catch (error) {
        // already closed
      }
      this.finish({ code: 1000, reason: 'client', wasClean: true });
    }

    release() {
      const { outbound, inbound } = this;
      this.outbound = [];
      this.inbound = [];
      outbound.forEach((data) => this.ws.send(data));
      inbound.forEach((data) => this.deliver(data));
      if (this.heldClose) this.finish(this.heldClose);
    }

    drop() {
      this.detached = true;
      this.outbound = [];
      this.inbound = [];
      // The real socket is left silent, like a dead line: the server notices on its own timeout.
      this.finish({ code: 1006, reason: '', wasClean: false });
    }
  }
  StallableWebSocket.CONNECTING = 0;
  StallableWebSocket.OPEN = 1;
  StallableWebSocket.CLOSING = 2;
  StallableWebSocket.CLOSED = 3;

  net.stall = () => {
    net.stalled = true;
  };
  net.release = () => {
    net.stalled = false;
    [...net.sockets].forEach((socket) => socket.release());
  };
  net.drop = () => {
    net.stalled = false;
    [...net.sockets].forEach((socket) => socket.drop());
  };

  window.WebSocket = StallableWebSocket;
})();
