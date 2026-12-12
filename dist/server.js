"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const env_js_1 = require("./config/env.js");
const db_js_1 = require("./config/db.js");
const api_js_1 = __importDefault(require("./routes/api.js"));
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// Servir archivos estáticos desde dist/public (producción) o public (desarrollo)
const distPublic = node_path_1.default.resolve(__dirname, 'public');
const devPublic = node_path_1.default.resolve(process.cwd(), 'public');
const staticDir = node_fs_1.default.existsSync(distPublic) ? distPublic : devPublic;
app.use(express_1.default.static(staticDir));
app.use('/api', api_js_1.default);
app.get('*', (_req, res) => {
    res.sendFile(node_path_1.default.join(staticDir, 'index.html'));
});
app.listen(env_js_1.env.port, async () => {
    console.log(`🚀 ClaimerBox DB Studio corriendo en http://localhost:${env_js_1.env.port}`);
    try {
        await (0, db_js_1.initDatabase)();
        console.log(`✅ Conectado a MySQL (${env_js_1.env.db.database})`);
    }
    catch (err) {
        console.warn('⚠️  Servidor iniciado, pero la conexión inicial a MySQL falló:', err.message);
    }
});
