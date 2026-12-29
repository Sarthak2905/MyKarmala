// Safe defaults so modules that read env do not need a real database or secrets in unit tests.
Object.assign(process.env, {
  AUTH_SECRET: process.env.AUTH_SECRET ?? "test-secret-test-secret-test-secret-123",
});
