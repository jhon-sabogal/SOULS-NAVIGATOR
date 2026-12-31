/** Agua estilizada: color por profundidad, reflejo del cielo, destellos del sol y espuma en la orilla. */
export const WATER_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 viewProjection;
uniform float time;
uniform float mapSize;
uniform sampler2D depthMap;
varying vec3 vPosition;
varying vec2 vFlow;
varying float vCrest;

void main(void) {
  vec3 point = (world * vec4(position, 1.0)).xyz;
  vCrest = 0.0;
#ifndef RIVER
  // El oleaje se calma al llegar a la orilla.
  float depth = texture2D(depthMap, point.xz / mapSize + 0.5).r;
  float swell = sin(point.x * 0.105 + time * 0.85) * 0.5 + sin(point.z * 0.085 - point.x * 0.04 - time * 0.68) * 0.5;
  vCrest = swell * smoothstep(0.05, 0.45, depth);
  point.y += vCrest * 0.24;
#endif
  vPosition = point;
  vFlow = uv;
  gl_Position = viewProjection * vec4(point, 1.0);
}`;

export const WATER_FRAGMENT = `
precision highp float;
varying vec3 vPosition;
varying vec2 vFlow;
varying float vCrest;
uniform vec3 cameraPosition;
uniform float time;
uniform float fogDensity;
uniform float mapSize;
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 sunColor;
uniform vec3 light;
uniform vec3 sunDirection;
uniform sampler2D ripples;
uniform sampler2D noise;
uniform sampler2D depthMap;

const vec3 SHORE = vec3(0.45, 0.95, 0.86);
const vec3 SHALLOW = vec3(0.08, 0.68, 0.76);
const vec3 DEEP = vec3(0.03, 0.25, 0.5);

void main(void) {
  vec3 view = cameraPosition - vPosition;
  float distanceToCamera = length(view);
  view /= distanceToCamera;
  float calm = 1.0 / (1.0 + distanceToCamera * 0.012);

#ifdef RIVER
  vec2 flow = vec2(vFlow.x * 0.7, vFlow.y);
  vec2 slope = texture2D(ripples, flow + vec2(0.0, -time * 0.2)).xy + texture2D(ripples, flow * 1.9 + vec2(0.3, -time * 0.31)).xy - 1.0;
  float bank = min(vFlow.x, 1.0 - vFlow.x);
  float depth = 0.25 + bank * 3.4;
  float streak = texture2D(noise, vec2(vFlow.x * 0.9, vFlow.y * 0.11 - time * 0.034)).g;
  float foam = smoothstep(0.17, 0.02, bank + (streak - 0.5) * 0.18) * 0.75 + smoothstep(0.66, 0.78, streak) * 0.4;
#else
  vec2 slope = texture2D(ripples, vPosition.xz * 0.052 + time * vec2(0.014, 0.019)).xy
    + texture2D(ripples, vPosition.zx * 0.117 - time * vec2(0.021, 0.009)).xy - 1.0;
  vec2 mapUv = vPosition.xz / mapSize + 0.5;
  // Fuera del mapa todo es mar abierto.
  float inside = step(abs(mapUv.x - 0.5), 0.499) * step(abs(mapUv.y - 0.5), 0.499);
  float depth = mix(16.0, texture2D(depthMap, mapUv).r * 16.0, inside);
  float grain = texture2D(noise, vPosition.xz * 0.06 + time * 0.006).g;
  // Líneas de espuma que avanzan hacia la orilla y rompen en ella.
  float surf = sin(depth * 3.6 + time * 0.95 + grain * 5.0);
  float foam = smoothstep(0.62, 0.96, surf) * smoothstep(3.0, 0.3, depth) * smoothstep(0.32, 0.54, grain) * 1.25;
  // La última ola lame la arena y se retira.
  float reach = 0.5 + 0.26 * sin(time * 0.95 + (vPosition.x + vPosition.z) * 0.02);
  foam += smoothstep(reach, reach * 0.35, depth + (grain - 0.5) * 0.55);
  // Borreguillos en las crestas del mar abierto.
  foam += smoothstep(0.62, 0.8, texture2D(noise, vPosition.xz * 0.017 + time * 0.0035).r) * smoothstep(0.35, 0.95, vCrest) * 0.5 * calm;
#endif

  vec3 normal = normalize(vec3(slope.x * 0.55 * calm, 1.0, slope.y * 0.55 * calm));
  // El cielo se refleja en una superficie más lisa que la de los destellos: si no, saldrían vetas.
  vec3 broad = normalize(vec3(slope.x * 0.16 * calm, 1.0, slope.y * 0.16 * calm));
  float fresnel = 0.04 + 0.5 * pow(1.0 - max(dot(broad, view), 0.0), 4.0);
  vec3 reflected = reflect(-view, normal);
  reflected.y = abs(reflected.y);
  vec3 sky = mix(horizon, zenith, smoothstep(0.0, 0.42, abs(reflect(-view, broad).y) + 0.12));

  vec3 body = mix(SHORE, SHALLOW, smoothstep(0.0, 3.2, depth));
  body = mix(body, DEEP, smoothstep(3.0, 14.0, depth)) * (1.0 + vCrest * 0.12 + (slope.x + slope.y) * 0.22 * calm);
  float glint = pow(max(dot(reflected, sunDirection), 0.0), 260.0) * 1.7 + pow(max(dot(reflected, sunDirection), 0.0), 24.0) * 0.12;
  foam = clamp(foam, 0.0, 1.0);

  vec3 color = mix(body * light, sky, fresnel) + sunColor * glint;
  color = mix(color, min(light * 1.12 + 0.06, vec3(1.0)), foam * 0.95);
  float alpha = max(mix(0.5, 1.0, smoothstep(0.0, 5.0, depth)), max(foam, fresnel));

  float haze = distanceToCamera * fogDensity;
  color = mix(horizon, color, exp(-haze * haze));
  gl_FragColor = vec4(color, alpha);
}`;
