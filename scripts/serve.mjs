// Servidor estático local para a apresentação. Só usa módulos nativos do Node.js.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const port = Number(process.env.PORT || 3000);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.json': 'application/json' };
try { await stat(resolve(root, 'index.html')); } catch { console.error('Build ausente. Execute npm ci e npm run build antes de iniciar.'); process.exit(1); }
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = resolve(root, `.${path === '/' ? '/index.html' : path}`);
    if (!file.startsWith(root.endsWith(sep) ? root : `${root}${sep}`)) { res.writeHead(403); return res.end('Acesso negado'); }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch { res.writeHead(404); res.end('Arquivo nao encontrado'); }
});
server.on('error', error => { console.error(`Nao foi possivel iniciar na porta ${port}: ${error.message}`); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`EngineLab 3D — http://localhost:${port}\nModo local e offline. Mantenha esta janela aberta. Ctrl+C para encerrar.`));
