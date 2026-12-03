import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
export function tokenService(config) {
  return {
    sign(user) {
      return jwt.sign({ role: user.role }, config.secret, {
        algorithm: "HS256",
        expiresIn: config.expiresIn,
        issuer: config.issuer,
        audience: config.audience,
        subject: String(user.id),
        jwtid: randomUUID(),
      });
    },
    verify(token) {
      const payload = jwt.verify(token, config.secret, {
        algorithms: ["HS256"],
        issuer: config.issuer,
        audience: config.audience,
        clockTolerance: 5,
      });
      if (
        typeof payload !== "object" ||
        !Number.isSafeInteger(Number(payload.sub)) ||
        Number(payload.sub) < 1 ||
        !["ADMIN", "TELLER", "CUSTOMER"].includes(payload.role) ||
        !Number.isInteger(payload.exp) ||
        !Number.isInteger(payload.iat) ||
        typeof payload.jti !== "string"
      )
        throw new Error("Claims tidak valid");
      return payload;
    },
  };
}
