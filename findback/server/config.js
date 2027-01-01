const loopback = host => ['127.0.0.1', 'localhost', '::1'].includes(host);
function enabled(env, name) {
  const value = env[name] || 'false';
  if (!['true','false'].includes(value)) throw new Error(name+' must be true or false.');
  return value === 'true';
}
function port(value, fallback, name) {
  const n = Number(value || fallback);
  if (!Number.isInteger(n) || n < 1 || n > 65535) throw new Error(name+' must be a valid port.');
  return n;
}
export function readConfig(env = process.env) {
  const reviewMode = enabled(env, 'REVIEW_MODE');
  const host = env.APP_HOST || (reviewMode ? '0.0.0.0' : '127.0.0.1');
  const dbInit = enabled(env, 'DB_INIT');
  let review = null;
  if (!loopback(host) && !reviewMode) throw new Error('A network-facing server requires REVIEW_MODE=true.');
  if (reviewMode) {
    const username = env.REVIEW_USERNAME || '';
    const password = env.REVIEW_PASSWORD || '';
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(username) || password.length < 20 || password.length > 256 || password === 'replace-with-a-random-password') {
      throw new Error('Review mode requires a valid REVIEW_USERNAME and unique random REVIEW_PASSWORD (at least 20 characters).');
    }
    if (!env.DB_NAME || env.DB_NAME === 'findback') throw new Error('Review mode requires a separate demo database (DB_NAME, not findback).');
    if (!env.DB_USER || !env.DB_PASSWORD) throw new Error('Review mode requires explicit DB_USER and DB_PASSWORD.');
    review = {username,password};
  } else if (dbInit) throw new Error('DB_INIT is only available in review mode.');
  const dbHost = env.DB_HOST || '127.0.0.1';
  const tls = enabled(env, 'DB_TLS');
  if (reviewMode && !loopback(dbHost) && !tls) throw new Error('Remote review database requires DB_TLS=true and a trusted certificate.');
  const db = {
    host: dbHost,
    port: port(env.DB_PORT, 3306, 'DB_PORT'),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'findback',
    allowPublicKeyRetrieval: loopback(dbHost),
    dateStrings: true,
    ...(tls ? {ssl:{rejectUnauthorized:true, verifyIdentity:true, ...(env.DB_SSL_CA ? {ca:env.DB_SSL_CA.replace(/\\n/g,'\n')} : {})}} : {})
  };
  return {host, port:port(env.PORT, 5001, 'PORT'), db, dbInit, review};
}
