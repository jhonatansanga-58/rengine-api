// server.js
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
let TARGET_HOST = 'asm.grupogoit.cloud';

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

// 0. Cargar variables de entorno desde archivo .env local si existe
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const index = trimmed.indexOf('=');
    if (index !== -1) {
      const key = trimmed.substring(0, index).trim();
      const value = trimmed.substring(index + 1).trim().replace(/^['"]|['"]$/g, '');
      process.env[key] = value;
    }
  });
}

// Configurar el host de destino basado en la URL
if (process.env.RENGINE_URL) {
  try {
    const urlObj = new URL(process.env.RENGINE_URL);
    TARGET_HOST = urlObj.hostname;
  } catch (err) {
    console.error(`[Env error] URL inválida en RENGINE_URL:`, process.env.RENGINE_URL);
  }
}

// Estructura para almacenar la sesión del backend en memoria
const backendSession = {
  sessionId: null,
  csrfToken: null,
  cookieSession1: null
};

// Helper para parsear cookies
function parseCookies(cookieHeader) {
  if (!cookieHeader) return {};
  const cookies = {};
  const arrayHeaders = Array.isArray(cookieHeader) ? cookieHeader : [cookieHeader];
  for (const header of arrayHeaders) {
    const parts = header.split(/,(?=[^;]*=)/);
    for (const part of parts) {
      const cookie = part.split(';')[0].trim();
      const [key, val] = cookie.split('=');
      if (key && val) {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

// Helper para hacer peticiones HTTPS
function httpsRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let data = [];
      res.on('data', (chunk) => data.push(chunk));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(data).toString('utf8')
        });
      });
    });
    req.on('error', reject);
    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

// Intentar login en segundo plano
async function authenticateRengine() {
  const url = process.env.RENGINE_URL;
  const username = process.env.RENGINE_USERNAME;
  const password = process.env.RENGINE_PASSWORD;

  if (!url || !username || !password) {
    console.log("[Auth] No se configuraron credenciales completas en process.env. Modo manual/mock activo.");
    return;
  }

  console.log(`[Auth] Intentando inicio de sesión transparente en reNgine (${url}) para usuario "${username}"...`);
  try {
    let initUrl = `${url.replace(/\/$/, '')}/go-xoc/admin_interface/`;
    let initRes = await httpsRequest(initUrl);
    let cookies = parseCookies(initRes.headers['set-cookie']);

    if (initRes.statusCode === 302) {
      const newLocation = `https://${TARGET_HOST}${initRes.headers['location']}`;
      const cookieHeader = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
      initRes = await httpsRequest(newLocation, {
        headers: { 'Cookie': cookieHeader }
      });
      const redirectCookies = parseCookies(initRes.headers['set-cookie']);
      cookies = { ...cookies, ...redirectCookies };
    }

    const csrfToken = cookies['csrftoken'];
    const cookieSession = cookies['cookiesession1'];

    if (!csrfToken) {
      throw new Error("No se pudo obtener el token CSRF inicial.");
    }

    const payload = `username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}&csrfmiddlewaretoken=${encodeURIComponent(csrfToken)}`;
    const cookieHeader = `csrftoken=${csrfToken}${cookieSession ? `; cookiesession1=${cookieSession}` : ''}`;

    const loginUrl = `https://${TARGET_HOST}/login/?next=/go-xoc/admin_interface/`;
    const loginRes = await httpsRequest(loginUrl, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Referer': loginUrl,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: payload
    });

    const sessionCookies = parseCookies(loginRes.headers['set-cookie']);
    const sessionId = sessionCookies['sessionid'] || cookies['sessionid'];

    if (sessionId) {
      backendSession.sessionId = sessionId;
      backendSession.csrfToken = csrfToken;
      backendSession.cookieSession1 = cookieSession || null;
      console.log(`[Auth] ✅ Autenticación exitosa! Sesión cacheada en memoria del servidor.`);
    } else {
      console.error(`[Auth] ❌ Inicio de sesión fallido. Verifique las credenciales en el archivo .env.`);
    }
  } catch (err) {
    console.error(`[Auth] ❌ Error en la conexión de inicio de sesión:`, err.message);
  }
}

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

  // Endpoint para que el frontend obtenga la configuración del proyecto y estado
  if (req.url === '/api/project-config') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({
      mode: process.env.RENGINE_USERNAME ? 'api' : 'mock',
      url: process.env.RENGINE_URL || 'https://asm.grupogoit.cloud/go-xoc',
      project: process.env.RENGINE_PROJECT || 'go-xoc'
    }));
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

    // Inyectar credenciales del backend si el proxy se auto-autenticó.
    // Si no, filtrar las cookies del navegador para pasar solo las permitidas.
    if (backendSession.sessionId) {
      const cookiesList = [
        `sessionid=${backendSession.sessionId}`,
        `csrftoken=${backendSession.csrfToken}`
      ];
      if (backendSession.cookieSession1) {
        cookiesList.push(`cookiesession1=${backendSession.cookieSession1}`);
      }
      headers['cookie'] = cookiesList.join('; ');
      
      // DRF también necesita el encabezado X-CSRFToken para peticiones de escritura
      if (req.method !== 'GET' && req.method !== 'OPTIONS' && backendSession.csrfToken) {
        headers['x-csrftoken'] = backendSession.csrfToken;
      }
    } else if (headers['cookie']) {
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
        console.log(`Forwarded Cookies:`, headers['cookie'] || '(ninguna)');
      }

      const proxyReq = https.request(options, (proxyRes) => {
        const resHeaders = { ...proxyRes.headers };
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
        }
        
        // Reescribir cookies devueltas por el reNgine remoto para remover dominios y forzar Path=/
        if (resHeaders['set-cookie'] && !backendSession.sessionId) {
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
        
        if (csrfTokenFromForm && !backendSession.sessionId) {
          let currentCookie = headers['cookie'] || '';
          if (currentCookie.includes('csrftoken=')) {
            headers['cookie'] = currentCookie.replace(/csrftoken=[^;]+/g, `csrftoken=${csrfTokenFromForm}`);
          } else {
            const separator = currentCookie ? '; ' : '';
            headers['cookie'] = `${currentCookie}${separator}csrftoken=${csrfTokenFromForm}`;
          }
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

// Iniciar sesión y arrancar servidor
authenticateRengine().then(() => {
  server.listen(PORT, () => {
    console.log(`\n=============================================================`);
    console.log(`🚀 reNgine Dashboard disponible en: http://localhost:${PORT}`);
    console.log(`🔒 Proxy CORS de la API activo en: http://localhost:${PORT}/api-proxy/`);
    if (process.env.RENGINE_USERNAME) {
      console.log(`🔑 Autenticación automática activa para usuario: ${process.env.RENGINE_USERNAME}`);
    } else {
      console.log(`ℹ️ Autenticación manual o modo Mock activo (sin variables en .env)`);
    }
    console.log(`=============================================================\n`);
  });
});
