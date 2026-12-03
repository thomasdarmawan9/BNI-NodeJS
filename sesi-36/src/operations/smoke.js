import assert from "node:assert/strict";
export async function smoke(
  base,
  {
    username,
    password,
    accountId,
    allowDemo = false,
    fetchImpl = fetch,
    log = console.log,
  } = {},
) {
  const url = new URL(base);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new Error("Base URL harus HTTP/HTTPS tanpa credential");
  if (
    !username ||
    !password ||
    !Number.isSafeInteger(Number(accountId)) ||
    Number(accountId) < 1
  )
    throw new Error(
      "Isi SMOKE_USERNAME, SMOKE_PASSWORD, SMOKE_ACCOUNT_ID untuk akun CUSTOMER uji",
    );
  // URL menjadi origin agar tidak menyisipkan request ke path asing atau membawa query credential.
  async function check(path, status, options = {}) {
    const response = await fetchImpl(new URL(path, url.origin), {
      ...options,
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(
      response.status,
      status,
      "Status smoke tidak sesuai pada " + path,
    );
    log("PASS " + path + " " + response.status);
    return response;
  }
  const health = await check("/health", 200),
    body = await health.json();
  assert.equal(body.status, "ok");
  assert.equal(body.db, "up");
  if (!allowDemo)
    assert.equal(
      body.mode,
      "orm-oracle",
      "Smoke produksi harus memakai database Oracle",
    );
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  assert.ok(!health.headers.has("x-powered-by"));
  assert.ok(health.headers.has("x-request-id"));
  await check("/live", 200);
  await check("/docs/", 200);
  await check("/api/accounts/" + accountId, 401);
  const login = await check("/auth/login", 200, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const { accessToken, expiresIn } = await login.json();
  assert.equal(typeof accessToken, "string");
  assert.equal(expiresIn, 900);
  const headers = { Authorization: "Bearer " + accessToken };
  const me = await check("/api/me", 200, { headers });
  assert.equal(
    (await me.json()).role,
    "CUSTOMER",
    "Akun smoke harus CUSTOMER dengan hak minimum",
  );
  await check("/api/accounts/" + accountId, 200, { headers });
  await check("/api/customers", 403, { headers });
  log(
    "Smoke selesai tanpa mengubah data bisnis; token/password tidak dicetak.",
  );
}
