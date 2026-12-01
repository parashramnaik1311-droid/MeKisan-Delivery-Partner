import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const ENC_PREFIX = "enc:v1:";

function getAesKey(): Buffer {
  const secret =
    process.env.BANK_ENCRYPTION_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "mekisan-delivery-bank-aes-256-key";
  return createHash("sha256").update(secret).digest();
}

export function encryptBankValue(value: string | null | undefined): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) return null;
  if (trimmed.startsWith(ENC_PREFIX)) return trimmed;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptBankValue(value: string | null | undefined): string {
  if (!value || typeof value !== "string") return "";
  if (!value.startsWith(ENC_PREFIX)) return value.trim();

  try {
    const payload = value.slice(ENC_PREFIX.length);
    const [ivHex, tagHex, dataHex] = payload.split(":");
    if (!ivHex || !tagHex || !dataHex) return "";
    const iv = Buffer.from(ivHex, "hex");
    const tag = Buffer.from(tagHex, "hex");
    const encrypted = Buffer.from(dataHex, "hex");
    const decipher = createDecipheriv("aes-256-gcm", getAesKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8").trim();
  } catch {
    return "";
  }
}

export function maskBankAccountNumber(value: string | null | undefined): string {
  const plain = decryptBankValue(value).replace(/\s+/g, "");
  if (!plain) return "";
  if (plain.length <= 4) return "••••";
  return `•••• ${plain.slice(-4)}`;
}

export function maskBankIfsc(value: string | null | undefined): string {
  const plain = decryptBankValue(value).trim().toUpperCase();
  if (!plain) return "";
  if (plain.length <= 4) return plain;
  return `${plain.slice(0, 4)}•••${plain.slice(-3)}`;
}

export function sanitizePartnerForClient<T extends object>(
  partner: T | null | undefined
): T | null {
  if (!partner) return null;
  const rec = partner as Record<string, unknown>;
  const holder = decryptBankValue(rec.bank_account_holder as string | null | undefined);
  const accMasked = maskBankAccountNumber(
    rec.bank_account_number as string | null | undefined
  );
  const ifscPlain = decryptBankValue(rec.bank_ifsc as string | null | undefined);
  const bankName = decryptBankValue(rec.bank_name as string | null | undefined);

  return {
    ...partner,
    bank_account_holder: holder || null,
    bank_account_number: accMasked || null,
    bank_ifsc: ifscPlain || null,
    bank_name: bankName || null,
    upi_id: null,
  } as T;
}
