import { AppError, missing } from "../errors.js";
import { hashPassword, verifyPassword } from "./password.js";
import { registerInput, loginInput, updateUser } from "./validation.js";
import { id } from "../validation.js";
import { tokenService } from "./token.js";
export const publicUser = (u) => ({
  id: u.id,
  username: u.username,
  role: u.role,
  customerId: u.customerId,
  isActive: u.isActive,
});
export async function authService(User, config, audit = () => {}) {
  const dummyHash = await hashPassword(
    "Dummy-Not-A-User!" + crypto.randomUUID(),
  );
  const tokens = tokenService(config);
  return {
    tokens,
    User,
    async register(body) {
      const input = registerInput.parse(body);
      const passwordHash = await hashPassword(input.password);
      const user = await User.create({
        username: input.username,
        passwordHash,
        role: "CUSTOMER",
        customerId: null,
        isActive: 1,
      });
      return { id: user.id, username: user.username };
    },
    async login(body, context = {}) {
      const input = loginInput.parse(body),
        user = await User.scope("credentials").findOne({
          where: { username: input.username },
        });
      const match = await verifyPassword(
        input.password,
        user?.passwordHash || dummyHash,
      );
      if (!user || !match || !user.isActive) {
        audit({
          event: "login_failed",
          username: input.username,
          ip: context.ip,
          requestId: context.requestId,
          reason: !user
            ? "unknown_user"
            : !user.isActive
              ? "inactive"
              : "password_mismatch",
        });
        throw new AppError(
          401,
          "INVALID_CREDENTIALS",
          "Username atau password salah",
        );
      }
      return { accessToken: tokens.sign(user), expiresIn: config.expiresIn };
    },
    async authenticated(token) {
      const payload = tokens.verify(token),
        user = await User.findByPk(Number(payload.sub));
      if (!user || !user.isActive) throw new Error("User tidak aktif");
      // Role/link dibaca ulang agar perubahan hak akses langsung berlaku pada token lama.
      return { ...publicUser(user), sub: payload.sub, jti: payload.jti };
    },
    list: async () =>
      (await User.findAll({ order: [["id", "ASC"]] })).map(publicUser),
    async update(userId, body) {
      const data = updateUser.parse(body),
        user = await User.findByPk(id.parse(userId));
      if (!user) throw missing();
      await user.update(data, { fields: ["role", "customerId", "isActive"] });
      return publicUser(user);
    },
  };
}
