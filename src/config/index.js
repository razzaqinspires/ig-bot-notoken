import dotenv from 'dotenv';
dotenv.config();

export const CONFIG = {
  USERNAME: process.env.IG_USERNAME || '',
  PASSWORD: process.env.IG_PASSWORD || '',
  MAX_DM_PER_HOUR: parseInt(process.env.MAX_DM_PER_HOUR || '15', 10),
  MAX_DM_PER_DAY: parseInt(process.env.MAX_DM_PER_DAY || '80', 10),
  CHECK_INTERVAL: parseInt(process.env.CHECK_INTERVAL_SECONDS || '20', 10) * 1000,
  SESSION_PATH: './session.json',
  DB_PATH: './database.json',
};
