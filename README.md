# Souls Navigator

Soulslike 3D para navegador construido con **TypeScript**, **Babylon.js** y **Vite** (WebGL 2 base, WebGPU opcional en el futuro).

## Arranque rápido

```bash
npm install
npm run dev
```

## Orden de desarrollo (GDD v0.1)

1. **Preparación**: proyecto, repositorio y escena 3D básica.
2. **Movimiento y cámara**: control del personaje, cámara libre y fijación de objetivo (`camera/`, `input/`, `player/`).
3. **Combate**: ataques, stamina, daño y parry (`combat/`, `weapons/`).
4. **Enemigo de prueba**: patrones de ataque y ventanas de respuesta (`enemies/`).
5. **Sensación de impacto**: animaciones, VFX, audio y hitstop (`systems/`, `core/TimeController.ts`).
6. **Expansión**: progresión, tres armas completas, magia, isla y jefes (`progression/`, `magic/`, `world/`, `enemies/bosses/`).

## Guardado

El progreso se guardará de forma local mediante **IndexedDB** (`src/systems/SaveManager.ts`).
