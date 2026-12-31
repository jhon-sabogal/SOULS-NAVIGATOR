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
  /** Lo que cambia con la calidad elegida en Opciones. */
  quality: {
    low: {
      shadowMapSize: 1024,
      /** Lado del cuadrado con sombras alrededor del jugador, en metros. */
      shadowAreaSize: 60,
      /** Parte de la distancia normal a la que se ve la vegetación. */
      vegetationReach: 0.5,
      hasSurfaceDetail: false,
      hasMist: false,
      /** Si los fuegos iluminan lo que tienen alrededor. */
      hasFireLight: false,
      /** Cantidad de partículas del aire. */
      particles: 0.4,
      /** Píxeles dibujados por cada píxel de la interfaz, como mucho. */
      maxPixelRatio: 1,
    },
    medium: {
      shadowMapSize: 2048,
      shadowAreaSize: 80,
      vegetationReach: 0.8,
      hasSurfaceDetail: true,
      hasMist: true,
      hasFireLight: true,
      particles: 0.75,
      maxPixelRatio: 1.25,
    },
    high: {
      shadowMapSize: 2048,
      shadowAreaSize: 90,
      vegetationReach: 1,
      hasSurfaceDetail: true,
      hasMist: true,
      hasFireLight: true,
      particles: 1,
      maxPixelRatio: 2,
    },
  },
  scene: {
    skyDiameter: 3400,
  },
  /** Los colores y las intensidades de cada zona están en world/environment/Moods.ts. */
  lighting: {
    hemiDirection: { x: 0, y: 1, z: 0 },
    sunDirection: { x: 0.42, y: -0.72, z: 0.55 },
    shadowBias: 0.004,
    shadowNormalBias: 0.03,
    /** Metros que avanza el jugador antes de recolocar las sombras. */
    shadowUpdateDistance: 6,
    sunDistance: 90,
    /** Rapidez con que cambia la luz al pasar de zona y al empezar un combate contra un jefe. */
    zoneRate: 0.45,
    bossRate: 1.4,
  },
  player: {
    maxHealth: 100,
    maxStamina: 100,
    staminaRegenRate: 30,
    staminaRegenDelay: 0.6,
    /** Correr solo cansa en combate; por segundo, y lo que tarda en empezar a recuperarse al parar. */
    staminaRunCost: 10,
    staminaRunRegenDelay: 0.35,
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
    /** Parries que hacen falta para romper la combinación de un jefe a la que aún le quedan golpes. */
    bossComboParries: 2,
    vulnerableSeconds: 1.8,
    vulnerableDamageMultiplier: 2,
    playerStaggerSeconds: 0.36,
    hitFlashSeconds: 0.1,
    /** Lo pedido mientras se está ocupado se recuerda este tiempo y sale en cuanto se puede. */
    inputBufferSeconds: 0.55,
    parryMoveMultiplier: 0.45,
    maxHitHeightDifference: 1.5,
    /** Avance de la recuperación (0 a 1) a partir del cual se puede encadenar otro golpe. */
    recoveryCancelRatio: 0.5,
    /** Rodar y parar mandan: cortan la recuperación mucho antes, y también el principio de la preparación. */
    evadeCancelRatio: 0.12,
    feintRatio: 0.55,
    /** Parte del aturdimiento, y de la recuperación de un parry fallido, tras la que ya se puede rodar. */
    staggerEscapeRatio: 0.55,
    parryEscapeRatio: 0.35,
    /** Parte de la recuperación de una curación tras la que ya se puede rodar. */
    healEscapeRatio: 0.5,
    /** Tiempo tras un ataque normal en el que el siguiente continúa el combo. */
    comboResetSeconds: 0.7,
    /** Sin objetivo fijado, el golpe busca a quien esté a menos de estos metros y grados. */
    swingAssist: { distance: 4.2, angleDegrees: 70 },
    /** Metros por segundo con que un golpe empuja al jugador, y lo que lo hace retroceder desviar uno. */
    playerPush: { light: 5.5, heavy: 10, deflect: 2.6 },
    impactHeight: 1.15,
    wandParryDamageLeakRatio: 0.15,
  },
  dodge: {
    staminaCost: 20,
    /** Avance de la esquiva (0 a 1) a partir del cual se puede encadenar otra acción. */
    cancelRatio: 0.72,
    /** Tiempos en segundos desde el inicio; entre ambos los golpes no alcanzan al jugador. */
    roll: { seconds: 0.52, distance: 4.2, invulnerableFrom: 0.02, invulnerableUntil: 0.38 },
    backstep: { seconds: 0.38, distance: 2.4, invulnerableFrom: 0.02, invulnerableUntil: 0.22 },
  },
  progression: {
    /** Coste del nivel 2 y cuánto se multiplica en cada nivel. */
    baseCost: 100,
    costGrowth: 1.12,
    maxPointsPerAttribute: 20,
    /** `power` es el daño añadido del arma; `defense` divide el daño recibido entre 1 + puntos × valor. */
    gainPerPoint: { health: 10, stamina: 6, staminaRegen: 0.5, power: 0.03, defense: 0.025 },
    /** Distancia a la que se recoge la experiencia perdida. */
    recoverDistance: 1.6,
  },
  potions: {
    max: 3,
    healAmount: 45,
    /** Factor de velocidad mientras se bebe. */
    moveMultiplier: 0.45,
  },
  checkpoint: {
    reach: 2.4,
  },
  ultimate: {
    maxCharge: 100,
    chargePerDamage: 0.2,
    chargePerParry: 15,
    chargePerDeflect: 6,
    /** Encadenar golpes y parries sin recibir daño carga más deprisa, hasta este factor. */
    rhythm: { stepBonus: 0.1, maxBonus: 0.5, seconds: 2.5 },
    /** Sin enemigos a esta distancia no se activa, para no gastarla por error. */
    maxEnemyDistance: 16,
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
    /** Lo que tarda en contestar tras rehacerse de un golpe o de un parry. */
    counterDelaySeconds: 0.25,
    /** Lo que dura el tambaleo al perder el equilibrio, y m/s que lo desplaza cada punto de fuerza. */
    recoilSeconds: 0.55,
    pushPerForce: 0.09,
    /** Factores sobre las distancias de detección, de abandono y de alejamiento. */
    behaviors: {
      hunt: { aggro: 1.35, lose: 1.3, leash: 1.4 },
      guard: { aggro: 1, lose: 1, leash: 0.8 },
      ambush: { aggro: 0.62, lose: 1.1, leash: 1.1 },
    },
    /** Cuántos pueden atacar a la vez; el resto espera su turno. */
    maxAttackers: 2,
    /** Entre que ataca uno y ataca el siguiente, para que sus golpes no coincidan. */
    attackerGapSeconds: 1.1,
    /** Rondan separados al menos estos grados alrededor del jugador. */
    spreadDegrees: 65,
    /** Más lejos que esto no se simulan ni se dibujan. */
    activeDistance: 85,
    /** Tiempo bloqueado por un obstáculo antes de rodearlo, y lo que dura el rodeo. */
    stuckSeconds: 0.25,
    sidestepSeconds: 0.7,
    /** Lo que tarda en caer, en desaparecer del todo y, de eso, en hundirse en el suelo. */
    deathFallSeconds: 1.15,
    corpseSeconds: 3,
    vanishSeconds: 0.9,
    /** Segundos entre una respiración o gruñido y el siguiente; también los jefes. */
    breathSeconds: { min: 3.5, max: 7 },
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
    /** Golpe fuerte de la espada pesada. */
    crushingHit: {
      time: { scale: 0.04, holdSeconds: 0.12, recoverySeconds: 0.08 },
      shake: { intensity: 0.15, seconds: 0.32 },
    },
    criticalHit: {
      time: { scale: 0.05, holdSeconds: 0.09, recoverySeconds: 0.05 },
      shake: { intensity: 0.11, seconds: 0.25 },
    },
    ultimateHit: {
      time: { scale: 0.05, holdSeconds: 0.14, recoverySeconds: 0.15 },
      shake: { intensity: 0.22, seconds: 0.45 },
    },
    /** Golpe de un enemigo contra el suelo, con toda la fuerza y a los pies del jugador. */
    enemyImpact: { intensity: 0.2, seconds: 0.35, reach: 14 },
    parry: {
      time: { scale: 0.1, holdSeconds: 0.12, recoverySeconds: 0.3 },
      shake: { intensity: 0.09, seconds: 0.22 },
    },
    heavyParry: {
      time: { scale: 0.07, holdSeconds: 0.17, recoverySeconds: 0.38 },
      shake: { intensity: 0.2, seconds: 0.4 },
    },
    /** Desviar un golpe sin romper la combinación: apenas frena, para no perder el ritmo del siguiente. */
    deflect: {
      time: { scale: 0.05, holdSeconds: 0.05, recoverySeconds: 0 },
      shake: { intensity: 0.07, seconds: 0.16 },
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
    /** Volumen de la música mientras suena algo que hay que oír, como un parry o un aviso. */
    duckRatio: 0.35,
  },
  /** Toma del menú principal, en metros. */
  menuCamera: {
    position: { x: -46, y: 6.5, z: -210 },
    target: { x: -44, y: 36, z: 20 },
    fov: 0.88,
    /** Vaivén lento, desplazamiento con el ratón y con cada opción. */
    sway: 1.6,
    parallax: 5,
    optionStep: 1.8,
    rate: 2.2,
    /** Metros hacia delante en los que se centran sombras y partículas. */
    viewpointDistance: 22,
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
