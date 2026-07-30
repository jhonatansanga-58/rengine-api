// server.js
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const TARGET_HOST = 'asm.grupogoit.cloud';

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  // Manejo de peticiones de Preflight (OPTIONS) para evitar bloqueos CORS locales
  if (req.method === 'OPTIONS') {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, DELETE',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Credentials': 'true'
    });
    res.end();
    return;
  }

  // 1. Interceptar peticiones dirigidas al Proxy de reNgine
  if (req.url.startsWith('/api-proxy/')) {
    const targetPath = req.url.slice('/api-proxy'.length);
    console.log(`[Proxy] Forwarding: ${req.method} ${req.url} -> https://${TARGET_HOST}${targetPath}`);

    // Copiar cabeceras originales del cliente adaptando el Host y Origen
    const headers = { ...req.headers };
    headers['host'] = TARGET_HOST;
    
    if (headers['referer']) {
      headers['referer'] = headers['referer']
        .replace(req.headers.host, TARGET_HOST)
        .replace('http://', 'https://')
        .replace('/api-proxy', '');
    }
    if (headers['origin']) {
      headers['origin'] = headers['origin']
        .replace(req.headers.host, TARGET_HOST)
        .replace('http://', 'https://')
        .replace('/api-proxy', '');
    }

    // Filtrar cookies para enviar únicamente las que pertenecen a reNgine.
    // Esto evita que cookies de otros proyectos en localhost (como Medusa, Stripe, Next.js)
    // causen desbordamientos de cabecera o bloqueos (500) en el WAF/servidor remoto.
    if (headers['cookie']) {
      const allowedCookies = ['csrftoken', 'sessionid', 'cookiesession1'];
      const splitCookies = headers['cookie'].split(';').map(c => c.trim());
      const filtered = splitCookies.filter(c => {
        const eqIdx = c.indexOf('=');
        if (eqIdx === -1) return false;
        const name = c.substring(0, eqIdx).trim();
        return allowedCookies.includes(name);
      });
      headers['cookie'] = filtered.join('; ');
    }

    const performProxyRequest = (bodyBuffer = null) => {
      const options = {
        hostname: TARGET_HOST,
        port: 443,
        path: targetPath,
        method: req.method,
        headers: headers
      };

      if (req.url.includes('login') || req.url.includes('admin_interface')) {
        console.log(`\n--- [DEBUG PROXY REQUEST: ${req.method}] ${req.url} ---`);
        console.log(`Browser Cookies sent:`, req.headers['cookie'] || '(ninguna)');
        console.log(`Filtered Cookies sent to reNgine:`, headers['cookie'] || '(ninguna)');
        console.log(`Headers sent to reNgine:`, JSON.stringify(headers, null, 2));
      }

      const proxyReq = https.request(options, (proxyRes) => {
        // Duplicar cabeceras de respuesta y agregar los permisos CORS
        const resHeaders = { ...proxyRes.headers };
        
        // Construir el origen exacto del cliente (evita el uso del comodín '*' que bloquea peticiones con credenciales)
        const clientOrigin = req.headers.origin || (req.headers.host ? `http://${req.headers.host}` : '*');
        resHeaders['Access-Control-Allow-Origin'] = clientOrigin;
        resHeaders['Access-Control-Allow-Credentials'] = 'true';
        resHeaders['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS, PUT, DELETE';
        resHeaders['Access-Control-Allow-Headers'] = '*';
        
        // Reescribir redirecciones Location para que sigan pasando por el proxy
        if (resHeaders['location']) {
          let loc = resHeaders['location'];
          if (loc.startsWith('/')) {
            resHeaders['location'] = '/api-proxy' + loc;
          } else if (loc.includes(TARGET_HOST)) {
            resHeaders['location'] = loc.replace(`https://${TARGET_HOST}`, '/api-proxy');
          }
          console.log(`[Proxy] Rewrote Location header: ${loc} -> ${resHeaders['location']}`);
        }
        
        if (req.url.includes('login') || req.url.includes('admin_interface')) {
          console.log(`\n--- [DEBUG PROXY RESPONSE: ${proxyRes.statusCode}] ${req.url} ---`);
          console.log(`Original Set-Cookie from reNgine:`, proxyRes.headers['set-cookie'] || '(ninguna)');
        }

        // Reescribir cookies devueltas por el reNgine remoto para remover dominios y forzar Path=/
        // Esto asegura que el navegador acepte y guarde las cookies csrftoken y sessionid en localhost
        if (resHeaders['set-cookie']) {
          const cookies = Array.isArray(resHeaders['set-cookie'])
            ? resHeaders['set-cookie']
            : [resHeaders['set-cookie']];
          resHeaders['set-cookie'] = cookies.map(c => {
            const parts = c.split(';').map(p => p.trim());
            const cleanedParts = parts.map(part => {
              const lower = part.toLowerCase();
              if (lower.startsWith('domain=')) return null;
              if (lower.startsWith('path=')) return 'Path=/';
              if (lower === 'secure') return null;
              return part;
            }).filter(Boolean);
            return cleanedParts.join('; ');
          });
          
          if (req.url.includes('login') || req.url.includes('admin_interface')) {
            console.log(`Rewritten Set-Cookie sent to Browser:`, resHeaders['set-cookie']);
          }
        }

        res.writeHead(proxyRes.statusCode, resHeaders);
        proxyRes.pipe(res);
      });

      proxyReq.on('error', (err) => {
        console.error(`[Proxy Error] Falló comunicación con reNgine:`, err.message);
        res.writeHead(500, { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify({ error: 'Proxy Connection Failed', details: err.message }));
      });

      if (bodyBuffer) {
        proxyReq.write(bodyBuffer);
      }
      proxyReq.end();
    };

    // Si es una petición de escritura, leemos el cuerpo para forzar/inyectar la cookie csrftoken si fuese necesario
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      let bodyData = [];
      req.on('data', (chunk) => {
        bodyData.push(chunk);
      });
      req.on('end', () => {
        const buffer = Buffer.concat(bodyData);
        const bodyStr = buffer.toString('utf8');
        
        let csrfTokenFromForm = '';
        if (bodyStr.includes('csrfmiddlewaretoken=')) {
          const match = bodyStr.match(/csrfmiddlewaretoken=([^&]+)/);
          if (match) {
            csrfTokenFromForm = decodeURIComponent(match[1]);
          }
        }
        
        if (csrfTokenFromForm) {
          let currentCookie = headers['cookie'] || '';
          // Reemplazar o agregar la cookie csrftoken de forma mandatoria
          if (currentCookie.includes('csrftoken=')) {
            headers['cookie'] = currentCookie.replace(/csrftoken=[^;]+/g, `csrftoken=${csrfTokenFromForm}`);
          } else {
            const separator = currentCookie ? '; ' : '';
            headers['cookie'] = `${currentCookie}${separator}csrftoken=${csrfTokenFromForm}`;
          }
          console.log(`[Proxy] Forzando inyección de cookie CSRF en la llamada saliente: csrftoken=${csrfTokenFromForm}`);
        }
        
        performProxyRequest(buffer);
      });
    } else {
      performProxyRequest();
    }
    return;
  }

  // 2. Servir archivos estáticos del Dashboard
  let filePath = '.' + req.url;
  if (filePath === './') {
    filePath = './index.html';
  }

  const extname = String(path.extname(filePath)).toLowerCase();
  const contentType = MIME_TYPES[extname] || 'application/octet-stream';

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html' });
        res.end('<h1>404 Not Found</h1>', 'utf-8');
      } else {
        res.writeHead(500);
        res.end(`Server Error: ${error.code}\n`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, () => {
  console.log(`\n=============================================================`);
  console.log(`🚀 reNgine Dashboard disponible en: http://localhost:${PORT}`);
  console.log(`🔒 Proxy CORS de la API activo en: http://localhost:${PORT}/api-proxy/`);
  console.log(`=============================================================\n`);
});
