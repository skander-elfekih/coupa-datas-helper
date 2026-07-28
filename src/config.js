function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Copy .env.example to .env and fill it in.`
    );
  }
  return value;
}

export function loadCoupaConfig() {
  return {
    instance: required('COUPA_INSTANCE'),
    clientId: required('COUPA_ADMIN_ID'),
    clientSecret: required('COUPA_ADMIN_PWD'),
    scopes: process.env.COUPA_SCOPES || 'core.supplier_information.read',
    apiKey: process.env.COUPA_API_KEY || null,
  };
}

// Credentials for the local web UI's login form. Deliberately separate from
// the Coupa OAuth2 client above: this is what a human types in the browser,
// the Coupa client secret never leaves the server.
export function loadWebConfig() {
  return {
    adminUser: required('WEBAPP_ADMIN_USER'),
    adminPassword: required('WEBAPP_ADMIN_PWD'),
    port: Number(process.env.PORT) || 3000,
  };
}
