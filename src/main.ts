import { Game } from "@/core/Game";

const canvas = document.getElementById("gameCanvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("No se encontró el elemento <canvas id=\"gameCanvas\">.");
}

const game = new Game(canvas);
game.start().catch((error: unknown) => {
  console.error("No se pudo iniciar el juego:", error);
});
