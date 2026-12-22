# Modo privado

Con el modo privado encendido, **todas las cifras de dinero se ven como «•••• €»**: el total, las cuentas, los movimientos, el plan, el resumen, las casillas del calendario, los ejes de los gráficos y las respuestas del asistente. Sirve para enseñar la app a alguien o usarla en público sin que se vean tus saldos. Llega en la **1.7**.

## Cómo se usa

- **El ojo de arriba a la derecha**, en todas las pantallas: un toque oculta las cifras; otro las vuelve a mostrar. La app **recuerda cómo lo dejas**, aunque salgas de ella o el móvil la cierre.
- **Ajustes → Seguridad y privacidad → Modo privado**:
  - «Ocultar las cifras»: lo mismo que el ojo.
  - «Ocultar las cifras al abrir la app» (apagado): cada vez que salgas de la app y vuelvas, o la desbloquees, las cifras empezarán ocultas.

## Cómo funciona

- Las cifras **no se borran ni se cambian**: solo se dejan de mostrar. El interruptor `modoPrivado` vive en el almacén (`src/datos/almacen.ts`) y se guarda en el dispositivo con el resto de los datos (cifrado en la web). Es un ajuste de ese dispositivo: **no va en la copia de seguridad** y tocarlo no provoca una subida a Dropbox. `privadoAlAbrir` es opcional y, si está activado, vuelve a encenderlo.
- Al actualizar (datos versión 5 → 6), quien tenía «Ocultar las cifras al abrir la app» empieza con las cifras ocultas y la opción apagada.
- Todas las pantallas muestran el dinero con `useMoneda()` (y los ejes con `useMonedaCompacta()`), en `src/datos/useMoneda.ts`. Con el modo privado, esas funciones devuelven `ocultarImporte(moneda)` en lugar de la cifra. Así no hace falta tocar cada pantalla.
- Los **campos de importe de los formularios** (`CampoImporte`, y la caja en euros del reparto) muestran «••••» salvo aquel en el que estás escribiendo.
- El **asistente** guarda cada mensaje con y sin cifras (`taparCifras`): el ojo cambia cuál se ve, sin borrar la conversación.
- Los porcentajes (por ejemplo, «el 30 % de tu sueldo») se siguen viendo: no dicen cuánto dinero tienes.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `privacidad.ts` | `CIFRA_OCULTA`, `ocultarImporte`, `taparCifras`, `usePrivado` y la vigilancia de «al salir de la app» (`iniciarModoPrivadoAlSalir`). |
| `BotonModoPrivado.tsx` | El ojo de las cabeceras. |
| `AccionesCabecera.tsx` | La derecha de la cabecera de las pantallas de la pila: sus acciones y el ojo. |
| `CampoImporte.tsx` | El campo para escribir dinero, tapado en modo privado mientras no se escribe. |
| `TarjetaPrivacidad.tsx` | La tarjeta de Ajustes con los dos interruptores. |
| `privacidad.test.ts` | Pruebas: cifra oculta, «al abrir», al salir y al bloquearse, que el ojo se recuerda y las cifras que tapa el asistente. |
