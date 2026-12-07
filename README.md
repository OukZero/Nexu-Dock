# Nexu Dock

Barra de aplicaciones flotante para Windows 11, hecha con Electron + React + TypeScript.

## Funciones

- **Barra flotante** con anclajes: agregar (🔍 → Anclar o «+ Anclar archivo»), quitar (clic derecho) y reordenar arrastrando.
- **Buscador** (Ctrl+Alt+Espacio): filtra anclados, ventanas abiertas y todas las apps del menú Inicio.
- **Efecto de crecer** al pasar el mouse (activable, con factor ajustable).
- **Estilos**: barra (pegada al borde), flotante y rueda.
- **Hora y fecha**.
- **Sonido**: volumen y silencio del dispositivo predeterminado.
- **Red**: estado y tipo de conexión (Wi-Fi/Ethernet).
- **Bluetooth**: dispositivos emparejados, conexión y batería cuando el dispositivo la reporta.
- **Bandeja oculta**: apps con icono en la bandeja de Windows.
- **Barra de Windows**: botón para ocultarla. Solo permanece oculta mientras Nexu Dock está abierto; al salir se vuelve a mostrar (también tras un cierre inesperado, al volver a abrir la app).

## Requisitos

- Windows 11, Node.js 20 o superior.

## Uso

```bash
npm install
npm run dev        # desarrollo (recarga en caliente)
npm run build      # compila a out/
npm run typecheck  # comprueba tipos
```

## Estructura

- `src/main/` — proceso principal: ventana, IPC, atajo global, barra de Windows (`taskbar.ts`, koffi + user32).
- `src/preload/` — expone `window.dock` al renderer.
- `src/renderer/src/` — interfaz React (barra, paneles, estilos).
- `resources/ps/` — scripts PowerShell de audio (Core Audio), Bluetooth, red, ventanas y bandeja.
- `src/shared/types.ts` — tipos compartidos.

## Limitaciones conocidas

- La batería Bluetooth solo aparece para dispositivos que la reportan a Windows (p. ej. BLE con servicio de batería). Muchos dispositivos clásicos no la exponen.
- Windows 11 no ofrece una API pública para reordenar o leer iconos de la bandeja; el panel muestra las apps con icono de bandeja, pero no sus iconos.
- El estilo «rueda» es una versión simplificada: iconos circulares en una barra redondeada, no una rueda en arco.
- Las consultas a Windows se hacen con PowerShell; cada una tarda algunas décimas de segundo.

## Modo edición

Ajustes → «Editar posición y tamaño». Aparece una barra de herramientas con el aviso «Modo edición»: arrastra la barra para moverla, ajusta tamaño de iconos y ancho, «Restablecer todo» o «Listo» (Esc también sale). La posición y el tamaño se guardan. El estilo «Barra» ocupa todo el ancho y no se mueve.
