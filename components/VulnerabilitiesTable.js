// components/VulnerabilitiesTable.js

export class VulnerabilitiesTable {
  constructor(tbodyId, onVulnClick, getSeverityColor) {
    this.tbody = document.getElementById(tbodyId);
    this.onVulnClick = onVulnClick;
    this.getSeverityColor = getSeverityColor;
  }

  render(vulnerabilities, severityFilter = 'ALL', searchQuery = '') {
    if (!this.tbody) return;
    this.tbody.innerHTML = '';

    let list = vulnerabilities || [];

    // Filtrar por Severidad
    if (severityFilter !== 'ALL') {
      list = list.filter(v => v.severity === severityFilter);
    }

    // Filtrar por Buscador de Detalle
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      list = list.filter(v => 
        v.title.toLowerCase().includes(q) || 
        v.vulnerableUrl.toLowerCase().includes(q) || 
        v.source.toLowerCase().includes(q)
      );
    }

    if (list.length === 0) {
      this.tbody.innerHTML = `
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
      tr.onclick = () => this.onVulnClick(v.id);
      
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
      this.tbody.appendChild(tr);
    });
  }
}
