import { describe, expect, it } from "vitest";
import { extractVerificationToken } from "./applications";

const token = "J07Cm9sNlVrm7eA0ps7jaZMLRcSCTc9L4P1py6PfjGc";

describe("extractVerificationToken", () => {
  it("accepts the application verification link from the email template", () => {
    expect(extractVerificationToken(`http://localhost:3001/apply#verify=${token}`)).toBe(token);
  });

  it.each([
    `https://vintern.test/verify?token=${token}`,
    `https://vintern.test/verify?code=${token}`,
    `https://vintern.test/verify/${token}`,
    ` ${token} `,
  ])("accepts the supported verification input %s", input => {
    expect(extractVerificationToken(input)).toBe(token);
  });
});
