/**
 * CNPJ — numérico (tradicional) e alfanumérico (Receita Federal, a partir de 07/2026).
 *
 * Formato: 12 caracteres de base (0-9 ou A-Z) + 2 dígitos verificadores numéricos.
 * Cálculo do DV: módulo 11, onde cada caractere vale (código ASCII − 48):
 * '0'–'9' → 0–9, 'A' → 17, 'B' → 18, … — para CNPJs só com números o resultado é
 * idêntico ao algoritmo tradicional.
 */

const PESOS_DV1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS_DV2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Remove máscara/espaços, passa para maiúsculas e limita a 14 caracteres. */
export function limparCnpj(valor: string): string {
  return valor.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 14);
}

/** Aplica a máscara 00.000.000/0000-00 progressivamente (para usar enquanto digita). */
export function formatarCnpj(valor: string): string {
  const c = limparCnpj(valor);
  let out = c.slice(0, 2);
  if (c.length > 2) out += "." + c.slice(2, 5);
  if (c.length > 5) out += "." + c.slice(5, 8);
  if (c.length > 8) out += "/" + c.slice(8, 12);
  if (c.length > 12) out += "-" + c.slice(12, 14);
  return out;
}

function digitoVerificador(base: string, pesos: number[]): number {
  const soma = pesos.reduce((acc, peso, i) => acc + (base.charCodeAt(i) - 48) * peso, 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function cnpjValido(valor: string): boolean {
  const c = limparCnpj(valor);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(c)) return false;
  if (/^(.)\1{13}$/.test(c)) return false; // 00000000000000, 11111111111111…

  const dv1 = digitoVerificador(c, PESOS_DV1);
  const dv2 = digitoVerificador(c, PESOS_DV2);
  return dv1 === Number(c[12]) && dv2 === Number(c[13]);
}
