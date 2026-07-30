// app.js

const app = {
  // Estado de la Aplicación
  state: {
    view: 'targets-view', // 'targets-view' | 'target-detail-view' | 'settings-view'
    provider: 'mock',     // 'mock' | 'api'
    targets: [],
    selectedTarget: null,
    selectedSeverityFilter: 'ALL',
    globalSearchQuery: '',
    detailSearchQuery: '',
    
    // Configuración API reNgine
    apiConfig: {
      url: 'https://asm.grupogoit.cloud/go-xoc',
      username: '',
      password: '',
      sessionId: ''
    }
  },

  // Inicialización
  init() {
    console.log("[App] Inicializando Dashboard...");
    this.logTerminal("Sistema iniciado. Cargando datos simulados (Mock)...");
    
    // Cargar datos mock por defecto
    this.state.targets = JSON.parse(JSON.stringify(MOCK_DATA));
    
    // Renderizar
    this.renderTargets();
    this.updateProviderBadge();
    
    // Escuchar atajos de teclado o clicks externos
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeModal();
      }
    });

    // Cargar credenciales guardadas en localStorage si existen
    const savedConfig = localStorage.getItem('rengine_config');
    if (savedConfig) {
      try {
        const parsed = JSON.parse(savedConfig);
        this.state.apiConfig = { ...this.state.apiConfig, ...parsed };
        document.getElementById('api-url').value = this.state.apiConfig.url;
        document.getElementById('api-username').value = this.state.apiConfig.username;
        document.getElementById('api-password').value = this.state.apiConfig.password;
        this.logTerminal("Configuración guardada cargada desde localStorage.");
      } catch (err) {
        console.error("Error al cargar localStorage:", err);
      }
    }
  },

  // Alternar entre vistas de la SPA
  switchView(viewId) {
    this.state.view = viewId;
    
    // Actualizar enlaces de navegación lateral
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.remove('active');
    });
    if (viewId === 'targets-view' || viewId === 'target-detail-view') {
      document.getElementById('nav-targets').classList.add('active');
    } else if (viewId === 'settings-view') {
      document.getElementById('nav-settings').classList.add('active');
    }

    // Actualizar secciones de contenido
    document.querySelectorAll('.view-section').forEach(section => {
      section.classList.remove('active');
    });
    
    const targetSection = document.getElementById(viewId);
    if (targetSection) {
      targetSection.classList.add('active');
    }

    // Actualizar título e interfaz en base a la vista activa
    const viewTitle = document.getElementById('view-title');
    const globalSearchContainer = document.getElementById('global-search-container');
    
    if (viewId === 'targets-view') {
      viewTitle.textContent = "Objetivos Escaneados (Targets)";
      globalSearchContainer.style.display = 'flex';
    } else if (viewId === 'target-detail-view') {
      viewTitle.textContent = "Detalle de Vulnerabilidades";
      globalSearchContainer.style.display = 'none';
    } else if (viewId === 'settings-view') {
      viewTitle.textContent = "Configuración de API";
      globalSearchContainer.style.display = 'none';
    }
  },

  // Actualizar el Badge del estado del proveedor (Mock / API)
  updateProviderBadge() {
    const badge = document.getElementById('provider-badge');
    const badgeText = document.getElementById('provider-text');
    const statusCircle = document.getElementById('connection-status-circle');
    const statusTitle = document.getElementById('connection-status-title');
    const statusDesc = document.getElementById('connection-status-desc');
    
    badge.className = 'provider-badge';
    statusCircle.className = 'status-circle';
    
    if (this.state.provider === 'mock') {
      badge.classList.add('mock');
      badgeText.textContent = "Modo: Mock Data";
      statusCircle.classList.add('mock');
      statusTitle.textContent = "Modo Mock Activo";
      statusDesc.textContent = "Visualizando datos de prueba locales.";
    } else {
      badge.classList.add('api-live');
      badgeText.textContent = "Modo: API reNgine";
      statusCircle.classList.add('connected');
      statusTitle.textContent = "Conectado a API";
      statusDesc.textContent = `Sesión establecida con ${this.state.apiConfig.url}`;
    }
  },

  // Renderizar la lista de Targets
  renderTargets() {
    const tbody = document.getElementById('targets-tbody');
    tbody.innerHTML = '';

    // Filtrar targets por búsqueda
    const filtered = this.state.targets.filter(t => 
      t.target.toLowerCase().includes(this.state.globalSearchQuery.toLowerCase())
    );

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="2" class="text-center" style="text-align: center; color: var(--text-muted); padding: 40px;">
            No se encontraron objetivos que coincidan con la búsqueda.
          </td>
        </tr>
      `;
      return;
    }

    filtered.forEach(t => {
      const tr = document.createElement('tr');
      tr.onclick = () => this.viewTargetDetails(t.id);
      
      tr.innerHTML = `
        <td style="font-weight: 500; font-size: 15px;">${t.target}</td>
        <td class="text-right">
          <button class="vuln-count-badge">
            ${t.vulnerabilitiesCount} Vulnerabilities
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  // Entrar a la vista de detalle de un Target
  async viewTargetDetails(targetId) {
    const targetObj = this.state.targets.find(t => t.id === targetId);
    if (!targetObj) return;

    this.state.selectedTarget = targetObj;
    this.state.selectedSeverityFilter = 'ALL';
    this.state.detailSearchQuery = '';
    
    // Limpiar campo de búsqueda de detalles e inicializar botones de filtro
    document.getElementById('detail-search').value = '';
    this.updateFilterButtons();

    // Actualizar nombre del target en el breadcrumb
    document.getElementById('breadcrumb-target-name').textContent = targetObj.target;

    // Si estamos en modo API y no tiene vulnerabilidades cargadas todavía en caché,
    // o queremos recargarlas en tiempo real para ese target:
    if (this.state.provider === 'api' && (!targetObj.vulnerabilities || targetObj.vulnerabilities.length === 0)) {
      this.logTerminal(`Cargando vulnerabilidades de API para target ID: ${targetId}...`);
      try {
        const vulns = await RengineAPI.getVulnerabilities(
          this.state.apiConfig.url,
          targetId,
          this.state.apiConfig.sessionId
        );
        // Mapear vulnerabilidades de reNgine a nuestro formato
        targetObj.vulnerabilities = this.mapApiVulnerabilities(vulns);
        targetObj.vulnerabilitiesCount = targetObj.vulnerabilities.length;
        this.renderTargets(); // refrescar lista
      } catch (err) {
        this.logTerminal(`⚠️ Error cargando vulnerabilidades para ID ${targetId}: ${err.message}`, 'error');
        // Usar un fallback simulado para no romper el flujo
        this.logTerminal("Cargando simulaciones parciales del target para demostración visual.");
        this.simulateTargetVulns(targetObj);
      }
    }

    this.renderVulnerabilities();
    this.switchView('target-detail-view');
  },

  // Mapeo de vulnerabilidades reales de reNgine
  mapApiVulnerabilities(apiVulns) {
    let vulnsArray = [];
    if (Array.isArray(apiVulns)) {
      vulnsArray = apiVulns;
    } else if (apiVulns && Array.isArray(apiVulns.results)) {
      vulnsArray = apiVulns.results;
    } else if (apiVulns && Array.isArray(apiVulns.data)) {
      vulnsArray = apiVulns.data;
    }
    
    return vulnsArray.map((v, index) => {
      // Determinar status (open_status es boolean en reNgine)
      let statusStr = "OPEN";
      if (v.open_status === false) {
        statusStr = "CLOSED";
      } else if (v.status) {
        statusStr = v.status.toString().toUpperCase();
      }

      // Extraer tags
      let tagsList = [];
      if (Array.isArray(v.tags)) {
        tagsList = v.tags.map(t => typeof t === 'object' && t.name ? t.name : t);
      }

      // Determinar cwe (a veces viene cwe_ids como array)
      let cweStr = "";
      if (Array.isArray(v.cwe_ids) && v.cwe_ids.length > 0) {
        cweStr = v.cwe_ids.join(', ');
      } else if (v.cwe_id || v.cwe) {
        cweStr = v.cwe_id || v.cwe;
      }

      // Reconstruir descripción o incluir extracted_results
      let desc = v.description || v.vuln_description || "Sin descripción adicional.";
      if (Array.isArray(v.extracted_results) && v.extracted_results.length > 0) {
        desc += "<br><br><strong>Extracted Results:</strong><pre style='background: rgba(0,0,0,0.25); padding: 12px; border-radius: 4px; font-family: monospace; font-size: 12px; margin-top: 8px; color: #cbd5e1; border: 1px solid rgba(255,255,255,0.06); overflow-x: auto;'>" + v.extracted_results.join('\n') + "</pre>";
      }

      return {
        id: v.id || index + 1,
        source: v.vuln_source || v.source || "N/A",
        title: v.name || v.vuln_name || v.title || "Vulnerabilidad Detectada",
        cwe: cweStr,
        severity: (v.severity || v.vuln_severity || "MEDIUM").toUpperCase(),
        vulnerableUrl: v.http_url || v.vulnerable_url || v.url || "N/A",
        status: statusStr,
        discoveredOn: v.discovered_date || v.discovered_on || "N/A",
        type: v.vuln_type || v.type || "N/A",
        description: desc,
        httpRequest: v.request || v.http_request || "N/A",
        httpResponse: v.response || v.http_response || "N/A",
        tags: tagsList,
        template: v.template || "",
        templateUrl: v.template_url || "",
        templateId: v.template_id || "",
        matcherName: v.matcher_name || "",
        extractedResults: v.extracted_results || [],
        curlCommand: v.curl_command || ""
      };
    });
  },

  // Simular detalles de vulnerabilidades si reNgine no las expuso o no hay conexión
  simulateTargetVulns(targetObj) {
    targetObj.vulnerabilities = [
      {
        id: Math.floor(Math.random() * 1000) + 5000,
        source: "DALFOX",
        title: "XSS (Cross Site Scripting)",
        cwe: "CWE-79",
        severity: "MEDIUM",
        vulnerableUrl: `https://kron.${targetObj.target}/%5C.jsonconfirm.call(null,1)?=`,
        status: "OPEN",
        discoveredOn: "Jul 08, 2026 22:56",
        type: "XSS",
        description: "Evidence: Reflected payload on virtual DOM element.",
        httpRequest: "GET /%5C.jsonconfirm.call(null,1)?= HTTP/1.1\r\nHost: " + targetObj.target,
        httpResponse: "HTTP/1.1 200 OK\r\n\r\nReflected!"
      }
    ];
  },

  // Renderizar las vulnerabilidades asociadas al Target seleccionado
  renderVulnerabilities() {
    const tbody = document.getElementById('vulnerabilities-tbody');
    tbody.innerHTML = '';

    if (!this.state.selectedTarget || !this.state.selectedTarget.vulnerabilities) return;

    let list = this.state.selectedTarget.vulnerabilities;

    // Filtrar por Severidad
    if (this.state.selectedSeverityFilter !== 'ALL') {
      list = list.filter(v => v.severity === this.state.selectedSeverityFilter);
    }

    // Filtrar por Buscador de Detalle
    if (this.state.detailSearchQuery.trim() !== '') {
      const q = this.state.detailSearchQuery.toLowerCase();
      list = list.filter(v => 
        v.title.toLowerCase().includes(q) || 
        v.vulnerableUrl.toLowerCase().includes(q) || 
        v.source.toLowerCase().includes(q)
      );
    }

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="text-center" style="text-align: center; color: var(--text-muted); padding: 40px;">
            No hay vulnerabilidades que coincidan con los filtros actuales.
          </td>
        </tr>
      `;
      return;
    }

    list.forEach(v => {
      const tr = document.createElement('tr');
      tr.onclick = () => this.openModal(v.id);
      
      const titleColor = this.getSeverityColor(v.severity);
      
      const cweHtml = v.cwe ? `<span class="badge-cwe">${v.cwe}</span>` : '';
      const tagsHtml = v.tags && v.tags.length > 0
        ? `<div class="vuln-tags-container">
            ${v.tags.map(tag => `<span class="vuln-tag">${tag}</span>`).join('')}
           </div>`
        : '';

      tr.innerHTML = `
        <td>
          <span class="badge-source">${v.source}</span>
        </td>
        <td>
          <div class="vuln-title-cell">
            <span class="vuln-title" style="color: ${titleColor};">${v.title}</span>
            ${cweHtml}
            ${tagsHtml}
          </div>
        </td>
        <td>
          <span class="severity-pill ${v.severity.toLowerCase()}">${v.severity}</span>
        </td>
        <td>
          <div class="url-cell" title="${v.vulnerableUrl}">${v.vulnerableUrl}</div>
        </td>
        <td>
          <span class="status-pill ${v.status.toLowerCase()}">${v.status}</span>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  // Color exacto por severidad
  getSeverityColor(severity) {
    switch (severity.toUpperCase()) {
      case 'CRITICAL': return 'var(--color-critical)';
      case 'HIGH': return 'var(--color-high)';
      case 'MEDIUM': return 'var(--color-medium)';
      case 'LOW': return '#d97706'; // Amber/Gold color
      case 'INFO': return 'var(--color-low)'; // Blue/cyan
      default: return 'var(--text-primary)';
    }
  },

  // Filtrar severidad desde botones
  filterSeverity(severity) {
    this.state.selectedSeverityFilter = severity;
    this.updateFilterButtons();
    this.renderVulnerabilities();
  },

  // Actualizar los estados activos de los botones de filtro de severidad
  updateFilterButtons() {
    document.querySelectorAll('.btn-filter').forEach(btn => {
      if (btn.getAttribute('data-severity') === this.state.selectedSeverityFilter) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  },

  // Buscador de Targets
  handleSearch(value) {
    this.state.globalSearchQuery = value;
    this.renderTargets();
  },

  // Buscador de Vulnerabilidades
  handleDetailSearch(value) {
    this.state.detailSearchQuery = value;
    this.renderVulnerabilities();
  },

  // Recargar datos (refrescar)
  async refreshData() {
    this.logTerminal("Solicitando actualización de datos...");
    if (this.state.provider === 'mock') {
      this.state.targets = JSON.parse(JSON.stringify(MOCK_DATA));
      this.renderTargets();
      this.logTerminal("Datos mock reiniciados.");
    } else {
      await this.loadApiTargets();
    }
  },

  // Cargar targets de la API
  async loadApiTargets() {
    this.logTerminal("Consultando lista de objetivos en la API...");
    try {
      // 1. Obtener todos los targets de la API
      const responseData = await RengineAPI.getTargets(this.state.apiConfig.url, this.state.apiConfig.sessionId);
      
      let targetsArray = [];
      if (Array.isArray(responseData)) {
        targetsArray = responseData;
      } else if (responseData && Array.isArray(responseData.results)) {
        targetsArray = responseData.results;
      } else if (responseData && Array.isArray(responseData.result)) {
        targetsArray = responseData.result;
      } else if (responseData && Array.isArray(responseData.data)) {
        targetsArray = responseData.data;
      }
      
      // Obtener el slug del proyecto desde la URL configurada
      const urlParts = this.state.apiConfig.url.split('/').filter(Boolean);
      const projectSlug = urlParts[urlParts.length - 1] || 'go-xoc';
      
      // Filtrar targets para que solo muestre los pertenecientes al proyecto actual
      const filteredProjectTargets = targetsArray.filter(t => t.project && t.project.slug === projectSlug);
      
      this.logTerminal(`API retornó ${targetsArray.length || 0} objetivos globales. Filtrados para el proyecto "${projectSlug}": ${filteredProjectTargets.length || 0}.`);
      this.logTerminal("Calculando contadores de vulnerabilidades reales para cada objetivo...");

      // 2. Para cada target del proyecto, obtener la sumatoria real de sus vulnerabilidades en paralelo
      const mappedTargets = await Promise.all(filteredProjectTargets.map(async (t, index) => {
        let totalCount = 0;
        try {
          const commonVulnsData = await RengineAPI.getMostCommonVulnerability(
            this.state.apiConfig.url,
            t.id,
            projectSlug,
            this.state.apiConfig.sessionId
          );
          
          let list = [];
          if (commonVulnsData && Array.isArray(commonVulnsData.result)) {
            list = commonVulnsData.result;
          }
          
          totalCount = list.reduce((sum, item) => sum + (item.count || 0), 0);
        } catch (err) {
          console.warn(`No se pudo obtener most_common_vulnerability para target ${t.id}:`, err);
        }
        
        return {
          id: t.id || index + 1,
          target: t.name || t.target_domain || t.domain || t.target || "Target API",
          vulnerabilitiesCount: totalCount,
          vulnerabilities: [] // Se cargarán al hacer clic
        };
      }));

      this.state.targets = mappedTargets;
      this.renderTargets();
      
      if (this.state.view === 'target-detail-view') {
        this.switchView('targets-view');
      }
    } catch (err) {
      this.logTerminal(`❌ Error al consultar targets: ${err.message}`, 'error');
    }
  },

  // Modales
  openModal(vulnId) {
    if (!this.state.selectedTarget) return;
    const vuln = this.state.selectedTarget.vulnerabilities.find(v => v.id === vulnId);
    if (!vuln) return;

    // Configurar campos del Modal
    const modal = document.getElementById('vuln-modal');
    
    // Título superior del modal (incluye circulo de color de severidad)
    const severityBadge = document.getElementById('modal-severity-badge');
    severityBadge.className = `modal-severity-badge ${vuln.severity.toLowerCase()}`;
    severityBadge.textContent = vuln.severity;
    
    document.getElementById('modal-title').textContent = vuln.title;
    
    // Metadatos
    document.getElementById('modal-vuln-id').textContent = vuln.id;
    document.getElementById('modal-discovered-date').textContent = vuln.discoveredOn;
    document.getElementById('modal-severity-text').textContent = vuln.severity;
    document.getElementById('modal-type-text').textContent = vuln.type;
    document.getElementById('modal-source-text').textContent = vuln.source;
    
    // URL
    const urlLink = document.getElementById('modal-url');
    urlLink.href = vuln.vulnerableUrl;
    urlLink.textContent = vuln.vulnerableUrl;
    if (vuln.vulnerableUrl === 'N/A' || vuln.vulnerableUrl === '#') {
      urlLink.removeAttribute('href');
      urlLink.style.pointerEvents = 'none';
      urlLink.style.textDecoration = 'none';
    } else {
      urlLink.style.pointerEvents = 'auto';
      urlLink.style.textDecoration = 'underline';
    }

    // Contenedor de acordeones
    const accordionContainer = modal.querySelector('.accordion-container');
    accordionContainer.innerHTML = ''; // Limpiar todo

    let firstActiveSet = false;

    const addAccordionItem = (title, contentHtml) => {
      const activeClass = !firstActiveSet ? 'active' : '';
      const maxHeight = !firstActiveSet ? '400px' : '0';
      const arrowIcon = !firstActiveSet ? '▼' : '▶';
      firstActiveSet = true;

      const itemDiv = document.createElement('div');
      itemDiv.className = `accordion-item ${activeClass}`;
      itemDiv.innerHTML = `
        <button class="accordion-trigger" onclick="app.toggleAccordion(this)">
          <span class="trigger-text">${title}</span>
          <span class="trigger-icon">${arrowIcon}</span>
        </button>
        <div class="accordion-content" style="max-height: ${maxHeight};">
          <div class="inner-content">
            ${contentHtml}
          </div>
        </div>
      `;
      accordionContainer.appendChild(itemDiv);
    };

    // 1. Vulnerability Description
    if (vuln.description && vuln.description !== 'N/A') {
      addAccordionItem('Vulnerability Description', `<p style="line-height: 1.6; color: var(--text-secondary);">${vuln.description}</p>`);
    }

    // 2. Vulnerability Classification (CWE)
    if (vuln.cwe) {
      addAccordionItem('Vulnerability Classification', `
        <div style="display: flex; align-items: center; gap: 10px;">
          <span class="meta-label" style="font-weight: 600; color: var(--text-secondary); width: 80px;">CWE IDs</span>
          <span class="badge-cwe" style="margin-top: 0;">${vuln.cwe}</span>
        </div>
      `);
    }

    // 3. Nuclei Template Details
    if (vuln.template || vuln.templateId || vuln.templateUrl || vuln.matcherName) {
      let detailsHtml = `
        <div style="display: flex; flex-direction: column; gap: 8px;">
      `;
      if (vuln.template) {
        detailsHtml += `
          <div style="display: flex; align-items: baseline; gap: 8px;">
            <span style="font-weight: 600; color: var(--text-secondary); width: 120px; flex-shrink: 0;">Template</span>
            <span style="font-family: monospace; color: var(--text-primary); font-size: 13px;">${vuln.template}</span>
          </div>
        `;
      }
      if (vuln.templateUrl) {
        detailsHtml += `
          <div style="display: flex; align-items: baseline; gap: 8px;">
            <span style="font-weight: 600; color: var(--text-secondary); width: 120px; flex-shrink: 0;">Template URL</span>
            <a href="${vuln.templateUrl}" target="_blank" style="color: var(--text-link); text-decoration: underline; font-size: 13px;">${vuln.templateUrl}</a>
          </div>
        `;
      }
      if (vuln.templateId) {
        detailsHtml += `
          <div style="display: flex; align-items: baseline; gap: 8px;">
            <span style="font-weight: 600; color: var(--text-secondary); width: 120px; flex-shrink: 0;">Template ID</span>
            <span style="font-family: monospace; color: var(--text-primary); font-size: 13px;">${vuln.templateId}</span>
          </div>
        `;
      }
      if (vuln.matcherName) {
        detailsHtml += `
          <div style="display: flex; align-items: baseline; gap: 8px;">
            <span style="font-weight: 600; color: var(--text-secondary); width: 120px; flex-shrink: 0;">Matcher Name</span>
            <span style="font-family: monospace; color: var(--text-primary); font-size: 13px;">${vuln.matcherName}</span>
          </div>
        `;
      }
      detailsHtml += `</div>`;
      addAccordionItem('Nuclei Template Details', detailsHtml);
    }

    // 4. CURL Command
    if (vuln.curlCommand) {
      addAccordionItem('CURL Command', `
        <pre class="raw-http" style="color: #f43f5e; background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.06); padding: 12px; border-radius: 4px; font-family: monospace; font-size: 13px; overflow-x: auto; white-space: pre-wrap; word-break: break-all;">${vuln.curlCommand}</pre>
      `);
    }

    // 5. Extracted Results
    if (vuln.extractedResults && vuln.extractedResults.length > 0) {
      const resultsList = vuln.extractedResults.map(r => `<li>${r}</li>`).join('');
      addAccordionItem('Extracted Results', `
        <ul style="padding-left: 20px; color: var(--text-secondary); line-height: 1.6; display: flex; flex-direction: column; gap: 6px;">
          ${resultsList}
        </ul>
      `);
    }

    // 6. HTTP Request
    if (vuln.httpRequest && vuln.httpRequest !== 'N/A') {
      addAccordionItem('HTTP Request', `
        <pre class="raw-http" style="background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.06); padding: 12px; border-radius: 4px; font-family: monospace; font-size: 13px; overflow-x: auto; white-space: pre-wrap; color: #cbd5e1;">${vuln.httpRequest}</pre>
      `);
    }

    // 7. HTTP Response
    if (vuln.httpResponse && vuln.httpResponse !== 'N/A') {
      addAccordionItem('HTTP Response', `
        <pre class="raw-http" style="background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.06); padding: 12px; border-radius: 4px; font-family: monospace; font-size: 13px; overflow-x: auto; white-space: pre-wrap; color: #cbd5e1;">${vuln.httpResponse}</pre>
      `);
    }

    // Activar Overlay
    modal.classList.add('active');
  },

  closeModal() {
    document.getElementById('vuln-modal').classList.remove('active');
  },

  handleModalOverlayClick(event) {
    // Si hace click exactamente en el fondo (overlay), cerrar
    if (event.target.id === 'vuln-modal') {
      this.closeModal();
    }
  },

  // Acordeones dentro del modal
  toggleAccordion(trigger) {
    const item = trigger.closest('.accordion-item');
    const content = item.querySelector('.accordion-content');
    const isActive = item.classList.contains('active');

    // Cerrar los otros
    const allItems = item.closest('.accordion-container').querySelectorAll('.accordion-item');
    allItems.forEach(i => {
      i.classList.remove('active');
      i.querySelector('.accordion-content').style.maxHeight = '0';
      const icon = i.querySelector('.trigger-icon');
      if (icon) icon.textContent = '▶';
    });

    // Toggle el seleccionado
    if (!isActive) {
      item.classList.add('active');
      content.style.maxHeight = '400px'; // Ajustar altura
      const icon = trigger.querySelector('.trigger-icon');
      if (icon) icon.textContent = '▼';
    }
  },

  // Log en Consola de Configuración
  logTerminal(message, type = 'info') {
    const terminal = document.getElementById('logs-terminal');
    if (!terminal) return;

    const time = new Date().toLocaleTimeString();
    let prefix = `[${time}] `;
    if (type === 'error') {
      prefix += `❌ `;
    } else if (type === 'success') {
      prefix += `✅ `;
    }

    terminal.textContent += `\n${prefix}${message}`;
    // Scroll al final
    terminal.scrollTop = terminal.scrollHeight;
  },

  clearLogs() {
    document.getElementById('logs-terminal').textContent = "[Registro de conexión reseteado]";
  },

  // Lógica para Probar Conexión con reNgine real
  async testConnection() {
    const urlInput = document.getElementById('api-url').value.trim();
    const usernameInput = document.getElementById('api-username').value.trim();
    const passwordInput = document.getElementById('api-password').value.trim();
    
    const circle = document.getElementById('connection-status-circle');
    circle.className = 'status-circle'; // limpiar animaciones
    circle.style.backgroundColor = 'var(--text-muted)';
    
    this.clearLogs();
    this.logTerminal(`1. Conectando a servidor: ${urlInput}...`);
    this.logTerminal(`2. Autenticando usuario: ${usernameInput}...`);

    try {
      const res = await RengineAPI.login(urlInput, usernameInput, passwordInput);
      
      if (res.success) {
        this.logTerminal("Conexión de autenticación exitosa!", "success");
        this.logTerminal(`Session ID obtenido: ${res.sessionId.substring(0, 10)}...`, "success");
        
        // Guardar configuración en el estado
        this.state.provider = 'api';
        this.state.apiConfig = {
          url: urlInput,
          username: usernameInput,
          password: passwordInput,
          sessionId: res.sessionId
        };

        // Guardar en localStorage
        localStorage.setItem('rengine_config', JSON.stringify({
          url: urlInput,
          username: usernameInput,
          password: passwordInput
        }));

        this.updateProviderBadge();
        
        // Cargar targets de la API real
        await this.loadApiTargets();

        this.logTerminal("Dashboard sincronizado exitosamente con la API real de reNgine.", "success");
      } else {
        throw new Error("Inicio de sesión fallido. Verifique su usuario y contraseña.");
      }
    } catch (err) {
      this.logTerminal(`Error de conexión: ${err.message}`, 'error');
      this.logTerminal("Verifique la consola del navegador por problemas de CORS.", 'error');
      
      circle.className = 'status-circle error';
      document.getElementById('connection-status-title').textContent = "Error de Conexión";
      document.getElementById('connection-status-desc').textContent = err.message;
    }
  },

  // Restablecer a los datos mock locales
  resetToMock() {
    this.state.provider = 'mock';
    this.state.targets = JSON.parse(JSON.stringify(MOCK_DATA));
    this.renderTargets();
    this.updateProviderBadge();
    
    this.clearLogs();
    this.logTerminal("Cargado modo Mock Data local.", "info");
    
    if (this.state.view === 'target-detail-view') {
      this.switchView('targets-view');
    }
  }
};

// Iniciar aplicación una vez cargado el DOM
document.addEventListener('DOMContentLoaded', () => {
  app.init();
});
