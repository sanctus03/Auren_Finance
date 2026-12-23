# Aviso de novedades

Al abrir la app (desbloqueada y con la sesión iniciada) sale una hoja «Novedades de la 2.0» con lo que ha cambiado desde la última vez que se miró **en este dispositivo**. Desde **Ajustes → Ver novedades** se ven todas.

## Cada actualización publicada

1. Añade su entrada al final de `novedades.ts`: número siguiente, versión de `app.json`, fecha, título y de 3 a 6 cambios cortos en lenguaje llano.
2. Añade los textos en inglés a `src/compartido/idioma/en.ts`.
3. `npm test` comprueba que la versión de `app.json` tiene entrada.

Una actualización sin cambio de versión también lleva entrada (con la misma versión): lo que manda es el número.

## Reglas

- Instalación nueva sin datos: se da por vista.
- Quien actualiza desde la 1.7.6 (sin marca, pero con datos) la ve.
- La marca es del dispositivo (`auren-novedades`): no va en la copia de seguridad ni en la nube.
- Si llega una versión nueva con la app abierta, el aviso sale al volver a abrirla (la lista va dentro del código nuevo).

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `novedades.ts` | La lista y qué falta por ver. |
| `estado.ts` | La marca guardada en el dispositivo. |
| `useRevisarNovedades.ts` | Da por vista la instalación nueva. |
| `HojaNovedades.tsx` | La hoja. |
| `novedades.test.ts` | Pruebas. |
