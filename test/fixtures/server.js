// Test-only HTTP server that imitates the few Pinterest pages pinspo reads.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const file = (name) => readFile(new URL(name, import.meta.url));

/** Start on a random 127.0.0.1 port. `png` is served for any /i.pinimg.com/ path. */
export async function startFixtureServer({ png }) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const path = url.pathname;
    const send = async (name, type = 'text/html; charset=utf-8') => {
      res.writeHead(200, { 'content-type': type });
      res.end(await file(name));
    };
    try {
      if (path.includes('/i.pinimg.com/')) {
        res.writeHead(200, { 'content-type': 'image/png' });
        return res.end(png);
      }
      if (path === '/grid.js') return send('grid.js', 'text/javascript');
      if (/^\/(grid|grid-recaptcha|challenge|signin|captcha|pin|pin-spa)\.html$/.test(path)) return send(path.slice(1));
      if (path === '/search/pins/') {
        const q = url.searchParams.get('q');
        return send(q === 'walled' ? 'signin.html' : q === 'captcha' ? 'captcha.html' : 'grid.html');
      }
      if (path === '/pin/111111/') return send('pin.html');
      if (path === '/pin/222222/') return send('pin-spa.html');
      if (path === '/board.it-test') {
        res.writeHead(302, { location: '/jane/email-ideas/' });
        return res.end();
      }
      if (path === '/pin.it-test') {
        res.writeHead(302, { location: '/pin/111111/' });
        return res.end();
      }
      if (path.split('/').filter(Boolean).length === 2) return send('grid.html'); // a board
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
    } catch (err) {
      res.writeHead(500);
      res.end(String(err));
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, close: () => new Promise((resolve) => server.close(resolve)) };
}
