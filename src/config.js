function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Copy .env.example to .env and fill it in.`
    );
  }
  return value;
}

export function loadConfig() {
  return {
    instance: required('COUPA_INSTANCE'),
    clientId: required('COUPA_ADMIN_ID'),
    clientSecret: required('COUPA_ADMIN_PWD'),
    scopes: process.env.COUPA_SCOPES || 'core.supplier_information.read',
    apiKey: process.env.COUPA_API_KEY || null,
  };
}
