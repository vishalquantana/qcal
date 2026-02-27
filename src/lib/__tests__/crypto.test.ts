import { encrypt, decrypt } from "../crypto";

describe("token encryption", () => {
  beforeAll(() => {
    // Set a test encryption key (32 bytes hex = 64 hex chars)
    process.env.TOKEN_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  });

  it("encrypts and decrypts a token", () => {
    const token = "ya29.test-access-token-12345";
    const encrypted = encrypt(token);
    expect(encrypted).not.toBe(token);
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(token);
  });

  it("produces different ciphertext each time (random IV)", () => {
    const token = "test-token";
    expect(encrypt(token)).not.toBe(encrypt(token));
  });

  it("handles empty strings", () => {
    const encrypted = encrypt("");
    expect(decrypt(encrypted)).toBe("");
  });

  it("handles long tokens", () => {
    const longToken = "a".repeat(2000);
    const encrypted = encrypt(longToken);
    expect(decrypt(encrypted)).toBe(longToken);
  });

  it("throws on tampered ciphertext", () => {
    const encrypted = encrypt("test");
    const tampered = encrypted.slice(0, -2) + "xx";
    expect(() => decrypt(tampered)).toThrow();
  });
});
