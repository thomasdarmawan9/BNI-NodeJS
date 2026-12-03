import { hashPassword } from "./password.js";
// Kredensial publik ini hanya fixture demo lokal/CI, bukan akun produksi.
export const DEMO_PASSWORD = "Demo-BNI-NodeJS!2026";
export async function seedUsers(User, { password = DEMO_PASSWORD } = {}) {
  for (const [username, role, customerId] of [
    ["demo.admin", "ADMIN", null],
    ["demo.teller", "TELLER", null],
    ["demo.rina", "CUSTOMER", 1],
    ["demo.dewi", "CUSTOMER", 2],
  ]) {
    if (!(await User.count({ where: { username } })))
      await User.create({
        username,
        role,
        customerId,
        passwordHash: await hashPassword(password),
        isActive: 1,
      });
  }
}
