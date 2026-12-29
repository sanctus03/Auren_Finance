# Seguridad de Auren Finance

Auren Finance (antes Cuentas Claras y Auric finance) maneja información delicada: saldos, IBAN, ahorro, inversiones y gastos. Por eso la seguridad es una prioridad del proyecto.

## Cómo avisar de un fallo de seguridad

**No abras una incidencia pública** (issue) si encuentras un fallo de seguridad: cualquiera podría leerla antes de que esté arreglado.

Usa el aviso privado de GitHub: pestaña **Security → Report a vulnerability** de este repositorio ([enlace directo](https://github.com/sanctus03/Auren_Finance/security/advisories/new)). Solo el dueño del repositorio puede leerlo.

Incluye, si puedes:

- Qué parte de la app está afectada (pantalla, archivo o función).
- Los pasos para reproducirlo.
- Qué podría conseguir alguien que lo aprovechara.

## Qué versiones reciben arreglos

Solo la última versión publicada en <https://sanctus03.github.io/Auren_Finance/>. La web app se actualiza sola en el móvil al abrirla con conexión.

## Cómo se protegen tus datos (resumen)

- **Tus datos no salen de tu dispositivo sin cifrar.** Para sincronizar entre dispositivos (desde la 2.0, en la web) se suben a Supabase cifrados de extremo a extremo: el servidor solo ve bloques ilegibles y nunca recibe la contraseña. La copia automática en Dropbox, solo si tú la activas, también va cifrada antes de salir. La única excepción es la consulta de precios de las carteras (desde la 2.1): se envían a la función de Supabase los ISIN o símbolos y la moneda, sin importes ni participaciones. La política de seguridad de la web (CSP) solo deja que la página se conecte a esos dos servicios.
- **Cifrados en el dispositivo** con AES-256-GCM. Con código (PIN o contraseña), la llave de los datos solo se obtiene con tu código (PBKDF2-SHA256, 600 000 iteraciones) o con Face ID (llave de acceso con la extensión PRF).
- **Cuentas solo con invitación**, y cada persona solo puede leer lo suyo (seguridad por filas en la base de datos). Sin la contraseña y sin el código de recuperación nadie, tampoco el dueño del proyecto, puede leer los datos.
- **Copias de seguridad cifradas** con una contraseña que eliges tú, también las automáticas en Dropbox (inicio de sesión con PKCE, sin secretos en el código, y permiso solo sobre la carpeta de la app).
- **El repositorio no contiene datos de nadie**: solo el código de la app. Que el repositorio sea público no expone ningún dato de los usuarios.

Detalles técnicos, decisiones y resultados de las pruebas de intrusión en [`docs/seguridad/`](docs/seguridad/README.md).
