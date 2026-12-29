// =============================================================================
// CARTERA DE INVERSIÓN · CATÁLOGO DE FONDOS
// -----------------------------------------------------------------------------
// El PDF de Morningstar no trae el ISIN, solo un nombre corto. Esta tabla une
// los nombres cortos de fondos indexados habituales con su ISIN para poder
// buscar su precio. Solo se reconoce el nombre EXACTO (sin contar mayúsculas,
// acentos, signos ni espacios): nunca se adivina un fondo parecido, porque
// «P Acc» y «P Acc H» son fondos distintos.
// =============================================================================

// Fondos conocidos: ISIN y nombre corto de Morningstar.
export const CATALOGO_FONDOS: { isin: string; nombre: string }[] = [
  { isin: 'IE000N4ZYX28', nombre: 'iShares US Index (IE) S Acc EUR' }, // Fondo 1.
  { isin: 'IE00BDFVDR63', nombre: 'iShares US Index (IE) Instl Acc EUR' }, // Fondo 2.
  { isin: 'IE0007471471', nombre: 'Vanguard U.S. Govt Bd Idx € H Acc' }, // Fondo 3.
  { isin: 'IE00BF6T7R10', nombre: 'Vanguard U.S. Govt Bd Idx Ins Pl € H Acc' }, // Fondo 4.
  { isin: 'IE00BJN4RG66', nombre: 'iShares Scrn Gl Corp Bd Idx D EUR H A' }, // Fondo 5.
  { isin: 'LU1811365292', nombre: 'iShares Em Mkts Govt Bd Idx (LU) D2 EUR' }, // Fondo 6.
  { isin: 'IE00B246KL88', nombre: 'Vanguard 20+ Yr € Trs Idx € Acc' }, // Fondo 7.
  { isin: 'IE00BYX5N771', nombre: 'Fidelity MSCI Japan Index EUR P Acc' }, // Fondo 8.
  { isin: 'IE00BYX5NH74', nombre: 'Fidelity MSCI Japan Index EUR P Acc H' }, // Fondo 9.
  { isin: 'IE00BYX5MD61', nombre: 'Fidelity MSCI Europe Indx EUR P Acc' }, // Fondo 10.
  { isin: 'IE000QAZP7L2', nombre: 'iShares EmergMkts Idx (IE) S Acc EUR' }, // Fondo 11.
  { isin: 'IE00BDZVHT63', nombre: 'Fidelity MSCI Pac ex Jpn Idx USD P Acc' }, // Fondo 12.
  { isin: 'IE00BYX5NX33', nombre: 'Fidelity MSCI World Index EUR P Acc' }, // Fondo 13.
  { isin: 'IE00BYX5P602', nombre: 'Fidelity MSCI World Index EUR P Acc H' }, // Fondo 14.
  { isin: 'IE00BYX5M476', nombre: 'Fidelity MSCI Emerg Mkts Indx EUR P Acc' }, // Fondo 15.
  { isin: 'IE00BYX5N110', nombre: 'Fidelity S&P 500 Index EUR P Acc H' }, // Fondo 16.
  { isin: 'IE00B03HCZ61', nombre: 'Vanguard Global Stock Index Inv EUR Acc' }, // Fondo 17.
  { isin: 'IE00B03HD191', nombre: 'Vanguard Glb Stk Idx € Acc' }, // Fondo 18.
  { isin: 'IE00B03HD316', nombre: 'Vanguard Glb Stk Idx € H Acc' }, // Fondo 19.
  { isin: 'IE0031786696', nombre: 'Vanguard Em Mkts Stk Idx € Acc' }, // Fondo 20.
  { isin: 'IE00BFPM9J74', nombre: 'Vanguard Em Mkts Stk Idx Ins Pl € Acc' }, // Fondo 21.
  { isin: 'IE0032126645', nombre: 'Vanguard U.S. 500 Stk Idx € Acc' }, // Fondo 22.
  { isin: 'IE00BFPM9V94', nombre: 'Vanguard U.S. 500 Stk Idx Ins Pl € Acc' }, // Fondo 23.
  { isin: 'IE00B1G3DH73', nombre: 'Vanguard U.S. 500 Stk Idx € H Acc' }, // Fondo 24.
  { isin: 'IE00B18GC888', nombre: 'Vanguard Global Bd Idx EUR H Acc' }, // Fondo 25.
  { isin: 'IE00BGCZ0B53', nombre: 'Vanguard Glb Bd Idx Ins Pl € H Acc' }, // Fondo 26.
  { isin: 'IE00BN6QDH02', nombre: 'Vanguard Global Bond Index EUR H Dist' }, // Fondo 27.
  { isin: 'IE0007472990', nombre: 'Vanguard € Govt Bd Idx € Acc' }, // Fondo 28.
  { isin: 'IE0007472115', nombre: 'Vanguard Euro Govt Bd Idx Inv EUR Acc' }, // Fondo 29.
  { isin: 'IE00BFPM9W02', nombre: 'Vanguard € Govt Bd Idx Ins Pl € Acc' }, // Fondo 30.
  { isin: 'IE00BFRTD722', nombre: 'Vanguard € Govt Bd Idx € H Acc' }, // Fondo 31.
  { isin: 'IE00B42W3S00', nombre: 'Vanguard Glbl SmallCap Idx Inv EUR Acc' }, // Fondo 32.
  { isin: 'IE00B42W4L06', nombre: 'Vanguard Glb SmallCp Idx € Acc' }, // Fondo 33.
  { isin: 'IE000ZYRH0Q7', nombre: 'iShares Dev Wld Idx (IE) S Acc EUR' }, // Fondo 34.
  { isin: 'IE00BJ023R69', nombre: 'iShares Dev Wld Idx (IE) Instl Acc EUR H' }, // Fondo 35.
  { isin: 'IE00B62WCL09', nombre: 'iShares Dev Wld Idx (IE) Instl Acc EUR' }, // Fondo 36.
  { isin: 'IE00B62NV726', nombre: 'iShares Dev Wld Idx (IE) Instl Dis EUR' }, // Fondo 37.
];

// Nombre reducido a letras y números, en minúsculas y sin acentos (para comparar).
export function normalizarNombre(nombre: string): string {
  // Separamos los acentos, los quitamos y dejamos solo letras y cifras.
  return nombre.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Tabla de búsqueda: nombre reducido → ISIN.
const ISIN_POR_NOMBRE = new Map(CATALOGO_FONDOS.map((fondo) => [normalizarNombre(fondo.nombre), fondo.isin]));

// ISIN de un fondo por su nombre (undefined si no está en el catálogo).
export function isinPorNombre(nombre: string): string | undefined {
  // Solo coincidencias exactas del nombre reducido.
  return ISIN_POR_NOMBRE.get(normalizarNombre(nombre));
}
