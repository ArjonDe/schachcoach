/* Kleiner lokaler Server: node tools/serve.js → http://localhost:8123 */
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
http.createServer((q, r) => {
  const f = path.normalize(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')));
  if (!f.startsWith(root + path.sep)) return r.writeHead(403).end();
  fs.readFile(f, (e, d) => e ? r.writeHead(404).end() : r.writeHead(200, { 'Content-Type': (types[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' }).end(d));
}).listen(8123, '127.0.0.1', () => console.log('http://localhost:8123'));
