const CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Strip dashes/spaces and uppercase for lookup and storage. */
export function normalizeSignupCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Display format: XXXX-XXXX for 8-character codes. */
export function formatSignupCode(code: string): string {
  const normalized = normalizeSignupCode(code);
  if (normalized.length <= 4) return normalized;
  return `${normalized.slice(0, 4)}-${normalized.slice(4)}`;
}

export function generateSignupCode(length = 8): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CHARSET[Math.floor(Math.random() * CHARSET.length)]!;
  }
  return code;
}
