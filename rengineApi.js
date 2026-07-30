// rengineApi.js

/**
 * Módulo de integración con la API de reNgine.
 * Encapsula la lógica de autenticación (basada en cookies de sesión y tokens CSRF)
 * y la obtención de datos desde la API.
 */

const RengineAPI = {
  // Resuelve la URL para usar el proxy local si está corriendo sobre HTTP/HTTPS
  getProxyUrl(url) {
    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      if (url.includes('asm.grupogoit.cloud')) {
        try {
          const parsed = new URL(url);
          const pathname = parsed.pathname.replace(/\/$/, '');
          console.log(`[RengineAPI] Servidor web detectado. Redirigiendo a proxy: /api-proxy${pathname}`);
          return `/api-proxy${pathname}`;
        } catch (e) {
          return '/api-proxy/go-xoc';
        }
      }
    }
    return url;
  },

  // Helper para parsear cookies del encabezado 'set-cookie'
  parseCookies(cookieHeader) {
    if (!cookieHeader) return {};
    const cookies = {};
    const parts = cookieHeader.split(/,(?=[^;]*=)/);
    for (const part of parts) {
      const cookie = part.split(';')[0].trim();
      const [key, val] = cookie.split('=');
      if (key && val) {
        cookies[key] = val;
      }
    }
    return cookies;
  },

  /**
   * Intenta iniciar sesión en reNgine.
   */
  async login(baseUrl, username, password) {
    const resolvedBaseUrl = this.getProxyUrl(baseUrl);
    const loginUrl = `${resolvedBaseUrl}/admin_interface/`;
    
    console.log(`[RengineAPI] Iniciando proceso de login en: ${loginUrl}`);
    
    // 1. Obtener CSRF Token inicial (forzamos un login fresco omitiendo cookies previas)
    const initResponse = await fetch(loginUrl, {
      method: 'GET',
      credentials: 'omit'
    });

    const finalLoginUrl = initResponse.url;
    console.log(`[RengineAPI] URL de formulario de login obtenida: ${finalLoginUrl}`);

    let csrfToken = '';
    
    // Intentar leer de cabecera set-cookie (entornos Node)
    const setCookieHeader = initResponse.headers.get('set-cookie');
    if (setCookieHeader) {
      const cookies = this.parseCookies(setCookieHeader);
      csrfToken = cookies['csrftoken'] || '';
    }

    // Buscar en cookies del documento si es del mismo origen
    if (!csrfToken && typeof document !== 'undefined') {
      const match = document.cookie.match(/csrftoken=([^;]+)/);
      if (match) csrfToken = match[1];
    }

    // Parsear del DOM de la página de login (input csrfmiddlewaretoken)
    if (!csrfToken) {
      const htmlText = await initResponse.text();
      const csrfMatch = htmlText.match(/name="csrfmiddlewaretoken" value="([^"]+)"/);
      if (csrfMatch) csrfToken = csrfMatch[1];
    }

    if (!csrfToken) {
      throw new Error("No se pudo obtener el token CSRF inicial de reNgine. Verifique la URL y permisos CORS.");
    }
    
    console.log("[RengineAPI] Token CSRF obtenido:", csrfToken.substring(0, 8) + "...");

    // 2. Enviar POST con credenciales al URL final del formulario de login
    const payload = new URLSearchParams();
    payload.append('username', username);
    payload.append('password', password);
    payload.append('csrfmiddlewaretoken', csrfToken);

    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded'
    };

    // Intentar agregar Cookie header (si no estamos en navegador restrictivo)
    if (csrfToken) {
      headers['Referer'] = finalLoginUrl;
      try {
        headers['Cookie'] = `csrftoken=${csrfToken}`;
      } catch (e) {
        console.warn("[RengineAPI] Ignorando cabecera Cookie manual en navegador.");
      }
    }

    console.log(`[RengineAPI] Enviando POST de login a: ${finalLoginUrl}`);
    const loginResponse = await fetch(finalLoginUrl, {
      method: 'POST',
      headers: headers,
      body: payload,
      redirect: 'follow',
      credentials: 'include'
    });

    let sessionId = '';
    const loginCookiesHeader = loginResponse.headers.get('set-cookie');
    if (loginCookiesHeader) {
      const cookies = this.parseCookies(loginCookiesHeader);
      sessionId = cookies['sessionid'] || '';
    }

    if (!sessionId && typeof document !== 'undefined') {
      const match = document.cookie.match(/sessionid=([^;]+)/);
      if (match) sessionId = match[1];
    }

    const loginSucceeded = loginResponse.ok && !loginResponse.url.includes('/login/');
    
    console.log(`[RengineAPI] Intento de login completado. Éxito: ${loginSucceeded}. Código HTTP: ${loginResponse.status}`);
    
    return {
      status: loginResponse.status,
      success: loginSucceeded,
      sessionId: sessionId || 'browser-managed',
      csrfToken: csrfToken
    };
  },

  /**
   * Obtiene la lista de targets de la API de reNgine
   */
  async getTargets(baseUrl, sessionId = 'browser-managed') {
    const resolvedBaseUrl = this.getProxyUrl(baseUrl);
    // Quitar /go-xoc si está presente para usar la ruta raíz de la API
    const apiRoot = resolvedBaseUrl.replace(/\/go-xoc\/?$/, '');
    const apiUrl = `${apiRoot}/api/listTargets/?format=json`;
    console.log(`[RengineAPI] Solicitando objetivos de: ${apiUrl}`);

    const headers = {};
    if (sessionId && sessionId !== 'browser-managed') {
      headers['Cookie'] = `sessionid=${sessionId}`;
    }

    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: headers,
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Error en API. Código HTTP: ${response.status}`);
    }

    const targets = await response.json();
    return targets;
  },

  /**
   * Obtiene las vulnerabilidades filtradas por target
   */
  async getVulnerabilities(baseUrl, targetId, sessionId = 'browser-managed') {
    const resolvedBaseUrl = this.getProxyUrl(baseUrl);
    // Quitar /go-xoc si está presente para usar la ruta raíz de la API
    const apiRoot = resolvedBaseUrl.replace(/\/go-xoc\/?$/, '');
    const apiUrl = `${apiRoot}/api/listVulnerability/?target_id=${targetId}&format=json`;
    console.log(`[RengineAPI] Solicitando vulnerabilidades de: ${apiUrl}`);

    const headers = {};
    if (sessionId && sessionId !== 'browser-managed') {
      headers['Cookie'] = `sessionid=${sessionId}`;
    }

    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: headers,
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Error en API de vulnerabilidades. Código HTTP: ${response.status}`);
    }

    return await response.json();
  },

  /**
   * Obtiene la lista de targets con sus contadores de vulnerabilidades (Most Vulnerable)
   */
  async getMostVulnerable(baseUrl, sessionId = 'browser-managed') {
    const resolvedBaseUrl = this.getProxyUrl(baseUrl);
    const apiRoot = resolvedBaseUrl.replace(/\/go-xoc\/?$/, '');
    const apiUrl = `${apiRoot}/api/fetch/most_vulnerable/?format=json`;
    console.log(`[RengineAPI] Solicitando most_vulnerable de: ${apiUrl}`);

    const headers = {
      'Content-Type': 'application/json'
    };
    if (sessionId && sessionId !== 'browser-managed') {
      headers['Cookie'] = `sessionid=${sessionId}`;
    }
    
    const csrfToken = this.getCookie('csrftoken');
    if (csrfToken) {
      headers['X-CSRFToken'] = csrfToken;
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({}),
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Error en API most_vulnerable. Código HTTP: ${response.status}`);
    }

    return await response.json();
  },

  /**
   * Obtiene las vulnerabilidades más comunes agrupadas para un target
   */
  async getMostCommonVulnerability(baseUrl, targetId, projectSlug, sessionId = 'browser-managed') {
    const resolvedBaseUrl = this.getProxyUrl(baseUrl);
    const apiRoot = resolvedBaseUrl.replace(/\/go-xoc\/?$/, '');
    const apiUrl = `${apiRoot}/api/fetch/most_common_vulnerability/?format=json`;
    console.log(`[RengineAPI] Solicitando most_common_vulnerability para target ${targetId}: ${apiUrl}`);

    const headers = {
      'Content-Type': 'application/json'
    };
    if (sessionId && sessionId !== 'browser-managed') {
      headers['Cookie'] = `sessionid=${sessionId}`;
    }
    
    const csrfToken = this.getCookie('csrftoken');
    if (csrfToken) {
      headers['X-CSRFToken'] = csrfToken;
    }

    const payload = {
      ignore_info: false,
      limit: 50,
      slug: projectSlug,
      target_id: targetId
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload),
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`Error en API most_common_vulnerability. Código HTTP: ${response.status}`);
    }

    return await response.json();
  },

  // Helper para leer cookies del navegador
  getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
    return null;
  }
};

export default RengineAPI;
