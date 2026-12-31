# Souls Navigator

Soulslike 3D para navegador construido con **TypeScript**, **Babylon.js** y **Vite** (WebGL 2 base, WebGPU opcional en el futuro).

## Arranque rápido

```bash
npm install
npm run dev
```

Si PowerShell responde que "la ejecución de scripts está deshabilitada", usa `npm.cmd run dev`.
El juego queda en http://localhost:5173 mientras esa terminal siga abierta.

## Controles

| Acción | Teclado y ratón | Mando (Xbox / PlayStation) |
| --- | --- | --- |
| Moverse / cámara | WASD / ratón | Sticks |
| Correr | Mantener Shift | Mantener B / círculo |
| Rodar | Espacio | Toque de B / círculo |
| Ataque normal / fuerte | Clic izquierdo / derecho | RB / RT · R1 / R2 |
| Parry | Q | LT / L2 |
| Fijar objetivo | Botón central | R3 |
| Espada, florete, varita | 1, 2, 3 | Cruceta izquierda / derecha |
| Definitiva | R | Y / triángulo |
| Electricidad (varita) | F | LB / L1 |
| Curación (varita) | C | Cruceta arriba |
| Beber poción | E | X / cuadrado |
| Descansar y subir de nivel | G junto a una hoguera | A / cruz |

Con la varita, el ataque normal lanza un proyectil y el fuerte, fuego.

## La isla

Se empieza en la playa del sur y se puede ir a cualquier sitio desde el principio. El gran pico del norte se ve desde casi toda la isla y sirve para orientarse.

| Sector | Qué hay |
| --- | --- |
| Playa del Naufragio | Inicio y primer rival |
| Llanura de los Vientos | Cruce de caminos y primeros combates |
| Círculo de los Ecos | Zona de farmeo: los enemigos vuelven al descansar |
| Valle de las Raíces | Bosque denso con emboscadas |
| Templo Olvidado | Ruinas defendidas por guardianes |
| Santuario del Pico | Ruta vertical de montaña |
| Claro de la Garra y Trono del Coloso | Arenas de los dos jefes, todavía sin jefe |

Enemigos: **Acechador** (ágil), **Guardián Antiguo** (humanoide), **Coloso Musgoso** (pesado) y **Espectro Lúcido** (a distancia; sus orbes se desvían con parry). El brillo dorado avisa de un golpe que admite parry y el rojo, de uno que hay que esquivar.

Dónde tocar cada cosa:

- `src/world/island/IslandLayout.ts`: zonas, caminos, montañas, río y hogueras. El terreno se adapta solo.
- `src/enemies/EnemyCatalog.ts`: vida, velocidad y ataques de cada enemigo.
- `src/enemies/EnemySpawns.ts`: qué enemigo hay en cada sitio y cómo se comporta.

## Orden de desarrollo (GDD v0.1)

1. **Preparación**: proyecto, repositorio y escena 3D básica.
2. **Movimiento y cámara**: control del personaje, cámara libre y fijación de objetivo (`camera/`, `input/`, `player/`).
3. **Combate**: ataques, stamina, daño y parry (`combat/`, `weapons/`).
4. **Enemigos**: patrones de ataque y ventanas de respuesta (`enemies/`).
5. **Sensación de impacto**: animaciones, VFX, audio y hitstop (`systems/`, `core/TimeController.ts`).
6. **Expansión**: progresión, tres armas completas, magia, isla y jefes (`progression/`, `magic/`, `world/`, `enemies/bosses/`).

## Guardado

El progreso se guarda solo, al ganar o gastar experiencia, morir o descansar, de forma local mediante **IndexedDB** (`src/systems/SaveManager.ts`).
