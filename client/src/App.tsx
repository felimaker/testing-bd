import React, { useEffect, useState } from 'react';

interface UserRecord {
  id: number;
  nombre: string;
  usuario: string;
  telefono: string;
  email: string;
  estado: 'activo' | 'inactivo';
}

interface TableInfo {
  name: string;
  approxRows: number;
}

export default function App() {
  const [tab, setTab] = useState<'crud' | 'explorer' | 'sql'>('crud');
  const [health, setHealth] = useState<{ status: 'loading' | 'ok' | 'err'; text: string }>({
    status: 'loading',
    text: 'Verificando conexión...',
  });

  // CRUD state
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    nombre: '',
    usuario: '',
    telefono: '',
    email: '',
    estado: 'activo' as 'activo' | 'inactivo',
  });
  const [alert, setAlert] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Explorer state
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [tableData, setTableData] = useState<{ columns: any[]; rows: any[] } | null>(null);

  // SQL Console state
  const [sql, setSql] = useState('SELECT * FROM usuarios_test ORDER BY id DESC LIMIT 20;');
  const [sqlMeta, setSqlMeta] = useState('');
  const [sqlResult, setSqlResult] = useState<any>(null);

  const checkHealth = async () => {
    setHealth({ status: 'loading', text: 'Conectando...' });
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      if (data.ok) {
        setHealth({ status: 'ok', text: `Conectado (${data.database} • ${data.latencyMs}ms)` });
      } else {
        setHealth({ status: 'err', text: `Error: ${data.error}` });
      }
    } catch {
      setHealth({ status: 'err', text: 'Sin respuesta del servidor' });
    }
  };

  const loadUsers = async (q = search) => {
    const res = await fetch(`/api/users?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    if (data.ok) setUsers(data.users);
  };

  useEffect(() => {
    checkHealth();
    loadUsers('');
  }, []);

  const showAlert = (text: string, type: 'ok' | 'err' = 'ok') => {
    setAlert({ type, text });
    setTimeout(() => setAlert(null), 4000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingId ? `/api/users/${editingId}` : '/api/users';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (data.ok) {
      showAlert(data.message, 'ok');
      setEditingId(null);
      setForm({ nombre: '', usuario: '', telefono: '', email: '', estado: 'activo' });
      loadUsers();
    } else {
      showAlert(data.error || 'Error al guardar', 'err');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm(`¿Eliminar el registro #${id}?`)) return;
    const res = await fetch(`/api/users/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.ok) {
      showAlert(data.message, 'ok');
      loadUsers();
    } else {
      showAlert(data.error, 'err');
    }
  };

  const loadTables = async () => {
    const res = await fetch('/api/db/tables');
    const data = await res.json();
    if (data.ok) setTables(data.tables);
  };

  const inspectTable = async (name: string) => {
    setSelectedTable(name);
    const res = await fetch(`/api/db/tables/${encodeURIComponent(name)}`);
    const data = await res.json();
    if (data.ok) setTableData({ columns: data.columns, rows: data.rows });
  };

  const runSql = async () => {
    setSqlMeta('Ejecutando...');
    const res = await fetch('/api/db/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql }),
    });
    const data = await res.json();
    if (!data.ok) {
      setSqlMeta(`Error (${data.elapsedMs ?? 0}ms)`);
      setSqlResult({ error: data.error });
    } else if (data.type === 'select') {
      setSqlMeta(`${data.rowCount} filas en ${data.elapsedMs}ms`);
      setSqlResult({ rows: data.rows });
    } else {
      setSqlMeta(`Completado en ${data.elapsedMs}ms`);
      setSqlResult({ mutation: `Filas afectadas: ${data.affectedRows} | Insert ID: ${data.insertId}` });
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>ClaimerBox DB Studio</h1>
          <p className="muted">React + Vite + Node.js + Express + MySQL2</p>
        </div>
        <div className="health-pill">
          <span className={`dot ${health.status === 'ok' ? 'ok' : health.status === 'err' ? 'err' : ''}`} />
          <span>{health.text}</span>
          <button className="btn btn-sm btn-secondary" onClick={checkHealth}>Reprobar</button>
        </div>
      </header>

      <nav className="tabs">
        <button className={`tab ${tab === 'crud' ? 'active' : ''}`} onClick={() => setTab('crud')}>CRUD Usuarios</button>
        <button className={`tab ${tab === 'explorer' ? 'active' : ''}`} onClick={() => { setTab('explorer'); loadTables(); }}>Explorador de BD</button>
        <button className={`tab ${tab === 'sql' ? 'active' : ''}`} onClick={() => setTab('sql')}>Consola SQL</button>
      </nav>

      {tab === 'crud' && (
        <>
          <div className="card">
            <h2>{editingId ? `Editando Usuario #${editingId}` : 'Agregar Usuario'}</h2>
            <form onSubmit={handleSubmit} className="form-grid">
              <div>
                <label>Nombre *</label>
                <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Juan Pérez" required />
              </div>
              <div>
                <label>Usuario *</label>
                <input value={form.usuario} onChange={(e) => setForm({ ...form, usuario: e.target.value })} placeholder="Ej. jperez" required />
              </div>
              <div>
                <label>Teléfono *</label>
                <input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="Ej. +1 555 123 4567" required />
              </div>
              <div>
                <label>Email</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@ejemplo.com" />
              </div>
              <div>
                <label>Estado</label>
                <select value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value as 'activo' | 'inactivo' })}>
                  <option value="activo">Activo</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">Guardar</button>
                {editingId && (
                  <button type="button" className="btn btn-secondary" onClick={() => { setEditingId(null); setForm({ nombre: '', usuario: '', telefono: '', email: '', estado: 'activo' }); }}>
                    Cancelar
                  </button>
                )}
              </div>
            </form>
            {alert && <div className={`alert ${alert.type}`}>{alert.text}</div>}
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Registros en <code>usuarios_test</code></h2>
              <div className="search-box">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar..." />
                <button className="btn btn-secondary" onClick={() => loadUsers(search)}>Buscar</button>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>ID</th><th>Nombre</th><th>Usuario</th><th>Teléfono</th><th>Email</th><th>Estado</th><th>Acciones</th></tr>
                </thead>
                <tbody>
                  {users.length === 0 ? (
                    <tr><td colSpan={7} className="muted" style={{ textAlign: 'center' }}>No hay registros.</td></tr>
                  ) : users.map((u) => (
                    <tr key={u.id}>
                      <td>#{u.id}</td>
                      <td>{u.nombre}</td>
                      <td><code>{u.usuario}</code></td>
                      <td>{u.telefono}</td>
                      <td>{u.email || '-'}</td>
                      <td><span className={`badge badge-${u.estado}`}>{u.estado}</span></td>
                      <td>
                        <button className="btn btn-sm btn-secondary" style={{ marginRight: 6 }} onClick={() => { setEditingId(u.id); setForm({ nombre: u.nombre, usuario: u.usuario, telefono: u.telefono, email: u.email || '', estado: u.estado }); }}>Editar</button>
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(u.id)}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'explorer' && (
        <div className="explorer-grid">
          <div className="card">
            <div className="card-header">
              <h2>Tablas en BD</h2>
              <button className="btn btn-sm btn-secondary" onClick={loadTables}>Actualizar</button>
            </div>
            <ul className="tables-list">
              {tables.map((t) => (
                <li key={t.name} onClick={() => inspectTable(t.name)}>
                  <strong>{t.name}</strong>
                  <span className="muted">{t.approxRows ?? 0} filas</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h2>{selectedTable ? `Tabla: ${selectedTable}` : 'Selecciona una tabla'}</h2>
            {!tableData ? (
              <p className="muted">Haz clic en cualquier tabla de la izquierda para ver su estructura y registros.</p>
            ) : (
              <DynamicTable rows={tableData.rows} />
            )}
          </div>
        </div>
      )}

      {tab === 'sql' && (
        <div className="card">
          <h2>Consola SQL Directa</h2>
          <textarea rows={5} value={sql} onChange={(e) => setSql(e.target.value)} />
          <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <button className="btn btn-primary" onClick={runSql}>Ejecutar Consulta</button>
            <span className="muted">{sqlMeta}</span>
          </div>
          <div className="table-wrap" style={{ marginTop: '1rem' }}>
            {sqlResult?.error && <div className="alert err">{sqlResult.error}</div>}
            {sqlResult?.mutation && <div className="alert ok">{sqlResult.mutation}</div>}
            {sqlResult?.rows && <DynamicTable rows={sqlResult.rows} />}
          </div>
        </div>
      )}
    </div>
  );
}

function DynamicTable({ rows }: { rows: any[] }) {
  if (!rows || rows.length === 0) return <p className="muted">0 resultados.</p>;
  const cols = Object.keys(rows[0]);
  return (
    <table>
      <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>{cols.map((c) => <td key={c}>{String(r[c] ?? 'NULL')}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}
