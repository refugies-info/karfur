import { redact } from "./redact";

describe("redact", () => {
  it("masks the sensitive keys at any depth and keeps the rest", () => {
    const result = redact({
      id: "1",
      user: { username: "a", password: { oldPassword: "x", newPassword: "y" }, mfaCode: "123" },
      list: [{ reset_password_token: "tok", name: "n" }],
    });
    expect(result).toEqual({
      id: "1",
      user: { username: "a", password: "[REDACTED]", mfaCode: "[REDACTED]" },
      list: [{ reset_password_token: "[REDACTED]", name: "n" }],
    });
  });
});
