// Pruebas de accesibilidad que se pueden comprobar leyendo el código (1.7.5).
//
// React Native Web (la app publicada es una web) IGNORA «accessibilityState»: con él, los lectores de pantalla
// no sabían qué pestaña, opción o casilla estaba elegida ni si una tarjeta estaba abierta. Desde la 1.7.5 se usan
// las propiedades «aria-*» (aria-checked, aria-selected, aria-expanded, aria-disabled), que funcionan en la web y
// en el móvil. Esta prueba falla si alguien vuelve a usar accessibilityState.

// Funciones de Node para leer archivos y unir rutas (la app no incluye los tipos de Node, así que los describimos aquí).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Solo en esta prueba: lee el código con Node.
const { readdirSync, readFileSync, statSync } = require('fs') as {
  readdirSync: (carpeta: string) => string[]; // Nombres dentro de una carpeta.
  readFileSync: (archivo: string, codificacion: 'utf8') => string; // Contenido de un archivo.
  statSync: (ruta: string) => { isDirectory: () => boolean }; // ¿Es una carpeta?
};
// Unir trozos de ruta.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Solo en esta prueba.
const { join } = require('path') as { join: (...partes: string[]) => string };

// Carpeta src/ de la app (las pruebas se ejecutan desde la carpeta del proyecto).
const RAIZ = join(process.cwd(), 'src');

// Devuelve todos los archivos .tsx de una carpeta (las pantallas y componentes).
function componentesDe(carpeta: string): string[] {
  // Recorremos la carpeta.
  return readdirSync(carpeta).flatMap((nombre) => {
    // Ruta completa.
    const ruta = join(carpeta, nombre);
    // Si es una carpeta, entramos en ella.
    if (statSync(ruta).isDirectory()) return componentesDe(ruta);
    // Si es un componente, lo devolvemos.
    return /\.tsx$/.test(nombre) ? [ruta] : [];
  });
}

// Grupo de pruebas.
describe('accesibilidad en el código', () => {
  // Todos los componentes de la app con su contenido.
  const archivos = componentesDe(RAIZ).map((archivo) => ({ archivo: archivo.slice(RAIZ.length + 1), codigo: readFileSync(archivo, 'utf8') }));

  // Nadie usa accessibilityState (en la web se pierde).
  it('no usa accessibilityState (usa aria-checked, aria-selected, aria-expanded o aria-disabled)', () => {
    // Archivos que lo usan.
    const conEstado = archivos.filter(({ codigo }) => /accessibilityState=/.test(codigo)).map(({ archivo }) => archivo);
    // Debe estar vacío.
    expect(conEstado).toEqual([]);
  });

  // aria-checked solo tiene sentido en casillas, interruptores y opciones (no en botones normales).
  it('solo pone aria-checked en casillas, interruptores y opciones', () => {
    // Elementos con aria-checked cuyo rol (en las líneas de antes) es "button".
    const mal: string[] = [];
    // Recorremos cada archivo línea a línea.
    for (const { archivo, codigo } of archivos) {
      // Líneas del archivo.
      const lineas = codigo.split('\n');
      // Buscamos cada aria-checked.
      lineas.forEach((linea, i) => {
        // Si la línea no tiene aria-checked, seguimos.
        if (!linea.includes('aria-checked=')) return;
        // Rol más cercano hacia arriba (en las 6 líneas anteriores).
        const rol = lineas.slice(Math.max(0, i - 6), i + 1).reverse().map((l) => /accessibilityRole="(\w+)"/.exec(l)?.[1]).find(Boolean);
        // Debe ser casilla, interruptor u opción.
        if (!rol || !['checkbox', 'switch', 'radio'].includes(rol)) mal.push(`${archivo}:${i + 1} (${rol ?? 'sin rol'})`);
      });
    }
    // Ninguno mal.
    expect(mal).toEqual([]);
  });
});
