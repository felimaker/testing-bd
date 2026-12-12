import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const env = {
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
