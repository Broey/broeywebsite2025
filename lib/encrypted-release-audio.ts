import { createDecipheriv } from "node:crypto";

export function decryptReleaseAudio(encrypted: Buffer, key: string) {
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(key, "hex"), encrypted.subarray(0, 12));
  decipher.setAuthTag(encrypted.subarray(12, 28));
  const audio = decipher.update(encrypted.subarray(28));
  decipher.final();
  return audio;
}
