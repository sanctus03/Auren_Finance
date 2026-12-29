# Revisiones de arquitectura

En cada cambio de versión se revisa el código con la habilidad **`/improve-codebase-architecture`** (de las skills de Matt Pocock, ver [AGENTS.md](../../AGENTS.md)). Busca sitios donde la lógica está repartida o metida en una pantalla y propone **módulos más profundos**: una interfaz pequeña que esconde mucho trabajo, para que las reglas vivan en un solo sitio y se puedan probar con tests.

Aquí queda apuntado qué se revisó, qué se aplicó y qué se descartó (y por qué), para que la siguiente revisión no vuelva a proponer lo mismo sin un motivo nuevo.

## Palabras que se usan

| Palabra | Qué significa aquí |
| --- | --- |
| **Módulo** | Un archivo o grupo de funciones con una tarea (por ejemplo, `extractos/importacion.ts`). |
| **Interfaz** | Lo que hay que saber para usarlo: sus funciones exportadas, lo que reciben y lo que devuelven. |
| **Profundo** | Interfaz pequeña que esconde mucho trabajo. Lo contrario, **superficial**: casi tanto que saber como lo que hace. |
| **Costura** | El punto donde una pieza se une con otra y se podría cambiar una sin tocar la otra (por ejemplo, la pantalla y su cálculo). |
| **Localidad** | Que una regla esté en un solo sitio: un cambio o un error se arregla ahí y en ningún otro. |
| **Apalancamiento** | Cuántos sitios se benefician de un módulo (pantallas, asistente, tests). |

## 2.2 · 29 de diciembre de 2026

Revisión al cambiar de versión. La 2.2 trae las transferencias entre cuentas, así que se miró sobre todo **quién decide cuánto cambia un saldo**: al añadir las transferencias hubo que enseñárselo a cuatro sitios. No cambia nada de lo que se ve; en lo que se guarda, solo una cosa: un importe con más de dos decimales se redondea a céntimos antes de sumarlo al saldo (el almacén y la sincronización podían diferir en un céntimo).

### Aplicado

| Módulo | Antes | Ahora |
| --- | --- | --- |
| `cuentas/efectos.ts` | Cuánto suma o resta un movimiento en su cuenta estaba escrito en el almacén, en la sincronización, en los textos de los conflictos y en la importación de extractos. Si uno se separaba de los demás, dos dispositivos podían enseñar saldos distintos. | Un solo módulo, en céntimos enteros, del que salen los cuatro. Una prueba de tabla comprueba que apuntar uno a uno da lo mismo que recalcular desde el saldo inicial. |
| `transferencias/formulario.ts` → `previsualizarTransferencia` y `proponerCuentas` | El formulario calculaba dentro de la pantalla cómo quedarían los saldos, los avisos y qué cuentas proponer, sin pruebas. | Funciones puras con pruebas; la pantalla solo pinta. |
| `movimientos/calculos.ts` → `ordenarPorFecha` y `coincidenPalabras` | Las transferencias repetían el orden por fecha y la búsqueda por palabras de los movimientos. | Las dos listas usan las mismas funciones. |

### Descartado o pendiente

| Candidato | Por qué no |
| --- | --- |
| Que una transferencia sea un `Movimiento` con otro `tipo` | Muchos cálculos tratan todo lo que no es ingreso como gasto, y una versión anterior de la app la contaría como un gasto. Como lista aparte, ningún total tiene que saber que existe. |
| Un tipo común «apunte» (movimiento o transferencia) para todas las listas | Solo lo necesita la pantalla de una cuenta (`ultimosDeCuenta`). En Movimientos bastó con añadir las transferencias a cada día. |

## 2.1 · 28 de diciembre de 2026

Revisión al cambiar de versión. La 2.1 trae la cartera de inversión y los precios de mercado, así que se miró sobre todo lo nuevo: reglas escritas a la vez en la app y en la función del servidor, y cuentas y decisiones metidas en las pantallas. No cambia nada de lo que se ve (salvo que un símbolo con forma imposible ahora da error en el formulario).

### Aplicado

| Módulo | Antes | Ahora |
| --- | --- | --- |
| `supabase/functions/precios/contrato.ts` (y su puerta en la app, `cartera/precios/contrato.ts`) | Cómo es un ISIN o un símbolo, las monedas, los tipos y los 60 valores por petición estaban escritos en la función y otra vez en la app, con diferencias: la copia de seguridad admitía símbolos que el servidor rechaza, y esos se quedaban sin precio sin decir por qué. | Un solo archivo, sin nada de Deno ni de Expo, que usan los dos. Una prueba falla si las monedas o los tipos de la app dejan de coincidir. El formulario y las copias usan la misma regla de símbolo. |
| `cartera/calculos.ts` → `resumirCartera` y `cartera/useResumenCartera.ts` | La tarjeta de la cartera y la pantalla de Inversión filtraban, valoraban y sacaban fechas y cambios cada una por su cuenta, y el formulario repetía la regla de qué precio vale. | Una función da el valor, el último día, la ganancia, las fechas y una línea por inversión; el hook solo lee el almacén. El formulario usa `precioDe`. |
| `cartera/clasificarPdf.ts` | La pantalla de importar decidía qué era el PDF (informe, informe ilegible, extracto u otra cosa), sin pruebas. | Una función lo decide, con una prueba de tabla; la pantalla solo elige la frase. |

### Descartado o pendiente

| Candidato | Por qué no |
| --- | --- |
| Mensajes de error de PDF comunes entre extractos y cartera | Los textos son distintos a propósito (cada uno dice qué archivo descargar): hay poco que ganar. |
| Un único camino para pedir precios entre el formulario y el actualizador | Cambiaría las esperas y los avisos del formulario. |

## 2.0 · 23 de diciembre de 2026

Revisión al cambiar de versión. La 2.0 trae la cuenta y la sincronización cifrada, así que se miró sobre todo lo nuevo: listas y reglas que estaban escritas varias veces y que, al separarse, pierden datos sin avisar. No cambia nada de lo que se ve ni de lo que se guarda.

### Aplicado

| Módulo | Antes | Ahora |
| --- | --- | --- |
| `sincronizacion/campos.ts` | Los campos que se sincronizan estaban escritos a mano en varios sitios. Uno añadido al tipo pero no a la lista de cambios no se habría subido nunca. | Una tabla tipada sobre `DatosSincronizables` (si falta un campo, no compila) de la que salen la detección de cambios y la parte que viaja. `hayDatosLocales` vive aquí, fuera de `sesion.ts`. Una prueba recorre cada campo. |
| `copia-seguridad/copiaCompleta.ts` → `adjuntosDeCopia` | La copia de Ajustes, la de Dropbox y la previa a la primera sincronización elegían las fotos cada una por su cuenta. | Una función para las tres. Antes de unirlas se escribió una prueba que comprueba que dan las mismas fotos y el mismo contenido. |
| `sincronizacion/registros.ts` → `cambiosSinSubir` | El número de cambios pendientes se calculaba en varios sitios y con dos relojes. | La cabecera, las fotos y «Cerrar sesión» usan la misma cuenta. Prueba directa del guardián de «Cerrar sesión». |
| `sincronizacion/contextos.test.ts` | Nada vigilaba los textos a los que va atado cada bloque cifrado. | Una prueba los fija: cambiar un byte dejaría ilegibles los datos guardados. |

### Descartado o pendiente

| Candidato | Por qué no |
| --- | --- |
| Una sola definición de «fotos en uso» para `tickets/sincronizar.ts` y `sincronizacion/fotos.ts` | Decide qué archivos cifrados se borran, y los dos difieren a propósito en el filtro y en las retenidas. Queda para una ronda sin cambios de datos. |
| Las fases del arranque de `app/_layout.tsx` en una función pura | Merecerá la pena cuando se añada otra fase. |
| Pasar la insignia de sincronización a `Pantalla` como propiedad | Cada pestaña tendría que repetirlo. |
| Un adaptador de temporizador común para `planificador.ts` y `programador.ts` | Son unas 10 líneas: sería un módulo superficial. |

## 1.7.6 · 7 de diciembre de 2026

Revisión automática al cambiar de versión. La versión es de diseño (material, cristal solo donde flota, profundidad real), así que se miró sobre todo **lo que el rediseño repetía**: el efecto de pulsar, escrito a mano en unos 22 archivos, y la «tarjeta de pago» de color, dibujada dos veces. Salvo el efecto de pulsar (que ahora es igual en toda la app, como pedía la versión), lo que se ve es lo mismo: se compararon capturas de antes y después.

### Aplicado

| Módulo | Antes | Ahora |
| --- | --- | --- |
| Limpieza del rediseño: alias antiguos del tema, `efectos/gelatina.ts`, claves de paleta sin uso y `aspectoEstado().fondo` | El rediseño dejó nombres viejos (`hueco`, `tuboGel`, `superficieCristal`...), el rebote de gelatina, colores que ya nadie leía y un `fondo` del estado que ninguna pantalla usaba. Eran superficie sin apalancamiento: había que leerlos para saber que sobraban. | Borrados (ya estaba hecho en el árbol de trabajo al limpiar el rediseño). Quedó una sola forma de pedir cada cosa al tema. |
| `componentes/Pulsable.tsx` (**módulo profundo**) + `efectos/presion.ts` | El efecto de pulsar se montaba a mano en unos 22 archivos (`style={({ pressed }) => [..., transicionPresion(), presion(pressed)]`), nueve cosas tocables se inventaban su propio aspecto (opacidad 0,6 o 0,7, un fondo teñido, escala 0,94) y la inclinación repetía el 0,97 como constante propia. Cambiar la sensación al tocar obligaba a editar todo eso. | Interfaz pequeña: `onPress`, `variante` (`'boton'` se hunde, `'fila'` se resalta con `relleno` como una fila de iOS, `'tarjeta'` se hunde y se inclina), `style` (fijo o según esté pulsado), `children` y el resto de propiedades de `Pressable` (`accessibilityRole`, `aria-*`, `hitSlop`...). Esconde la escala (una sola constante, `ESCALA_PULSADA`), la transición CSS de la web (100 ms al apoyar, muelle de `curvas` al soltar), «Reducir movimiento» (solo se aclara), la sombra corta (`sombraPulsada`) y la inclinación 3D (`grados` y `escala` por si una tarjeta pide otra). El cálculo del estilo es una función pura (`estiloPulsado`) con sus pruebas. `usePresion` y `estiloPresion` ya no se usan fuera del módulo. Casi todo el trabajo recae en un sitio (localidad) y lo aprovechan unas 30 pantallas y componentes (apalancamiento). |
| `tema.ts` → `tarjetaDeColor`, `sombraTarjetaDeColor`, `circuloTranslucido`, `capsulaTranslucida`, `blancoTranslucido`, `alfa` | `TarjetaTotal` y `PantallaDetalleCuenta` construían cada una el mismo reflejo del 40 % de arriba, el filo de luz, `radio.xl`, el círculo translúcido de 32 px y la cápsula translúcida, con alfas algo distintos, y había un `'8C'` escrito a mano para la transparencia. | Una función pura da el estilo de la tarjeta de color (reflejo, filo, sombra con `sombraDeColor`) y las dos formas translúcidas; lo que difiere (alfas, degradado, sombra) son parámetros, y cada pantalla conserva sus valores de antes. `alfa(color, opacidad)` sustituye a las concatenaciones y a `conTransparencia` del calendario. Con pruebas (`tema.test.ts`). |

### Descartado o pendiente

| Candidato | Por qué no |
| --- | --- |
| Una `Capsula` compartida para las tres cápsulas de estado hechas a mano (`resumen/TarjetaCapacidad.tsx`, `inicio/TarjetaCapacidades.tsx` y la `Chapa` de `configuracion/TarjetaEstado.tsx`) | Hoy tienen tamaños distintos; unirlas cambiaría lo que se ve. Merece explorarse la próxima vez (quizá con un tamaño `s`/`m`). |
| Mover `sombrear` de `componentes/geometria3d.ts` a un módulo de color neutro | Especulativo: `tema.ts` depende de un módulo de componentes, pero sacarlo no arregla nada hoy. Se hará si aparece un segundo caso. |
| Pasar las pastillas de categoría de `FilaExtracto` a `SelectorOpciones` | Cambiaría su aspecto. |
| Un componente compartido para las «píldoras de opción» | Sigue descartado por el motivo de la 1.7.5: cada una dibuja algo distinto (miniaturas, porcentajes, días). |
| `rendimientoDeCuenta` y `resumenCuentas` (pendientes de la 1.6.8) | Siguen pendientes: cambian cifras visibles del asistente e Inversión. |

## 1.7.5 · 7 de diciembre de 2026

Revisión automática al cambiar de versión. Esta versión no trae funciones nuevas: se miró sobre todo **cómo se escriben las cifras**, porque la 1.7.5 cambia el formato (miles siempre separados, espacio fijo antes de «%» y «€») y las cifras salían de varios sitios a la vez.

### Aplicado (sin cambiar nada de lo que se ve, salvo lo que pedía la versión)

| Módulo | Antes | Ahora |
| --- | --- | --- |
| `compartido/formato.ts` → `porcentajeATexto(valor, decimales)` | Había cuatro formas de escribir un porcentaje: la de `formato.ts`, una propia en `asistente/calculadoras.ts` (`porcentaje`), otra en `asistente/respuestas.ts` (`pct`) y a mano en `impuestos/TarjetaImpuestos.tsx` y en tres respuestas del asistente. Cambiar el formato (el espacio fijo de la 1.7.5) obligaba a encontrarlas todas. | Un solo sitio escribe porcentajes, con los decimales que se pidan; el asistente y la tarjeta del IRPF lo usan. 1 test nuevo. |
| `compartido/formato.ts` → `abreviarImporte` | La cifra corta de las casillas del calendario («1,2k») se escribía dentro de la pantalla, sin pruebas. Era el pendiente de la 1.7: el único formato de cifras fuera del módulo de formato. | Vive junto a `formatearCompacto` y tiene sus pruebas (5 casos). |
| `compartido/formato.ts` → formateador guardado por moneda | `formatearMoneda` y `simboloMoneda` creaban un `Intl.NumberFormat` nuevo en cada cifra. | Uno por moneda, creado la primera vez (ver la medición en [`docs/revisiones/1.7.5.md`](../revisiones/1.7.5.md)). |
| `componentes/Listas.tsx` → `FilaLista` con `extra` | El extra (la casilla de «pagado») iba dentro del botón de la fila: dos controles uno dentro del otro. | La fila es una caja con el botón y el extra uno al lado del otro; misma forma de usarla (`extra`, `onPress`) y `lineasSubtitulo` opcional. |

### Descartado por ahora

| Candidato | Por qué no |
| --- | --- |
| Un componente compartido para todas las «píldoras de opción» (selector de opciones, apariencia, plantillas, periodo, calendario, categorías del extracto) | Ahora todas se anuncian igual (`radio` + `aria-checked`) y una prueba lo vigila, pero cada una dibuja algo distinto (miniaturas, porcentajes, días). Unirlas solo movería el dibujo; revisar si aparece una séptima. |
| Los pendientes de la 1.6.8 (`rendimientoDeCuenta`, `resumenCuentas`) | Siguen en pie: cambian cifras del asistente e Inversión, y esta versión es solo de diseño. |

## 1.7 · 3 de diciembre de 2026

Revisión automática al cambiar de versión. Se miró sobre todo lo nuevo, que es lo que más ha cambiado: objetivos, presupuestos, suscripciones detectadas, modo privado, Inicio a tu gusto, fotos de tickets y la copia en Dropbox. La mayoría ya nació con su módulo de cálculo profundo y probado (`objetivos/calculos.ts`, `presupuestos/calculos.ts`, `suscripciones/detectar.ts`, `inicio/diseno.ts`, `tickets/almacenTickets.ts`, `copia-nube/motor.ts`). Las fricciones estaban otra vez en **reglas metidas en pantallas**.

### Aplicado (sin cambiar nada de lo que se ve)

| Módulo nuevo | Antes | Ahora |
| --- | --- | --- |
| `objetivos/formulario.ts` → `prepararObjetivo` | La pantalla del formulario de objetivos limpiaba el nombre, validaba la meta, la fecha y lo apartado, y decidía qué se conserva al editar (id, hitos celebrados, día de creación y lo apartado a mano cuando el dinero pasa a una cuenta). Nada de eso tenía pruebas: un despiste volvía a celebrar un hito o perdía lo apartado. | Una función recibe lo escrito y devuelve el nombre limpio, los errores y el objetivo listo para guardar, igual que `prepararCuenta` en las cuentas. La pantalla solo guarda lo escrito y lo dibuja. 5 tests nuevos. |
| `suscripciones/detectar.ts` → `fijoDeSuscripcion` | La tarjeta de suscripciones montaba a mano el gasto fijo, incluida la **clave de comercio** que enlaza el fijo con sus cargos. Esa clave la leen `detectarSuscripciones` (para no volver a proponerla) y `subidasDeFijos` (para avisar si sube): la regla estaba a un lado de la costura y sus lectores al otro. | El gasto fijo se monta junto a quien lo lee. 1 test nuevo recorre el viaje completo: detectar → convertir → deja de proponerse → avisa de la subida. |
| `componentes/SelectorIcono.tsx` y `SelectorColor.tsx` | El formulario de categorías y el nuevo de objetivos dibujaban cada uno su galería de iconos y su fila de colores. | Dos componentes compartidos (`iconos`/`colores`, `valor`, `onCambiar`); los dos formularios los usan. |

### Descartado por ahora

| Candidato | Por qué no |
| --- | --- |
| Las reglas de `PantallaPresupuestos` (límite máximo y errores) en un `presupuestos/formulario.ts` | Es un solo campo con una comprobación; el cálculo que importa (`cambiarLimite`, `seguimientoPresupuestos`, avisos al 80 y al 100 %) ya está en `calculos.ts` con pruebas. Revisar si la hoja gana campos. |
| Llevar a `datos/useMoneda.ts` la cifra corta del calendario de Movimientos | Es el único sitio que oculta las cifras sin pasar por `useMoneda`. Hoy funciona (la prueba de intrusión lo comprobó), pero si aparece un segundo formato propio, conviene que todas las cifras pasen por un solo módulo para que el modo privado no se escape. |
| Llevar cada `limpiarObjetivo`, `limpiarPresupuesto`… de `copia-seguridad/copia.ts` a su función | `copia.ts` crece con cada función nueva, pero limpiar una copia es una tarea distinta a validar un formulario (allí se descarta en silencio, aquí se explica el error). Repartirlo solo movería código y rompería la lectura de la copia en un solo sitio, que es lo que la protege de copias trucadas. |
| Los pendientes de la 1.6.8 (`rendimientoDeCuenta`, `resumenCuentas`) | Siguen en pie: cambian cifras que se ven (asistente e Inversión). La 1.7 no toca las cuentas. |

## 1.6.8 · 3 de diciembre de 2026

Revisión automática al cambiar de versión. Se miró sobre todo lo que más ha cambiado últimamente: el aspecto (`tema.ts` y los componentes), las cuentas (pantalla, formulario y fichas de Inicio), el almacén y los formularios.

### Aplicado (sin cambiar nada de lo que se ve, salvo lo que pedía la versión)

| Módulo nuevo | Antes | Ahora |
| --- | --- | --- |
| `componentes/GemaIcono.tsx` | Unas 15 pantallas dibujaban a mano su círculo de color con un icono dentro, cada una con su tamaño, su sombra y su reflejo. Cambiar el aspecto de los iconos obligaba a tocarlas todas. | Un solo componente (`icono`, `color`, `tamano`) dibuja todas las gemas con `azulejo` de `tema.ts`. El aspecto de los iconos se cambia en un sitio. |
| `efectos/presion.ts` → `transicionPresion()` | Cada botón y pastilla declaraba su propia transición de la web (o ninguna). | Una función da el rebote al pulsar (y nada en el móvil nativo): botones, pestañas, pastillas, días del calendario y tarjetas pulsables la comparten. |
| `cuentas/formulario.ts` → `prepararCuenta` | La pantalla del formulario de cuenta validaba los campos, montaba la cuenta y decidía desde cuándo cuentan los intereses (al hacerla remunerada o al editarla). Era la otra mitad de `calcularIntereses` y no tenía pruebas: un despiste contaba los intereses dos veces o los perdía. `admiteTae`, una regla, vivía en un archivo de pantalla. | Una función recibe lo escrito y devuelve los errores y la cuenta lista para guardar. La pantalla solo guarda lo escrito y lo dibuja. 10 tests nuevos. Mismos datos guardados. |

### Pendiente (cambia cifras que se ven)

| Candidato | Por qué no ahora |
| --- | --- |
| `cuentas/rendimiento.ts` → `rendimientoDeCuenta`: la TAE o rentabilidad, los intereses del mes, el próximo abono y el IRPF de una cuenta, en un sitio | Cinco sitios (pantalla de la cuenta, fichas de Inicio, previsión, Inversión y asistente) combinan por su cuenta las mismas piezas. El asistente estima los intereses del mes con una fórmula simple y la pantalla de la cuenta con la compuesta (10.000 € al 2,27 %: 18,92 € frente a 18,72 €), e Inversión enseña el porcentaje sin formato. Unificarlo corrige esas diferencias, pero cambia lo que dicen el asistente e Inversión, así que va en una versión con cambios visibles. Es el primero de la lista. |
| `cuentas/calculos.ts` → `resumenCuentas`: total, positivo, negativo, por tipo y porcentaje de cada cuenta | Con una cuenta en negativo (una tarjeta de crédito), el asistente y la ficha de Inicio dan un «% de tu dinero» distinto. Igual que el anterior: cambia cifras del asistente. Hoy son funciones de dos líneas (poca profundidad que ganar). |

### Descartado por ahora

| Candidato | Por qué no |
| --- | --- |
| Una `FilaMovimiento` común (título, signo y color de un movimiento) | Se repite en cuatro pantallas, pero son unas ocho líneas en cada una: poco que concentrar. Revisar si cambia el diseño de la fila. |
| Partir `tema.ts` | Es un catálogo de colores y ayudas del cristal: partirlo solo movería código. Lo que sí se repetía (iconos y rebote) ya está en `GemaIcono` y `presion.ts`. |
| `SelectorFecha`, `PantallaConfiguracion`, `PantallaPlanMensual` y el almacén | Ya son profundos o solo dibujan (el Plan ya usa `planDelMes`; el almacén pasa el trabajo a cálculos con pruebas). El reparto de movimientos al importar está junto a la configuración del guardado, que no se toca. |
| Los descartes de la 1.6.7 (filtros de Movimientos, `useDatosResumen`, partir `seguridad.ts`) | Nada nuevo cambia aquellos motivos. La 1.6.8 sí añade algo a la bóveda (la contraseña recordada de la copia), pero es una función nueva con sus pruebas, no una reorganización. |

## 1.6.7 · 3 de diciembre de 2026

Primera revisión. El código ya estaba bien separado: los cálculos puros (`capacidad.ts`, `reparto/calculos.ts`, `cuentas/intereses.ts`, `prevision/calculos.ts`, `copia-seguridad/copia.ts`) son módulos profundos con sus tests. Los problemas estaban en **pantallas que decidían reglas** que no se podían probar.

### Aplicado (sin cambiar nada de lo que se ve)

| Módulo nuevo | Antes | Ahora |
| --- | --- | --- |
| `analisis/calculos.ts` → `calcularVistaPeriodo` | La pestaña Resumen manejaba dos resultados con nombres distintos (`ResumenMes` y `ResumenPeriodo`) y elegía cada cifra con seis «si es un mes… si no…». «¿Hay previstos?» se calculaba en la pantalla y otra vez en el análisis. | Una función decide qué enseña Resumen con un mes o con varios. La pantalla solo dibuja. 5 tests nuevos. |
| `plan-mensual/calculos.ts` → `planDelMes` | La pestaña Plan calculaba en la propia pantalla qué está cobrado o pagado, el importe real o previsto de cada fila y lo que falta por pagar; el asistente lo volvía a calcular a su manera en tres respuestas. | Una función da el Plan del mes completo; Plan y asistente la usan y dicen lo mismo. 3 tests nuevos. |
| `extractos/importacion.ts` → `prepararImportacion` | La pantalla de importar montaba la importación dos veces (vista previa del saldo y al guardar), cada una con sus propios pasos, y la regla de qué filas se añaden por defecto vivía en la pantalla. | Una función prepara la importación entera; la vista previa y el guardado la usan con los mismos datos, así lo que ves es lo que se guarda. 7 tests nuevos. |

### Descartado por ahora

| Candidato | Por qué no |
| --- | --- |
| Filtros de la lista de Movimientos (tipo, día, buscador) en una función | Solo lo usa una pantalla y son cuatro líneas: sacarlo no concentraría nada (módulo superficial). Revisar si otra pantalla necesita el mismo buscador. |
| Un `useDatosResumen()` para leer del almacén lo que necesitan los cálculos | Lo usan cuatro pantallas, pero cada una con un matiz (el reparto lee un borrador sin guardar). Poco apalancamiento. |
| Partir `seguridad/seguridad.ts` (cifrado, bloqueo y llaves) | Ya es un módulo profundo con sus tests y su auditoría (`docs/seguridad`). Tocarlo solo por orden arriesga el cifrado sin ganar nada. No se toca sin un motivo de seguridad. |
