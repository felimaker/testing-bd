"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const node_path_1 = __importDefault(require("node:path"));
dotenv_1.default.config({ path: node_path_1.default.resolve(process.cwd(), '.env') });
exports.env = {
    port: Number(process.env.PORT || 3000),
    db: {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 3306),
        database: process.env.DB_NAME || 'dbmvl_claimerbox',
        user: process.env.DB_USER || 'dbmvl_claimer_user',
        password: process.env.DB_PASS || '',
        charset: process.env.DB_CHARSET || 'utf8mb4',
    },
};
