export function resultadoMeta(meta, real, polaridade, tolerancia) {
  if (meta === '' || meta == null || real === '' || real == null) return null;
  if ((polaridade === 'maior' && real >= meta) ||
      (polaridade === 'menor' && real <= meta) || real === meta) return 'ok';
  const margem = Math.abs(meta) * tolerancia / 100;
  return Math.abs(real - meta) <= margem + Number.EPSILON * Math.max(Math.abs(meta), Math.abs(real), 1)
    ? 'alerta' : 'fora';
}
