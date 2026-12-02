/** Genera un identificador único para gastos y categorías. */
export function generarId() {
  // randomUUID solo existe en páginas seguras (https o localhost).
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
