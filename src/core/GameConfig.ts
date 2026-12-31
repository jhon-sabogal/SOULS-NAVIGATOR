export const GameConfig = {
  rendering: {
    preferWebGPU: false,
    antialias: true,
    stencil: true,
    adaptToDeviceRatio: true,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance" as const,
    maxDeltaSeconds: 0.1,
    targetFps: 60,
    maxLoadingMilliseconds: 10000,
  },
  scene: {
    // Atmósfera de fantasía estilizada al atardecer/crepúsculo brumoso
    clearColor: { r: 0.42, g: 0.5, b: 0.62, a: 1 },
    skyTopColor: "#2c3a52",
    skyHorizonColor: "#7e8fa3",
    skyBottomColor: "#353c47",
    fogColor: { r: 0.49, g: 0.56, b: 0.64 },
    fogDensity: 0.011,
    ambientColor: { r: 0.18, g: 0.2, b: 0.24 },
  },
  lighting: {
    hemiDirection: { x: 0, y: 1, z: 0 },
    hemiIntensity: 0.5,
    hemiDiffuse: { r: 0.78, g: 0.85, b: 0.96 },
    hemiGround: { r: 0.26, g: 0.24, b: 0.22 },
    sunDirection: { x: -0.55, y: -0.78, z: 0.32 },
    sunPosition: { x: 24, y: 34, z: -14 },
    // StandardMaterial satura la luz total en 1: si sol + ambiente lo superan de sobra, no se ven las sombras.
    sunIntensity: 0.95,
    sunDiffuse: { r: 1, g: 0.9, b: 0.74 },
    sunSpecular: { r: 1, g: 0.94, b: 0.82 },
    shadowMapSize: 2048,
    shadowDarkness: 0.1,
    shadowBias: 0.002,
    shadowNormalBias: 0.02,
  },
  player: {
    maxHealth: 100,
    maxStamina: 100,
    staminaRegenRate: 25,
    staminaRegenDelay: 0.7,
    /** Fracción de stamina que hay que recuperar para salir del agotamiento. */
    exhaustionRecoveryRatio: 0.3,
    walkSpeed: 5,
    runSpeed: 8.5,
    height: 1.8,
    radius: 0.4,
    acceleration: 14,
    turnRate: 14,
  },
  physics: {
    gravity: 25,
    maxFallSpeed: 30,
    /** Por debajo de esta altura se considera que un personaje se ha caído del escenario. */
    fallResetY: -10,
  },
  combat: {
    parryWindowSeconds: 0.25,
    parryRecoverySeconds: 0.35,
    parryStaminaCost: 12,
    vulnerableSeconds: 1.8,
    vulnerableDamageMultiplier: 2,
    playerStaggerSeconds: 0.4,
    hitFlashSeconds: 0.1,
    inputBufferSeconds: 0.25,
    parryMoveMultiplier: 0.3,
    maxHitHeightDifference: 1.5,
    playerRespawnSeconds: 2.5,
    /** Avance de la recuperación (0 a 1) a partir del cual se puede encadenar otra acción. */
    recoveryCancelRatio: 0.55,
    /** Tiempo tras un ataque normal en el que el siguiente continúa el combo. */
    comboResetSeconds: 0.5,
    impactHeight: 1.15,
    wandParryDamageLeakRatio: 0.25,
  },
  dodge: {
    staminaCost: 22,
    /** Avance de la esquiva (0 a 1) a partir del cual se puede encadenar otra acción. */
    cancelRatio: 0.8,
    /** Tiempos en segundos desde el inicio; entre ambos los golpes no alcanzan al jugador. */
    roll: { seconds: 0.55, distance: 4, invulnerableFrom: 0.03, invulnerableUntil: 0.4 },
    backstep: { seconds: 0.4, distance: 2.2, invulnerableFrom: 0.03, invulnerableUntil: 0.2 },
  },
  progression: {
    /** Coste del nivel 2 y cuánto se multiplica en cada nivel. */
    baseCost: 100,
    costGrowth: 1.15,
    maxPointsPerAttribute: 20,
    gainPerPoint: { health: 10, stamina: 6 },
    /** Distancia a la que se recoge la experiencia perdida. */
    recoverDistance: 1.6,
  },
  potions: {
    max: 3,
    healAmount: 45,
    /** Factor de velocidad mientras se bebe. */
    moveMultiplier: 0.35,
  },
  checkpoint: {
    reach: 2.2,
    position: { x: 2.8, y: 0, z: -6.4 },
  },
  ultimate: {
    maxCharge: 100,
    chargePerDamage: 0.2,
    chargePerParry: 15,
  },
  /** Los costes, daños y enfriamientos de cada hechizo están en magic/Spells.ts. */
  magic: {
    projectileRadius: 0.2,
    /** Velocidad en m/s y giro hacia el objetivo en radianes por segundo. */
    projectile: { speed: 20, turnRate: 4 },
    fire: { speed: 14, turnRate: 1.5 },
    explosionRadius: 2.2,
    burn: { pulses: 4, intervalSeconds: 0.75, damagePerPulse: 2 },
    healAmount: 35,
    /** Apertura de la ráfaga de la definitiva a cada lado. */
    ultimateFanRadians: 0.5,
  },
  enemy: {
    maxHealth: 260,
    /** Experiencia que da al derrotarlo. */
    experience: 60,
    height: 1.9,
    radius: 0.42,
    turnRate: 6,
    chaseSpeed: 3.8,
    returnSpeed: 3,
    acceleration: 10,
    /** Distancia a la que detecta al jugador y a la que deja de perseguirlo. */
    aggroDistance: 8,
    loseDistance: 15,
    /** Máximo que se aleja de su sitio antes de volver. */
    leashDistance: 18,
    reengageRatio: 0.6,
    homeTolerance: 0.3,
    /** Se detiene a esta distancia del jugador. */
    stopDistance: 1.8,
    /** Distancia mínima al jugador durante un salto. */
    lungeStopDistance: 1.2,
    meleeTriggerDistance: 2.4,
    comboMaxDistance: 4,
    gapCloserMinDistance: 3.4,
    gapCloserMaxDistance: 5.5,
    gapCloserCooldownSeconds: 6,
    firstAttackDelaySeconds: 0.4,
    attackCooldownSeconds: 0.8,
    /** Tiempo bloqueado por un obstáculo antes de rodearlo, y lo que dura el rodeo. */
    stuckSeconds: 0.25,
    sidestepSeconds: 0.7,
    deathFallSeconds: 0.5,
    corpseSeconds: 1.6,
    respawnSeconds: 4,
    /** No reaparece mientras el jugador esté más cerca que esto de su sitio. */
    respawnClearance: 2.5,
  },
  /** Efecto de cada impacto sobre el tiempo y la cámara (sacudida en metros). */
  feedback: {
    lightHit: {
      time: { scale: 0.05, holdSeconds: 0.04, recoverySeconds: 0 },
      shake: { intensity: 0.03, seconds: 0.12 },
    },
    heavyHit: {
      time: { scale: 0.05, holdSeconds: 0.075, recoverySeconds: 0 },
      shake: { intensity: 0.08, seconds: 0.2 },
    },
    criticalHit: {
      time: { scale: 0.05, holdSeconds: 0.09, recoverySeconds: 0.05 },
      shake: { intensity: 0.11, seconds: 0.25 },
    },
    ultimateHit: {
      time: { scale: 0.05, holdSeconds: 0.14, recoverySeconds: 0.15 },
      shake: { intensity: 0.22, seconds: 0.45 },
    },
    parry: {
      time: { scale: 0.1, holdSeconds: 0.12, recoverySeconds: 0.3 },
      shake: { intensity: 0.09, seconds: 0.22 },
    },
    lightHurt: {
      time: { scale: 0.05, holdSeconds: 0.05, recoverySeconds: 0 },
      shake: { intensity: 0.1, seconds: 0.25 },
    },
    heavyHurt: {
      time: { scale: 0.05, holdSeconds: 0.08, recoverySeconds: 0 },
      shake: { intensity: 0.17, seconds: 0.35 },
    },
  },
  gamepad: {
    stickDeadZone: 0.18,
    /** Muchos sticks no llegan a 1: se considera a fondo un poco antes. */
    stickOuterDeadZone: 0.05,
    triggerPressThreshold: 0.5,
    triggerReleaseThreshold: 0.3,
    /** Soltar B antes de este tiempo rueda; mantenerlo más, corre. */
    dodgeTapSeconds: 0.22,
    /** Giro de cámara con el stick a fondo, en radianes por segundo. */
    lookSpeedX: 3.2,
    lookSpeedY: 2.1,
  },
  audio: {
    masterVolume: 0.9,
  },
  camera: {
    alpha: -Math.PI / 2,
    beta: 1.12,
    distance: 7.5,
    minDistance: 3.2,
    maxDistance: 15,
    minBeta: 0.25,
    maxBeta: Math.PI / 2 - 0.08,
    height: 1.5,
    mouseSensitivity: 0.0025,
    wheelStep: 0.8,
    zoomRate: 8,
    followRate: 16,
    obstacleMargin: 0.3,
    obstructedMinDistance: 0.8,
    fov: 0.86,
    lockOnRange: 18,
    lockOnBreakRange: 24,
    lockOnTurnRate: 9,
    lockOnBeta: 1.2,
  },
  arena: {
    radius: 22,
    pillarCount: 8,
    pillarRingRadius: 20.4,
    pillarHeight: 6.2,
    pillarDiameter: 1.45,
    borderThickness: 0.9,
    borderHeight: 0.45,
    textureSize: 1024,
  },
} as const;
