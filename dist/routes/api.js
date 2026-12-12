"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_js_1 = require("../config/db.js");
const env_js_1 = require("../config/env.js");
const router = (0, express_1.Router)();
// 1. Healthcheck & Prueba de Conexión
router.get('/health', async (_req, res) => {
    const start = Date.now();
    try {
        await (0, db_js_1.initDatabase)();
        const [rows] = await db_js_1.pool.query('SELECT VERSION() AS version, DATABASE() AS db, NOW() AS serverTime');
        const info = rows[0];
        res.json({
            ok: true,
            latencyMs: Date.now() - start,
            database: info.db,
            version: info.version,
            serverTime: info.serverTime,
            host: `${env_js_1.env.db.host}:${env_js_1.env.db.port}`,
        });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Error desconocido';
        res.status(500).json({
            ok: false,
            latencyMs: Date.now() - start,
            error: message,
            host: `${env_js_1.env.db.host}:${env_js_1.env.db.port}`,
            database: env_js_1.env.db.database,
        });
    }
});
// 2. Explorador de Base de Datos: Listar tablas
router.get('/db/tables', async (_req, res) => {
    try {
        const [tables] = await db_js_1.pool.query(`SELECT TABLE_NAME AS name, ENGINE AS engine, TABLE_ROWS AS approxRows,
              ROUND((DATA_LENGTH + INDEX_LENGTH) / 1024, 2) AS sizeKb, CREATE_TIME AS createdAt
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ?
       ORDER BY TABLE_NAME ASC`, [env_js_1.env.db.database]);
        res.json({ ok: true, tables });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Error al listar tablas';
        res.status(500).json({ ok: false, error: message });
    }
});
// 3. Estructura y muestra de una tabla
router.get('/db/tables/:table', async (req, res) => {
    const tableName = String(req.params.table).replace(/[^a-zA-Z0-9_]/g, '');
    if (!tableName) {
        res.status(400).json({ ok: false, error: 'Nombre de tabla inválido' });
        return;
    }
    try {
        const [columns] = await db_js_1.pool.query(`DESCRIBE \`${tableName}\``);
        const [rows] = await db_js_1.pool.query(`SELECT * FROM \`${tableName}\` LIMIT 50`);
        res.json({ ok: true, table: tableName, columns, rows });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Error al inspeccionar tabla';
        res.status(500).json({ ok: false, error: message });
    }
});
// 4. Consola SQL: Ejecutar consultas personalizadas
router.post('/db/query', async (req, res) => {
    const sql = String(req.body?.sql || '').trim();
    if (!sql) {
        res.status(400).json({ ok: false, error: 'La consulta SQL no puede estar vacía' });
        return;
    }
    const start = Date.now();
    try {
        const [result, fields] = await db_js_1.pool.query(sql);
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
        }
        else {
            const header = result;
            res.json({
                ok: true,
                type: 'mutation',
                elapsedMs,
                affectedRows: header.affectedRows,
                insertId: header.insertId,
                info: header.info,
            });
        }
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Error ejecutando SQL';
        res.status(400).json({ ok: false, error: message, elapsedMs: Date.now() - start });
    }
});
// 5. CRUD Completo: Listar usuarios
router.get('/users', async (req, res) => {
    const q = String(req.query.q || '').trim();
    try {
        let rows;
        if (q) {
            const like = `%${q}%`;
            const [result] = await db_js_1.pool.query(`SELECT * FROM usuarios_test
         WHERE nombre LIKE ? OR usuario LIKE ? OR telefono LIKE ? OR email LIKE ?
         ORDER BY id DESC LIMIT 100`, [like, like, like, like]);
            rows = result;
        }
        else {
            const [result] = await db_js_1.pool.query('SELECT * FROM usuarios_test ORDER BY id DESC LIMIT 100');
            rows = result;
        }
        res.json({ ok: true, users: rows });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Error al obtener usuarios';
        res.status(500).json({ ok: false, error: message });
    }
});
// 6. CRUD Completo: Crear usuario
router.post('/users', async (req, res) => {
    const { nombre, usuario, telefono, email = '', estado = 'activo' } = req.body || {};
    if (!nombre || !usuario || !telefono) {
        res.status(400).json({ ok: false, error: 'Nombre, usuario y teléfono son obligatorios' });
        return;
    }
    try {
        const [result] = await db_js_1.pool.query('INSERT INTO usuarios_test (nombre, usuario, telefono, email, estado) VALUES (?, ?, ?, ?, ?)', [String(nombre).trim(), String(usuario).trim(), String(telefono).trim(), String(email).trim(), estado === 'inactivo' ? 'inactivo' : 'activo']);
        res.status(201).json({ ok: true, id: result.insertId, message: 'Usuario creado correctamente' });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Error al crear usuario';
        res.status(500).json({ ok: false, error: message });
    }
});
// 7. CRUD Completo: Actualizar usuario
router.put('/users/:id', async (req, res) => {
    const id = Number(req.params.id);
    const { nombre, usuario, telefono, email = '', estado = 'activo' } = req.body || {};
    if (!id || !nombre || !usuario || !telefono) {
        res.status(400).json({ ok: false, error: 'Datos inválidos para actualizar' });
        return;
    }
    try {
        const [result] = await db_js_1.pool.query('UPDATE usuarios_test SET nombre = ?, usuario = ?, telefono = ?, email = ?, estado = ? WHERE id = ?', [String(nombre).trim(), String(usuario).trim(), String(telefono).trim(), String(email).trim(), estado === 'inactivo' ? 'inactivo' : 'activo', id]);
        if (result.affectedRows === 0) {
            res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
            return;
        }
        res.json({ ok: true, message: 'Usuario actualizado correctamente' });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Error al actualizar usuario';
        res.status(500).json({ ok: false, error: message });
    }
});
// 8. CRUD Completo: Eliminar usuario
router.delete('/users/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!id) {
        res.status(400).json({ ok: false, error: 'ID inválido' });
        return;
    }
    try {
        const [result] = await db_js_1.pool.query('DELETE FROM usuarios_test WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
            return;
        }
        res.json({ ok: true, message: 'Usuario eliminado correctamente' });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Error al eliminar usuario';
        res.status(500).json({ ok: false, error: message });
    }
});
exports.default = router;
