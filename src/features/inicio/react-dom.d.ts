// =============================================================================
// INICIO A TU GUSTO · TIPO DE «flushSync»
// -----------------------------------------------------------------------------
// react-dom no trae sus tipos y no se añaden dependencias: aquí se declara solo
// lo que usa el arrastre de la web (useArrastreFilas.web.ts).
// =============================================================================

// Módulo react-dom.
declare module 'react-dom' {
  // Obliga a React a dibujar ya los cambios que haga la función.
  export function flushSync(funcion: () => void): void;
}
