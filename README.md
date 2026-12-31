# Souls Navigator

Soulslike 3D para navegador construido con **TypeScript**, **Babylon.js** y **Vite** (WebGL 2 base, WebGPU opcional en el futuro).

## Arranque rápido

```bash
npm install
npm run dev
```

Si PowerShell responde que "la ejecución de scripts está deshabilitada", usa `npm.cmd run dev`.
El juego queda en http://localhost:5173 mientras esa terminal siga abierta. Se ve mejor a pantalla completa (F11).

## Controles

| Acción | Teclado y ratón | Mando (Xbox / PlayStation) |
| --- | --- | --- |
| Moverse / cámara | WASD / ratón | Sticks |
| Correr | Mantener Shift | Mantener B / círculo |
| Rodar | Espacio | Toque de B / círculo |
| Ataque normal / fuerte | Clic izquierdo / derecho | RB / RT · R1 / R2 |
| Parry | Q | LT / L2 |
| Fijar objetivo | Botón central | R3 |
| Espada, katana, bastón | 1, 2, 3 | Cruceta izquierda / derecha |
| Definitiva | R | Y / triángulo |
| Electricidad (bastón) | F | LB / L1 |
| Curación (bastón) | C | Cruceta arriba |
| Beber poción | E | X / cuadrado |
| Descansar | G junto a una hoguera | A / cruz |
| Personaje: estadísticas y mejoras | Tab | Vista / Create |
| Pausa | Esc o P | Menú / Options |
| Menús | Ratón, o flechas y Enter; Esc vuelve | Cruceta, A y B |

Con el bastón, el ataque normal lanza un proyectil y el fuerte, fuego. En las páginas de opciones se pasa de una a otra con Q y E (LB y RB en el mando).

**Opciones**, desde el menú principal o la pausa:

- **Gráficos**: calidad, resplandor, resolución automática y sacudida de cámara. Si el juego no va fluido, lo que más se nota es bajar la calidad y quitar el resplandor.
- **Sonido**: volumen general, música, efectos y sonidos del entorno, cada uno por su lado.
- **Controles**: sensibilidad del ratón y del mando, eje vertical y cambio de cualquier tecla.

## Combate

El color dice qué hacer, siempre igual en enemigos y jefes:

| Color | Dónde | Significado |
| --- | --- | --- |
| Dorado | Arma del enemigo | El golpe admite parry |
| Rojo | Arma y suelo | No admite parry: hay que apartarse |
| Azul | Cuerpo del enemigo | Vulnerable tras un parry: recibe el doble de daño |
| Violeta | Cuerpo del enemigo | Aturdido por la electricidad o la definitiva de la espada: no puede atacar |

- **Armas**: la espada pesada hace mucho daño, pero compromete: es lenta y gasta mucha stamina. La katana encadena golpes cortos. El bastón pelea a distancia, y su parry deja pasar parte del daño.
- **Definitivas**: cada arma guarda su propia carga, que sube con el daño, los parries y al encadenar acciones sin recibir golpes. La barra bajo el arma muestra la de la que se lleva en la mano, y solo se gasta si hay un enemigo cerca.
- **Curarse**: beber o curarse con el bastón es una apuesta, como atacar: mientras dura no se puede parar, golpear ni rodar, y no se puede empezar en mitad de un golpe.
- **Stamina**: atacar, parar, rodar y lanzar hechizos la gastan. Correr solo la gasta en combate. Si llega a cero hay que esperar a recuperar una parte.
- **Personaje**: la experiencia se reparte en vida, stamina, fuerza (espada pesada), destreza (katana), magia (bastón y curación) y defensa. Al morir se queda donde caíste, bajo una columna de luz verde: si llegas hasta allí, la recuperas.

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
| Claustro Quebrado | Ruinas con columnas al oeste, con un coloso y dos espectros |
| Isla Abandonada | Al suroeste, cruzando una pasarela de madera desde el Círculo de los Ecos: playas, acantilados y una mansión en ruinas. La explanada de delante es la arena del Caballero Veloz |
| Trono del Coloso | Explanada junto al mar, al este: arena del Caballero Colosal |

Enemigos: **Acechador** (ágil), **Guardián Antiguo** (humanoide), **Coloso Musgoso** (pesado) y **Espectro Lúcido** (a distancia; sus orbes se desvían con parry).

## Los dos jefes

El **Caballero Veloz** es un noble venido a menos dentro de una armadura rota: cuatro metros y medio, dos veces y media tu altura, con la cara al descubierto y la mirada siempre puesta en ti. El **Caballero Colosal**, una mole coronada de larga melena oscura y porte seguro, a la que ninguna armadura abarca del todo.

Se puede ir a por cualquiera desde el principio y en el orden que se quiera. Cada uno tiene una hoguera cerca de su arena.

| | Caballero Veloz | Caballero Colosal |
| --- | --- | --- |
| Pone a prueba | Reflejos y lectura de combinaciones | Paciencia, distancia y stamina |
| Vida | 1500 | 1650 |
| Experiencia | 1740 | 2175 |
| Ataque especial | Estocada larga: apártate de la línea roja. Barrido a ras de suelo: rueda o sal del círculo rojo | Cataclismo y pisotón sísmico: aléjate, o rueda hacia el jefe cuando llegue la onda. Tres golpes al suelo, cada uno más ancho y siempre al mismo ritmo |

- **Dos fases**: al llegar a la mitad de la vida se detienen, no se les puede herir y vuelven con ataques nuevos. Ocurre una sola vez por combate.
- **Parry**: todos los golpes con brillo dorado lo admiten. Un golpe suelto, o el último de una combinación, se corta con uno y deja al jefe vulnerable. A mitad de una combinación hacen falta dos: el primero solo desvía el golpe y el segundo la rompe entera. A los enemigos comunes les basta con uno.
- **Especiales**: brillo rojo, señal en el suelo y un sonido propio; la música baja para que se oiga. No admiten parry.
- **El Caballero Veloz** también patea: se enciende la pierna en vez de la espada, y admite parry igual. A veces aguanta el golpe unos instantes para que te precipites, y tras algunas caídas sigue atacando. En la segunda fase se hace sombra y te rodea: sigue la hoja magenta.
- **El Caballero Colosal** golpea a tres ritmos: rápido, con la espada baja al costado; normal; y retrasado, con la espada en alto y quieta. Si al acabar un golpe la mantiene levantada y encendida, la combinación sigue; si la clava, apaga el filo y jadea, es tu turno. Quedarse a su espalda no sirve: a los dos segundos y medio se gira barriendo.
- **Si mueres**, el jefe recupera toda la vida y vuelve a la primera fase.
- **Recompensa**: la primera victoria sobre cada jefe da su experiencia completa y una poción más para siempre. En su arena queda clavada su espada: con **G** (o **A**) se le vuelve a desafiar por una cuarta parte de la experiencia.

## Dónde tocar cada cosa

Modelos, texturas, música y sonidos se generan con código: no hay archivos de recursos.

| Qué | Dónde |
| --- | --- |
| Velocidades, stamina, parry, pociones, progresión, definitivas y cámara | `src/core/GameConfig.ts` |
| Daño, coste y tiempos de cada arma | `src/weapons/` |
| Hechizos | `src/magic/Spells.ts` |
| Vida, velocidad y ataques de los enemigos | `src/enemies/EnemyCatalog.ts` |
| Qué enemigo hay en cada sitio | `src/enemies/EnemySpawns.ts` |
| Jefes: vida, daño, tiempos, patrones y descansos | `src/enemies/bosses/SwiftKnight.ts` y `ColossalKnight.ts` |
| Animaciones de los golpes de cada jefe | `src/enemies/bosses/SwiftClips.ts` y `ColossalClips.ts` |
| Modelos de las armas, y sus auras y efectos | `src/player/WeaponModels.ts` y `PlayerEffects.ts` |
| Armadura y cuerpo de cada jefe | `src/enemies/bosses/SwiftKnightModel.ts` y `ColossalKnightModel.ts` |
| Cara y pelo de cada jefe | `src/enemies/bosses/SwiftKnightHead.ts` y `ColossalKnightHead.ts`, esculpidos con `src/characters/Sculptor.ts` |
| Zonas, caminos, montañas, río y hogueras (el terreno se adapta solo) | `src/world/island/IslandLayout.ts` |
| Mansión, explanada, muelles y casetas de la Isla Abandonada | `src/world/island/PrivateIsland.ts` |
| Luz, cielo y niebla de cada zona, del menú y de los jefes | `src/world/environment/Moods.ts` |
| Animaciones del personaje y de los enemigos | `src/player/PlayerClips.ts` y `src/enemies/EnemyClips.ts` |
| Música | `src/audio/tracks/` |
| Efectos de sonido | `src/audio/sounds/` |
| Sonido del entorno de cada zona | `src/audio/ambience/Soundscapes.ts` |
| Colores, tipografía e iconos de la interfaz | `src/ui/theme.ts` y `src/ui/icons.ts` |
| Teclas de serie y textos de los controles | `src/input/Bindings.ts` |

## Orden de desarrollo (GDD v0.1)

1. **Preparación**: proyecto, repositorio y escena 3D básica.
2. **Movimiento y cámara**: control del personaje, cámara libre y fijación de objetivo (`camera/`, `input/`, `player/`).
3. **Combate**: ataques, stamina, daño y parry (`combat/`, `weapons/`).
4. **Enemigos**: patrones de ataque y ventanas de respuesta (`enemies/`).
5. **Sensación de impacto**: animaciones, VFX, audio y hitstop (`systems/`, `core/TimeController.ts`).
6. **Expansión**: progresión, tres armas completas, magia, isla y jefes (`progression/`, `magic/`, `world/`, `enemies/bosses/`).
7. **Presentación**: menús y HUD, música y sonidos, iluminación, materiales y animaciones (`ui/`, `audio/`, `world/environment/`, `characters/`).

## Guardado

El progreso se guarda solo, al ganar o gastar experiencia, vencer a un jefe, morir o descansar, de forma local mediante **IndexedDB** (`src/systems/SaveManager.ts`). Hay una sola partida: «Nueva partida» pregunta antes de borrarla. Las opciones se guardan aparte (`src/systems/Settings.ts`) y no se pierden al empezar de cero.
