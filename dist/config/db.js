"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.initDatabase = initDatabase;
const promise_1 = __importDefault(require("mysql2/promise"));
const env_js_1 = require("./env.js");
exports.pool = promise_1.default.createPool({
    host: env_js_1.env.db.host,
    port: env_js_1.env.db.port,
    database: env_js_1.env.db.database,
    user: env_js_1.env.db.user,
    password: env_js_1.env.db.password,
    charset: env_js_1.env.db.charset,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});
async function initDatabase() {
    const conn = await exports.pool.getConnection();
    try {
        await conn.query(`
      CREATE TABLE IF NOT EXISTS usuarios_test (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(120) NOT NULL,
        usuario VARCHAR(80) NOT NULL,
        telefono VARCHAR(40) NOT NULL,
        email VARCHAR(150) DEFAULT '',
        estado ENUM('activo', 'inactivo') DEFAULT 'activo',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    }
    finally {
        conn.release();
    }
}
