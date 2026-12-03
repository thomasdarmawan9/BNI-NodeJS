import { runtime, listen } from "../src/runtime.js";
import { DEMO_PASSWORD } from "../src/auth/seed.js";
const r = await runtime({ logger: {} }),
  h = await listen(r.app);
try {
  const login = await fetch(h.url + "/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "demo.rina", password: DEMO_PASSWORD }),
  });
  const { accessToken, expiresIn } = await login.json();
  console.log(
    "Login",
    login.status,
    "masa berlaku",
    expiresIn,
    "detik (token tidak dicetak)",
  );
  for (const path of ["/api/accounts/1", "/api/accounts/3", "/api/customers"]) {
    const response = await fetch(h.url + path, {
      headers: { Authorization: "Bearer " + accessToken },
    });
    console.log(path, response.status, await response.json());
  }
} finally {
  await h.close();
  await r.close();
}
