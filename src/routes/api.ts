import { Router, Request, Response } from 'express';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { pool, initDatabase } from '../config/db.js';
import { env } from '../config/env.js';

const router = Router();

// 1. Healthcheck & Prueba de Conexión
router.get('/health', async (_req: Request, res: Response) => {
  const start = Date.now();
  try {
    await initDatabase();
    const [rows] = await pool.query<RowDataPacket[]>('SELECT VERSION() AS version, DATABASE() AS db, NOW() AS serverTime');
    const info = rows[0];
    res.json({
      ok: true,
      latencyMs: Date.now() - start,
      database: info.db,
      version: info.version,
      serverTime: info.serverTime,
      host: `${env.db.host}:${env.db.port}`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error desconocido';
    res.status(500).json({
      ok: false,
      latencyMs: Date.now() - start,
      error: message,
      host: `${env.db.host}:${env.db.port}`,
      database: env.db.database,
    });
  }
});

// 2. Explorador de Base de Datos: Listar tablas
router.get('/db/tables', async (_req: Request, res: Response) => {
  try {
    const [tables] = await pool.query<RowDataPacket[]>(
      `SELECT TABLE_NAME AS name, ENGINE AS engine, TABLE_ROWS AS approxRows,
              ROUND((DATA_LENGTH + INDEX_LENGTH) / 1024, 2) AS sizeKb, CREATE_TIME AS createdAt
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ?
       ORDER BY TABLE_NAME ASC`,
      [env.db.database]
    );
    res.json({ ok: true, tables });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al listar tablas';
    res.status(500).json({ ok: false, error: message });
  }
});

// 3. Estructura y muestra de una tabla
router.get('/db/tables/:table', async (req: Request, res: Response) => {
  const tableName = String(req.params.table).replace(/[^a-zA-Z0-9_]/g, '');
  if (!tableName) {
    res.status(400).json({ ok: false, error: 'Nombre de tabla inválido' });
    return;
  }
  try {
    const [columns] = await pool.query<RowDataPacket[]>(`DESCRIBE \`${tableName}\``);
    const [rows] = await pool.query<RowDataPacket[]>(`SELECT * FROM \`${tableName}\` LIMIT 50`);
    res.json({ ok: true, table: tableName, columns, rows });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al inspeccionar tabla';
    res.status(500).json({ ok: false, error: message });
  }
});

// 4. Consola SQL: Ejecutar consultas personalizadas
router.post('/db/query', async (req: Request, res: Response) => {
  const sql = String(req.body?.sql || '').trim();
  if (!sql) {
    res.status(400).json({ ok: false, error: 'La consulta SQL no puede estar vacía' });
    return;
  }

  const start = Date.now();
  try {
    const [result, fields] = await pool.query(sql);
    const elapsedMs = Date.now() - start;

    if (Array.isArray(result)) {
      res.json({
        ok: true,
        type: 'select',
        elapsedMs,
        rowCount: result.length,
        columns: fields ? fields.map((f) => f.name) : [],
        rows: result,
      });
    } else {
      const header = result as ResultSetHeader;
      res.json({
        ok: true,
        type: 'mutation',
        elapsedMs,
        affectedRows: header.affectedRows,
        insertId: header.insertId,
        info: header.info,
      });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error ejecutando SQL';
    res.status(400).json({ ok: false, error: message, elapsedMs: Date.now() - start });
  }
});

// 5. CRUD Completo: Listar usuarios
router.get('/users', async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  try {
    let rows: RowDataPacket[];
    if (q) {
      const like = `%${q}%`;
      const [result] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM usuarios_test
         WHERE nombre LIKE ? OR usuario LIKE ? OR telefono LIKE ? OR email LIKE ?
         ORDER BY id DESC LIMIT 100`,
        [like, like, like, like]
      );
      rows = result;
    } else {
      const [result] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM usuarios_test ORDER BY id DESC LIMIT 100'
      );
      rows = result;
    }
    res.json({ ok: true, users: rows });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al obtener usuarios';
    res.status(500).json({ ok: false, error: message });
  }
});

// 6. CRUD Completo: Crear usuario
router.post('/users', async (req: Request, res: Response) => {
  const { nombre, usuario, telefono, email = '', estado = 'activo' } = req.body || {};
  if (!nombre || !usuario || !telefono) {
    res.status(400).json({ ok: false, error: 'Nombre, usuario y teléfono son obligatorios' });
    return;
  }
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO usuarios_test (nombre, usuario, telefono, email, estado) VALUES (?, ?, ?, ?, ?)',
      [String(nombre).trim(), String(usuario).trim(), String(telefono).trim(), String(email).trim(), estado === 'inactivo' ? 'inactivo' : 'activo']
    );
    res.status(201).json({ ok: true, id: result.insertId, message: 'Usuario creado correctamente' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al crear usuario';
    res.status(500).json({ ok: false, error: message });
  }
});

// 7. CRUD Completo: Actualizar usuario
router.put('/users/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { nombre, usuario, telefono, email = '', estado = 'activo' } = req.body || {};
  if (!id || !nombre || !usuario || !telefono) {
    res.status(400).json({ ok: false, error: 'Datos inválidos para actualizar' });
    return;
  }
  try {
    const [result] = await pool.query<ResultSetHeader>(
      'UPDATE usuarios_test SET nombre = ?, usuario = ?, telefono = ?, email = ?, estado = ? WHERE id = ?',
      [String(nombre).trim(), String(usuario).trim(), String(telefono).trim(), String(email).trim(), estado === 'inactivo' ? 'inactivo' : 'activo', id]
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
      return;
    }
    res.json({ ok: true, message: 'Usuario actualizado correctamente' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al actualizar usuario';
    res.status(500).json({ ok: false, error: message });
  }
});

// 8. CRUD Completo: Eliminar usuario
router.delete('/users/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id) {
    res.status(400).json({ ok: false, error: 'ID inválido' });
    return;
  }
  try {
    const [result] = await pool.query<ResultSetHeader>('DELETE FROM usuarios_test WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
      return;
    }
    res.json({ ok: true, message: 'Usuario eliminado correctamente' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al eliminar usuario';
    res.status(500).json({ ok: false, error: message });
  }
});

export default router;
