export const GameConfig = {
  rendering: {
    preferWebGPU: false,
    antialias: true,
    stencil: true,
    adaptToDeviceRatio: true,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance" as const,
    maxDeltaSeconds: 0.1,
    /** Si va por debajo de estos FPS, baja la resolución poco a poco. */
    minFps: 42,
    qualityCheckSeconds: 2,
    scalingStep: 0.25,
    maxScaling: 2,
    maxLoadingMilliseconds: 15000,
  },
  scene: {
    // Día claro de fantasía: cielo intenso y bruma ligera que solo suaviza el horizonte.
    skyTopColor: { r: 0.16, g: 0.42, b: 0.86 },
    skyHorizonColor: { r: 0.72, g: 0.88, b: 0.95 },
    skyDiameter: 3400,
    /** Exponencial al cuadrado: a 200 m se conserva casi todo el color. */
    fogDensity: 0.0018,
  },
  lighting: {
    hemiDirection: { x: 0, y: 1, z: 0 },
    hemiIntensity: 0.78,
    hemiDiffuse: { r: 0.82, g: 0.9, b: 1 },
    hemiGround: { r: 0.5, g: 0.47, b: 0.52 },
    sunDirection: { x: 0.42, y: -0.72, z: 0.55 },
    // StandardMaterial satura la luz total en 1: si sol + ambiente lo superan de sobra, no se ven las sombras.
    sunIntensity: 0.66,
    sunDiffuse: { r: 1, g: 0.93, b: 0.78 },
    sunSpecular: { r: 1, g: 0.94, b: 0.82 },
    shadowMapSize: 2048,
    shadowDarkness: 0.15,
    shadowBias: 0.004,
    shadowNormalBias: 0.03,
    /** Lado del cuadrado con sombras alrededor del jugador. */
    shadowAreaSize: 90,
    /** Metros que avanza el jugador antes de recolocarlo. */
    shadowUpdateDistance: 6,
    sunDistance: 90,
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
    /** Bajada máxima que se hace pegado al suelo, además de lo que pida la cuesta. */
    snapDistance: 0.3,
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
    reach: 2.4,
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
  /** Comportamiento común; lo propio de cada arquetipo está en enemies/EnemyCatalog.ts. */
  enemy: {
    acceleration: 10,
    reengageRatio: 0.6,
    homeTolerance: 0.4,
    firstAttackDelaySeconds: 0.4,
    /** Factores sobre las distancias de detección, de abandono y de alejamiento. */
    behaviors: {
      hunt: { aggro: 1.35, lose: 1.3, leash: 1.4 },
      guard: { aggro: 1, lose: 1, leash: 0.8 },
      ambush: { aggro: 0.62, lose: 1.1, leash: 1.1 },
    },
    /** Cuántos pueden atacar a la vez; el resto espera su turno. */
    maxAttackers: 2,
    /** Más lejos que esto no se simulan ni se dibujan. */
    activeDistance: 85,
    retreatSpeedRatio: 0.75,
    /** Tiempo bloqueado por un obstáculo antes de rodearlo, y lo que dura el rodeo. */
    stuckSeconds: 0.25,
    sidestepSeconds: 0.7,
    deathFallSeconds: 0.5,
    corpseSeconds: 1.6,
  },
  /** Comportamiento común de los jefes; lo propio de cada uno está en enemies/bosses. */
  boss: {
    /** Distancia a la que se puede fijar a un jefe, y a la que se suelta. */
    lockOnRange: 45,
    lockOnBreakRange: 60,
    /** Encuadre: metros que se aleja la cámara e inclinación al fijarlo. */
    framing: {
      swiftKnight: { extraDistance: 0.6, lockOnBeta: 1.13 },
      colossalKnight: { extraDistance: 3.6, lockOnBeta: 1.38 },
    },
    /** Parte de la experiencia que da vencerlo de nuevo. */
    rematchExperienceRatio: 0.25,
    challengeReach: 3,
    /** Cuánto se oscurece el ambiente durante el combate, de 0 a 1. */
    gloom: 0.75,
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
    heavyParry: {
      time: { scale: 0.07, holdSeconds: 0.17, recoverySeconds: 0.38 },
      shake: { intensity: 0.2, seconds: 0.4 },
    },
    bossStep: { intensity: 0.035, seconds: 0.16 },
    bossSlam: { intensity: 0.17, seconds: 0.4 },
    bossBurst: {
      time: { scale: 0.2, holdSeconds: 0.1, recoverySeconds: 0.25 },
      shake: { intensity: 0.32, seconds: 0.8 },
    },
    bossDeath: {
      time: { scale: 0.18, holdSeconds: 0.45, recoverySeconds: 0.9 },
      shake: { intensity: 0.14, seconds: 0.6 },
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
    musicVolume: 0.5,
    /** Volumen de la música mientras un jefe avisa de su ataque especial. */
    duckRatio: 0.3,
  },
  camera: {
    alpha: -Math.PI / 2,
    beta: 1.36,
    distance: 7.5,
    viewDistance: 2200,
    minDistance: 3.2,
    maxDistance: 15,
    minBeta: 0.25,
    /** Pasa de la horizontal para poder mirar hacia las cumbres. */
    maxBeta: Math.PI / 2 + 0.42,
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
} as const;
