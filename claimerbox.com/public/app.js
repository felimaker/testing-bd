const $ = (id) => document.getElementById(id);

// Tabs
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    $(`tab-${btn.dataset.tab}`).classList.add('active');
    if (btn.dataset.tab === 'explorer') loadTables();
  });
});

// Healthcheck
async function checkHealth() {
  const dot = $('healthDot');
  const text = $('healthText');
  dot.className = 'dot';
  text.textContent = 'Conectando...';
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    if (data.ok) {
      dot.className = 'dot ok';
      text.textContent = `Conectado (${data.database} • ${data.latencyMs}ms)`;
    } else {
      dot.className = 'dot err';
      text.textContent = `Error: ${data.error}`;
    }
  } catch (err) {
    dot.className = 'dot err';
    text.textContent = 'Sin respuesta del servidor';
  }
}
$('btnRefreshHealth').addEventListener('click', checkHealth);

// CRUD Usuarios
function showAlert(msg, type = 'ok') {
  const el = $('crudAlert');
  el.textContent = msg;
  el.className = `alert ${type}`;
  setTimeout(() => el.classList.add('hidden'), 4000);
}

async function loadUsers(q = '') {
  const res = await fetch(`/api/users?q=${encodeURIComponent(q)}`);
  const data = await res.json();
  const tbody = $('usersTableBody');
  if (!data.ok || !data.users.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="muted" style="text-align:center;">No hay registros.</td></tr>';
    return;
  }
  tbody.innerHTML = data.users.map((u) => `
    <tr>
      <td>#${u.id}</td>
      <td>${escapeHtml(u.nombre)}</td>
      <td><code>${escapeHtml(u.usuario)}</code></td>
      <td>${escapeHtml(u.telefono)}</td>
      <td>${escapeHtml(u.email || '-')}</td>
      <td><span class="badge badge-${u.estado}">${u.estado}</span></td>
      <td>
        <button class="btn btn-sm btn-secondary" onclick='editUser(${JSON.stringify(u)})'>Editar</button>
        <button class="btn btn-sm btn-danger" onclick="deleteUser(${u.id})">Eliminar</button>
      </td>
    </tr>
  `).join('');
}

$('userForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('userId').value;
  const payload = {
    nombre: $('nombre').value,
    usuario: $('usuario').value,
    telefono: $('telefono').value,
    email: $('email').value,
    estado: $('estado').value,
  };
  const url = id ? `/api/users/${id}` : '/api/users';
  const method = id ? 'PUT' : 'POST';
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (data.ok) {
    showAlert(data.message, 'ok');
    resetForm();
    loadUsers($('searchInput').value);
  } else {
    showAlert(data.error || 'Error al guardar', 'err');
  }
});

window.editUser = (u) => {
  $('userId').value = u.id;
  $('nombre').value = u.nombre;
  $('usuario').value = u.usuario;
  $('telefono').value = u.telefono;
  $('email').value = u.email || '';
  $('estado').value = u.estado || 'activo';
  $('formTitle').textContent = `Editando Usuario #${u.id}`;
  $('btnCancelEdit').classList.remove('hidden');
};

function resetForm() {
  $('userForm').reset();
  $('userId').value = '';
  $('formTitle').textContent = 'Agregar Usuario';
  $('btnCancelEdit').classList.add('hidden');
}
$('btnCancelEdit').addEventListener('click', resetForm);

window.deleteUser = async (id) => {
  if (!confirm(`¿Eliminar el registro #${id}?`)) return;
  const res = await fetch(`/api/users/${id}`, { method: 'DELETE' });
  const data = await res.json();
  if (data.ok) {
    showAlert(data.message, 'ok');
    loadUsers($('searchInput').value);
  } else {
    showAlert(data.error, 'err');
  }
};

$('btnSearch').addEventListener('click', () => loadUsers($('searchInput').value));

// Explorador de BD
async function loadTables() {
  const list = $('tablesList');
  list.innerHTML = '<li class="muted">Cargando...</li>';
  const res = await fetch('/api/db/tables');
  const data = await res.json();
  if (!data.ok || !data.tables.length) {
    list.innerHTML = '<li class="muted">Sin tablas</li>';
    return;
  }
  list.innerHTML = data.tables.map((t) => `
    <li onclick="inspectTable('${t.name}')">
      <span><strong>${t.name}</strong></span>
      <span class="muted">${t.approxRows ?? 0} filas</span>
    </li>
  `).join('');
}
$('btnLoadTables').addEventListener('click', loadTables);

window.inspectTable = async (table) => {
  $('selectedTableTitle').textContent = `Tabla: ${table}`;
  const container = $('tableDetails');
  container.innerHTML = 'Cargando estructura...';
  const res = await fetch(`/api/db/tables/${encodeURIComponent(table)}`);
  const data = await res.json();
  if (!data.ok) {
    container.innerHTML = `<p class="alert err">${data.error}</p>`;
    return;
  }
  const colsHtml = `
    <h3>Columnas (${data.columns.length})</h3>
    <div class="table-wrap" style="margin-bottom:1rem;">
      <table>
        <thead><tr><th>Campo</th><th>Tipo</th><th>Nulo</th><th>Clave</th></tr></thead>
        <tbody>${data.columns.map((c) => `<tr><td><code>${c.Field}</code></td><td>${c.Type}</td><td>${c.Null}</td><td>${c.Key}</td></tr>`).join('')}</tbody>
      </table>
    </div>
  `;
  container.innerHTML = colsHtml + renderDynamicTable(data.rows);
};

// Consola SQL
$('btnRunSql').addEventListener('click', async () => {
  const sql = $('sqlInput').value;
  $('sqlMeta').textContent = 'Ejecutando...';
  const res = await fetch('/api/db/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql }),
  });
  const data = await res.json();
  if (!data.ok) {
    $('sqlMeta').textContent = `Error (${data.elapsedMs ?? 0}ms)`;
    $('sqlResult').innerHTML = `<div class="alert err">${escapeHtml(data.error)}</div>`;
    return;
  }
  if (data.type === 'select') {
    $('sqlMeta').textContent = `${data.rowCount} filas en ${data.elapsedMs}ms`;
    $('sqlResult').innerHTML = renderDynamicTable(data.rows);
  } else {
    $('sqlMeta').textContent = `Completado en ${data.elapsedMs}ms`;
    $('sqlResult').innerHTML = `<div class="alert ok">Filas afectadas: ${data.affectedRows} | Insert ID: ${data.insertId}</div>`;
  }
});

function renderDynamicTable(rows) {
  if (!rows || !rows.length) return '<p class="muted">0 resultados.</p>';
  const cols = Object.keys(rows[0]);
  return `
    <table>
      <thead><tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map((r) => `<tr>${cols.map((c) => `<td>${escapeHtml(String(r[c] ?? 'NULL'))}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  `;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

// Init
checkHealth();
loadUsers();
