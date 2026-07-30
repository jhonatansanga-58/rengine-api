// components/TargetsTable.js

export class TargetsTable {
  constructor(tbodyId, onTargetClick) {
    this.tbody = document.getElementById(tbodyId);
    this.onTargetClick = onTargetClick;
  }

  render(targets, searchQuery = '') {
    if (!this.tbody) return;
    this.tbody.innerHTML = '';

    // Filtrar targets por búsqueda
    const filtered = targets.filter(t => 
      t.target.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (filtered.length === 0) {
      this.tbody.innerHTML = `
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
      tr.onclick = () => this.onTargetClick(t.id);
      
      tr.innerHTML = `
        <td style="font-weight: 500; font-size: 15px;">${t.target}</td>
        <td class="text-right">
          <button class="vuln-count-badge">
            ${t.vulnerabilitiesCount} Vulnerabilities
          </button>
        </td>
      `;
      this.tbody.appendChild(tr);
    });
  }
}
