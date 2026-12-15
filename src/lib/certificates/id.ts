export const CERTIFICATE_ID_PATTERN = /^CERT-[A-Z0-9]{2,6}-\d{4}-\d{6,}$/;

export function formatCertificateId(code: string, year: number, sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1) throw new Error("Invalid certificate sequence");
  return `CERT-${code.toUpperCase()}-${year}-${String(sequence).padStart(6, "0")}`;
}

export function isCertificateIdFormat(value: string): boolean {
  return CERTIFICATE_ID_PATTERN.test(value);
}
