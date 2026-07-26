export const logger = {
  info: (msg) => console.log(`[${new Date().toISOString()}] [INFO]  ${msg}`),
  success: (msg) => console.log(`[${new Date().toISOString()}] [SUCCESS] ✅ ${msg}`),
  warn: (msg) => console.warn(`[${new Date().toISOString()}] [WARN] ⚠️ ${msg}`),
  error: (msg, err = '') => console.error(`[${new Date().toISOString()}] [ERROR] ❌ ${msg}`, err),
};
