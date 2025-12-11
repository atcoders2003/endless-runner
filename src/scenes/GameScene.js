import Phaser from 'phaser';
import { RetroMusic } from '../utils/RetroMusic.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  preload() {
    // Preload assets if needed
  }

  create() {
    try {
    // Game variables
    this.gameWidth = this.cameras.main.width;
    this.gameHeight = this.cameras.main.height;
    
    // Initialize music system
    this.music = new RetroMusic();
    this.music.init();
    this.musicEnabled = localStorage.getItem('cosmicRunnerMusic') !== 'false';
    if (this.musicEnabled) {
      this.music.play();
    }
    
    // Add shutdown handler to stop music when leaving the scene
    this.events.on('shutdown', () => {
      if (this.music) {
        this.music.stop();
      }
    });
    
    // Add resize handler for responsive UI
    this.scale.on('resize', this.handleResize, this);
    
    // Set background
    this.cameras.main.setBackgroundColor('#0a0e27');
    this.createStarfield();

    // Create small particle textures for pickups and sparkles
    const g = this.add.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(2, 2, 2);
    g.generateTexture('tiny-particle', 4, 4);
    // colored particle textures
    g.clear(); g.fillStyle(0x00ff00, 1); g.fillCircle(2,2,2); g.generateTexture('particle-shield', 4, 4);
    g.clear(); g.fillStyle(0xff0000, 1); g.fillCircle(2,2,2); g.generateTexture('particle-guns', 4, 4);
    g.clear(); g.fillStyle(0xff00ff, 1); g.fillCircle(2,2,2); g.generateTexture('particle-mult', 4, 4);
    g.destroy();

    // Powerup HUD icons (persistently show active powerups)
    this.powerupIcons = this.add.container(this.gameWidth - 140, 20);
    this.powerupIcons.setDepth(25);

    // Shield icon
    const shieldIconBg = this.add.rectangle(-40, 0, 36, 20, 0x004400);
    shieldIconBg.setAlpha(0.15);
    const shieldIcon = this.add.text(-40, 0, '🛡️', { fontSize: '14px' });
    shieldIcon.setOrigin(0.5);
    shieldIcon.setVisible(false);
    // Shield timer (hidden until active)
    const shieldTimer = this.add.text(-40, 16, '', { fontSize: '10px', fill: '#00ff88' }).setOrigin(0.5);

    // Guns icon
    const gunsIconBg = this.add.rectangle(0, 0, 36, 20, 0x440000);
    gunsIconBg.setAlpha(0.12);
    const gunsIcon = this.add.text(0, 0, '🔫', { fontSize: '14px' });
    gunsIcon.setOrigin(0.5);
    gunsIcon.setVisible(false);
    const gunsTimer = this.add.text(0, 16, '', { fontSize: '10px', fill: '#ff4444' }).setOrigin(0.5);

    // Multiplier icon
    const multIconBg = this.add.rectangle(40, 0, 40, 20, 0x440044);
    multIconBg.setAlpha(0.12);
    const multIcon = this.add.text(40, 0, '2X', { fontSize: '12px', fill: '#ffff00', fontStyle: 'bold' });
    multIcon.setOrigin(0.5);
    multIcon.setVisible(false);
    const multTimer = this.add.text(40, 16, '', { fontSize: '10px', fill: '#ff00ff' }).setOrigin(0.5);

    this.powerupIcons.add([shieldIconBg, shieldIcon, shieldTimer, gunsIconBg, gunsIcon, gunsTimer, multIconBg, multIcon, multTimer]);
    this._powerupIconRefs = { shieldIcon, shieldTimer, shieldIconBg, gunsIcon, gunsTimer, gunsIconBg, multIcon, multTimer, multIconBg };

    // Particles managers for grouped use
    this.particlesShield = this.add.particles('particle-shield');
    this.particlesGuns = this.add.particles('particle-guns');
    this.particlesMult = this.add.particles('particle-mult');
    // Pre-create emitters if supported for quicker reuse
    try {
      if (typeof this.particlesShield.createEmitter === 'function') {
        this._emitterShield = this.particlesShield.createEmitter({
          speed: { min: 60, max: 140 },
          angle: { min: 0, max: 360 },
          lifespan: 600,
          gravityY: 200,
          scale: { start: 1, end: 0.25 },
          quantity: 10,
          radial: true,
          on: false
        });
      }
      if (typeof this.particlesGuns.createEmitter === 'function') {
        this._emitterGuns = this.particlesGuns.createEmitter({
          speed: { min: 80, max: 160 },
          angle: { min: 0, max: 360 },
          lifespan: 600,
          gravityY: 200,
          scale: { start: 1, end: 0.25 },
          quantity: 10,
          radial: true,
          on: false
        });
      }
      if (typeof this.particlesMult.createEmitter === 'function') {
        this._emitterMult = this.particlesMult.createEmitter({
          speed: { min: 60, max: 140 },
          angle: { min: 0, max: 360 },
          lifespan: 600,
          gravityY: 200,
          scale: { start: 1, end: 0.25 },
          quantity: 10,
          radial: true,
          on: false
        });
      }
    } catch (err) {
      // createEmitter could throw in some builds; fall back to manual bursts
    }
    
    this.score = 0;
    this.gameActive = true;
    this.difficultyMultiplier = 1;
    
    // Initialize starting coins
    this.initializeStartingCoins();
    
    // Get unlocked ships
    this.unlockedShips = this.getUnlockedShips();
    this.currentShipDesign = parseInt(localStorage.getItem('cosmicRunnerSelectedShip')) || 0;
    
    // Load and apply upgrades
    this.upgrades = this.getPlayerUpgrades();
    this.applyUpgrades();
    
    // Player setup
    this.playerSize = 40;
    this.player = this.createAdvancedSpaceship(this.gameWidth / 2, this.gameHeight - 100, this.currentShipDesign);
    this.player.setDepth(10);
    
    // Powerup system
    this.powerups = {
      shield: false,
      shieldDuration: 0,
      guns: false,
      gunsDuration: 0,
      gunCooldown: 0,
      multiplier: false,
      multiplierDuration: 0
    };
    this.bullets = [];
    
    // Enemy bullets
    this.enemyBullets = [];
    
    // Obstacles
    this.obstacles = [];
    this.obstacleSpeed = 300;
    this.spawnRate = 1500;
    this.spawnTimer = 0;
    
    // Enemies
    this.enemies = [];
    this.enemySpawnRate = 8000;
    this.enemySpawnTimer = 0;
    
    // Collectibles
    this.collectibles = [];
    this.collectibleSpawnRate = 4000;
    this.collectibleSpawnTimer = 0;
    
    // Powerups
    this.powerupItems = [];
    this.powerupSpawnRate = 6000;
    this.powerupSpawnTimer = 0;
    
    // Input handling
    this.cursors = this.input.keyboard.createCursorKeys();

    // Movement speed (pixels per second)
    this.moveSpeed = 300;
    this.baseMoveSpeed = 300;
    this.maxMoveSpeed = 800;
    
    // Acceleration mechanics
    this.leftHoldTime = 0;
    this.rightHoldTime = 0;
    this.accelerationRate = 200; // pixels per second per second
    this.decelerationRate = 400; // pixels per second per second
    
    // Mobile shake detection
    this.lastShakeTime = 0;
    this.shakeThreshold = 25; // degrees
    this.shakeCooldown = 500; // ms between shake boosts

    // Device orientation for mobile
    this.deviceOrientation = { gamma: 0, beta: 0 };
    this.lastDeviceOrientation = { gamma: 0, beta: 0 };
    this.useDeviceOrientation = false;

    // Try to enable device orientation on mobile
    if (window.DeviceOrientationEvent) {
      // Request permission on iOS 13+ devices
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission()
          .then(permissionState => {
            if (permissionState === 'granted') {
              window.addEventListener('deviceorientation', (event) => {
                this.deviceOrientation.gamma = event.gamma || 0;
                this.deviceOrientation.beta = event.beta || 0;
                this.useDeviceOrientation = true;
              });
            }
          })
          .catch(console.error);
      } else {
        // For other devices, add listener directly
        window.addEventListener('deviceorientation', (event) => {
          this.deviceOrientation.gamma = event.gamma || 0;
          this.deviceOrientation.beta = event.beta || 0;
          this.useDeviceOrientation = true;
        });
      }
    }

    // Double-click/tap to use shield
    let lastSpaceTime = 0;
    let lastTapTime = 0;

    this.input.keyboard.on('keydown-SPACE', () => {
      const now = this.time.now;
      if (now - lastSpaceTime < 300) {
        this.activateStoredShield();
      }
      lastSpaceTime = now;
    });

    // Music toggle
    this.input.keyboard.on('keydown-M', () => {
      this.musicEnabled = !this.musicEnabled;
      localStorage.setItem('cosmicRunnerMusic', this.musicEnabled);
      if (this.musicEnabled) {
        this.music.resume();
        this.music.play(); // Added to start music playback
      } else {
        this.music.stop();
      }
    });
    
    // Touch input
    this.touchStartX = 0;
    this.touchStartY = 0;
    this.touchCount = 0;
    
    // Touch drag movement for mobile (fallback when device orientation unavailable)
    this.touchDragActive = false;
    this.touchLastX = 0;
    this.touchLastY = 0;
    this.touchMoveSpeed = 2; // Touch drag sensitivity

    this.input.on('pointerdown', (pointer) => {
      this.touchStartX = pointer.x;
      this.touchStartY = pointer.y;
      this.touchLastX = pointer.x;
      this.touchLastY = pointer.y;
      this.touchDragActive = true;
      
      // Detect double tap for shield
      const now = this.time.now;
      if (now - lastTapTime < 300) {
        this.activateStoredShield();
      }
      lastTapTime = now;
    });

    this.input.on('pointermove', (pointer) => {
      if (this.touchDragActive && !this.useDeviceOrientation) {
        // Touch drag horizontal movement only
        const deltaX = pointer.x - this.touchLastX;
        const newX = this.player.x + deltaX * this.touchMoveSpeed;
        
        // Apply horizontal boundaries
        if (newX >= this.playerSize / 2 && newX <= this.gameWidth - this.playerSize / 2) {
          this.player.x = newX;
        }
        this.touchLastX = pointer.x;
        this.touchLastY = pointer.y;
      }
    });

    this.input.on('pointerup', (pointer) => {
      this.touchDragActive = false;
      
      // Keep double-tap detection for shield (removed swipe movement)
    });
    
    // Stored shields
    this.storedShields = this.getPlayerShields();
    
    // UI
    this.scoreText = this.add.text(20, 20, 'Score: 0', {
      fontSize: '32px',
      fill: '#00ff88',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 3
    });
    this.scoreText.setDepth(20);
    
    // Device orientation indicator
    this.orientationText = this.add.text(20, 55, '', {
      fontSize: '16px',
      fill: '#ffff00',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2
    });
    this.orientationText.setDepth(20);
    this.orientationText.setVisible(false);
    
    this.shieldsText = this.add.text(20, 80, `Shields: ${this.storedShields}`, {
      fontSize: '16px',
      fill: '#00ff88',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2
    });
    this.shieldsText.setDepth(20);
    
    this.powerupText = this.add.text(20, 105, '', {
      fontSize: '16px',
      fill: '#ffff00',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2
    });
    this.powerupText.setDepth(20);
    
    this.shieldGraphic = this.make.graphics({ x: 0, y: 0, add: true });
    this.shieldGraphic.setDepth(9);
    this.shieldGraphic.setVisible(false);
    
    this.gameOverText = this.add.text(this.gameWidth / 2, this.gameHeight / 2 - 80, '', {
      fontSize: '64px',
      fill: '#ff0000',
      fontStyle: 'bold',
      align: 'center',
      stroke: '#000000',
      strokeThickness: 4
    });
    this.gameOverText.setOrigin(0.5);
    this.gameOverText.setDepth(30);
    this.gameOverText.setVisible(false);
    
    this.restartText = this.add.text(this.gameWidth / 2, this.gameHeight / 2 + 30, '', {
      fontSize: '24px',
      fill: '#ffff00',
      align: 'center',
      stroke: '#000000',
      strokeThickness: 2
    });
    this.restartText.setOrigin(0.5);
    this.restartText.setDepth(30);
    this.restartText.setVisible(false);
    
    // Control instructions (shown briefly at start)
    this.controlText = this.add.text(this.gameWidth / 2, this.gameHeight / 2 + 100, 'Use ARROW KEYS or tilt your device to move!\nDouble-tap for shield', {
      fontSize: '18px',
      fill: '#ffffff',
      align: 'center',
      stroke: '#000000',
      strokeThickness: 2
    });
    this.controlText.setOrigin(0.5);
    this.controlText.setDepth(25);
    
    // Fullscreen toggle button
    this.fullscreenButton = this.add.text(this.gameWidth - 20, this.gameHeight - 20, '⛶', {
      fontSize: '24px',
      fill: '#ffffff',
      backgroundColor: '#000000',
      padding: { x: 8, y: 4 }
    });
    this.fullscreenButton.setOrigin(1, 1);
    this.fullscreenButton.setDepth(15);
    this.fullscreenButton.setInteractive({ useHandCursor: true });
    
    this.fullscreenButton.on('pointerdown', () => {
      if (this.scale.isFullscreen) {
        this.scale.stopFullscreen();
        this.fullscreenButton.setText('⛶');
      } else {
        this.scale.startFullscreen();
        this.fullscreenButton.setText('⛶');
      }
    });
    
    this.fullscreenButton.on('pointerover', () => {
      this.fullscreenButton.setScale(1.1);
    });
    
    this.fullscreenButton.on('pointerout', () => {
      this.fullscreenButton.setScale(1);
    });
    
    // Hide instructions after 3 seconds
    this.time.delayedCall(3000, () => {
      if (this.controlText) {
        this.tweens.add({
          targets: this.controlText,
          alpha: 0,
          duration: 1000,
          onComplete: () => this.controlText.destroy()
        });
      }
    });

    // Initial UI positioning for responsive design
    this.repositionUI();

    // Debug overlay to inspect spawn state
    this.debugText = this.add.text(10, this.gameHeight - 30, '', {
      fontSize: '12px',
      fill: '#ffffff'
    });
    this.debugText.setDepth(50);
    } catch (e) {
      console.error('GameScene.create() error', e);
      // fallback error message in case UI failed
      if (this && this.add) {
        const errText = this.add.text((this.gameWidth || 200) / 2, (this.gameHeight || 120) / 2, `ERROR: ${e.message}`, {
          fontSize: '18px',
          fill: '#ff4444',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 2,
        });
        errText.setOrigin(0.5);
        errText.setDepth(99);
      }
    }
  }

  update(time, delta) {
    if (!this.gameActive) return;

    // Continuous movement based on input
    this.handleContinuousMovement(delta);

    // Update orientation indicator
    if (this.useDeviceOrientation) {
      this.orientationText.setText('📱 TILT CONTROLS');
      this.orientationText.setVisible(true);
    } else {
      this.orientationText.setText('👆 TOUCH & DRAG');
      this.orientationText.setVisible(true);
    }

    // Dynamic background color based on score
    this.updateBackgroundColor();

    this.updatePowerups(delta);
    this.updateShieldVisual();
    
    this.spawnTimer += delta;
    if (this.spawnTimer >= this.spawnRate) {
      this.spawnObstacle();
      this.spawnTimer = 0;
      if (this.score % 500 === 0 && this.score > 0) {
        this.obstacleSpeed = Math.min(this.obstacleSpeed + 30, 600);
        this.spawnRate = Math.max(this.spawnRate - 50, 800);
      }
    }
    
    this.enemySpawnTimer += delta;
    if (this.enemySpawnTimer >= this.enemySpawnRate) {
      // Progressive difficulty: more enemies spawn as score increases
      let spawnChance = 40; // Base 60% chance to spawn
      if (this.score >= 2000) {
        spawnChance = 20; // 80% chance at high scores
      } else if (this.score >= 1000) {
        spawnChance = 30; // 70% chance at medium scores
      }
      
      if (Phaser.Math.Between(0, 100) > spawnChance) {
        this.spawnEnemySpaceship();
      }
      this.enemySpawnTimer = 0;
    }
    
    this.collectibleSpawnTimer += delta;
    if (this.collectibleSpawnTimer >= this.collectibleSpawnRate) {
      // 10% chance to spawn treasure instead of regular collectible
      if (Phaser.Math.Between(0, 100) < 10) {
        this.spawnTreasure();
      } else {
        this.spawnCollectible();
      }
      this.collectibleSpawnTimer = 0;
    }
    
    this.powerupSpawnTimer += delta;
    if (this.powerupSpawnTimer >= this.powerupSpawnRate) {
      this.spawnPowerup();
      this.powerupSpawnTimer = 0;
    }
    
    if (this.powerups.guns) {
      this.powerups.gunCooldown -= delta;
      if (this.powerups.gunCooldown <= 0) {
        this.fireGun();
        // Apply weapon upgrade: each level reduces cooldown by 20ms
        this.powerups.gunCooldown = 200 - (this.upgrades.weapon * 20);
      }
    }

    // Update bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      bullet.y -= 400 * delta / 1000;
      if (bullet.y < 0) {
        bullet.destroy();
        this.bullets.splice(i, 1);
      }
    }

    // Update obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obstacle = this.obstacles[i];
      obstacle.y += (this.obstacleSpeed * this.difficultyMultiplier) * delta / 1000;

      for (let j = this.bullets.length - 1; j >= 0; j--) {
        const bullet = this.bullets[j];
        if (this.checkCollision(bullet, obstacle, 25 * (obstacle._pixelScale || 1))) {
          this.destroyWithEffect(obstacle);
          this.obstacles.splice(i, 1);
          bullet.destroy();
          this.bullets.splice(j, 1);
          this.addScore(15);
          // Small chance to get 100 coins from destroying rocks
          if (Phaser.Math.Between(0, 100) < 3) { // 3% chance
            this.addCoins(100);
            this.showPowerupMessage('💰 ROCK BONUS! +100 COINS', '#ffff00');
          }
          // Play rock hit sound
          if (this.musicEnabled) {
            this.music.playRockHit();
          }
          break;
        }
      }

      if (this.checkCollision(this.player, obstacle, 35 * (obstacle._pixelScale || 1))) {
        if (this.powerups.shield) {
          this.destroyWithEffect(obstacle);
          this.obstacles.splice(i, 1);
          this.powerups.shield = false;
          // Play rock hit sound
          if (this.musicEnabled) {
            this.music.playRockHit();
          }
        } else {
          this.endGame();
          return;
        }
      }

      if (obstacle.y > this.gameHeight) {
        obstacle.destroy();
        this.obstacles.splice(i, 1);
        this.addScore(10);
      }
    }
    
    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      enemy.y += (this.obstacleSpeed * this.difficultyMultiplier) * delta / 1000;
      
      // Alien enemies move horizontally with random patterns
      if (enemy.isAlien) {
        enemy.x += enemy.moveDirection * enemy.moveSpeed * delta / 1000;
        
        // Bounce off screen edges
        if (enemy.x < 30) {
          enemy.x = 30;
          enemy.moveDirection = Math.abs(enemy.moveDirection); // Move right
        } else if (enemy.x > this.gameWidth - 30) {
          enemy.x = this.gameWidth - 30;
          enemy.moveDirection = -Math.abs(enemy.moveDirection); // Move left
        }
        
        // Occasionally change direction
        if (Phaser.Math.Between(0, 1000) < 5) {
          enemy.moveDirection = Phaser.Math.Between(-1, 1);
        }
      }
      
      if (Phaser.Math.Between(0, 100) > 94) {
        this.enemyShoot(enemy);
      }

      for (let j = this.bullets.length - 1; j >= 0; j--) {
        const bullet = this.bullets[j];
        if (this.checkCollision(bullet, enemy, 25)) {
          this.destroyWithEffect(enemy);
          this.enemies.splice(i, 1);
          bullet.destroy();
          this.bullets.splice(j, 1);
          this.addScore(enemy.isAlien ? 150 : 100);
          this.showPowerupMessage(enemy.isAlien ? 'ALIEN DESTROYED!' : 'ENEMY DESTROYED!', '#ff00ff');
          // Award coins for destroying enemies
          this.addCoins(20);
          this.showPowerupMessage('+20 COINS!', '#ffff00');
          // Play explosion sound
          if (this.musicEnabled) {
            this.music.playExplosion();
          }
          break;
        }
      }

      if (this.checkCollision(this.player, enemy, 35)) {
        if (this.powerups.shield) {
          this.destroyWithEffect(enemy);
          this.enemies.splice(i, 1);
          this.powerups.shield = false;
        } else {
          this.endGame();
          return;
        }
      }

      if (enemy.y > this.gameHeight) {
        enemy.destroy();
        this.enemies.splice(i, 1);
        this.addScore(50);
      }
    }
    
    // Update enemy bullets
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const bullet = this.enemyBullets[i];
      bullet.y += 400 * delta / 1000; // Enemy bullets move downward
      
      // Check collision with player
      if (this.checkCollision(bullet, this.player, 20)) {
        if (this.powerups.shield) {
          bullet.destroy();
          this.enemyBullets.splice(i, 1);
          this.powerups.shield = false;
        } else {
          this.endGame();
          return;
        }
      }
      
      // Remove bullet if off screen
      if (bullet.y > this.gameHeight) {
        bullet.destroy();
        this.enemyBullets.splice(i, 1);
      }
    }
    
    // Update collectibles
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const collectible = this.collectibles[i];
      collectible.y += (this.obstacleSpeed * this.difficultyMultiplier) * delta / 1000;
      collectible.rotation += 0.05;

      if (this.checkCollision(this.player, collectible, 20)) {
        if (collectible.isTreasure) {
          // Treasure gives 500 coins!
          this.addCoins(500);
          this.addScore(100); // Bonus score too
          this.showPowerupMessage('💰 TREASURE! +500 COINS', '#ffff00');
        } else {
          this.addScore(50);
        }
        collectible.destroy();
        this.collectibles.splice(i, 1);
      }

      if (collectible.y > this.gameHeight) {
        collectible.destroy();
        this.collectibles.splice(i, 1);
      }
    }
    
    // Update powerups
    for (let i = this.powerupItems.length - 1; i >= 0; i--) {
      const powerupItem = this.powerupItems[i];
      powerupItem.y += (this.obstacleSpeed * this.difficultyMultiplier) * delta / 1000;
      // Animate scale safely using setScale to avoid replacing Phaser's scale object
      const s = 1 + Math.sin(time / 200) * 0.2;
      if (powerupItem.setScale) powerupItem.setScale(s);

      if (this.checkCollision(this.player, powerupItem, 25)) {
        this.activatePowerup(powerupItem.powerupType);
        powerupItem.destroy();
        this.powerupItems.splice(i, 1);
      }

      if (powerupItem.y > this.gameHeight) {
        powerupItem.destroy();
        this.powerupItems.splice(i, 1);
      }
    }

    // Update debug overlay
    if (this.debugText) {
      this.debugText.setText(`obs:${this.obstacles.length} pow:${this.powerupItems.length} spawn:${Math.floor(this.spawnTimer)} rate:${this.spawnRate} speed:${this.obstacleSpeed}`);
    }
  }

  handleContinuousMovement(delta) {
    const deltaSeconds = delta / 1000;
    
    // Handle acceleration mechanics
    let leftPressed = this.cursors.left.isDown;
    let rightPressed = this.cursors.right.isDown;
    let upPressed = this.cursors.up.isDown;
    let downPressed = this.cursors.down.isDown;
    
    // Update hold times for acceleration
    if (leftPressed) {
      this.leftHoldTime += delta;
    } else {
      this.leftHoldTime = Math.max(0, this.leftHoldTime - delta * 2); // Quick deceleration
    }
    
    if (rightPressed) {
      this.rightHoldTime += delta;
    } else {
      this.rightHoldTime = Math.max(0, this.rightHoldTime - delta * 2);
    }
    
    // Calculate acceleration-based speed
    const leftAccel = Math.min(this.leftHoldTime / 1000 * this.accelerationRate, this.maxMoveSpeed - this.baseMoveSpeed);
    const rightAccel = Math.min(this.rightHoldTime / 1000 * this.accelerationRate, this.maxMoveSpeed - this.baseMoveSpeed);
    
    // Use boosted speed if powerup is active
    const baseSpeed = this.baseMoveSpeed;
    const currentSpeed = baseSpeed + Math.max(leftAccel, rightAccel);
    
    let moveX = 0;
    let moveY = 0;

    // Keyboard input (desktop) with acceleration
    if (leftPressed) {
      moveX = -currentSpeed * deltaSeconds;
    } else if (rightPressed) {
      moveX = currentSpeed * deltaSeconds;
    }

    // Restrict vertical movement (player should only move horizontally)
    moveY = 0;

    // Device orientation (mobile) - overrides keyboard if available
    if (this.useDeviceOrientation) {
      // Detect shake for speed boost
      const gammaDiff = Math.abs(this.deviceOrientation.gamma - this.lastDeviceOrientation.gamma);
      const betaDiff = Math.abs(this.deviceOrientation.beta - this.lastDeviceOrientation.beta);
      const totalShake = gammaDiff + betaDiff;
      
      if (totalShake > this.shakeThreshold && (this.game.getTime() - this.lastShakeTime) > this.shakeCooldown) {
        this.lastShakeTime = this.game.getTime();
        // Give a speed boost for shake
        this.moveSpeed = Math.min(this.moveSpeed + 200, this.maxMoveSpeed);
        this.showPowerupMessage('SHAKE BOOST!', '#ffff00');
        // Gradually return to normal speed
        this.time.delayedCall(1000, () => {
          this.moveSpeed = Math.max(this.moveSpeed - 50, this.baseMoveSpeed);
        });
      }
      
      // Store last orientation for shake detection
      this.lastDeviceOrientation.gamma = this.deviceOrientation.gamma;
      this.lastDeviceOrientation.beta = this.deviceOrientation.beta;
      
      // Gamma is left/right tilt (-90 to 90), Beta is forward/backward tilt (-180 to 180)
      const tiltSensitivity = 2; // Adjust sensitivity

      // Use gamma for left/right movement
      if (Math.abs(this.deviceOrientation.gamma) > 5) { // Dead zone
        moveX = (this.deviceOrientation.gamma / 45) * currentSpeed * deltaSeconds * tiltSensitivity;
      }

      // Removed beta-based up/down movement to restrict to horizontal only
    }

    // Apply movement with boundary checking
    const newX = this.player.x + moveX;
    const newY = this.player.y + moveY;

    // Horizontal boundaries
    if (newX >= this.playerSize / 2 && newX <= this.gameWidth - this.playerSize / 2) {
      this.player.x = newX;
    }

    // Vertical boundaries (keep some space from top for UI)
    if (newY >= 100 && newY <= this.gameHeight - this.playerSize / 2) {
      this.player.y = newY;
    }
  }

  getLaneX(lane) {
    return [this.gameWidth / 4, this.gameWidth / 2, (this.gameWidth * 3) / 4][lane];
  }

  spawnObstacle() {
    const x = Phaser.Math.Between(50, this.gameWidth - 50);
    
    // Random difficulty with shock factor - unpredictable rock sizes
    let rockScale = 1.0;
    const randomFactor = Phaser.Math.Between(0, 100);
    
    if (randomFactor < 5) {
      // 5% chance for massive shock rocks
      rockScale = 2.0 + Phaser.Math.FloatBetween(0, 0.5);
    } else if (randomFactor < 15) {
      // 10% chance for large rocks
      rockScale = 1.4 + Phaser.Math.FloatBetween(0, 0.3);
    } else if (randomFactor < 30) {
      // 15% chance for medium rocks
      rockScale = 1.1 + Phaser.Math.FloatBetween(0, 0.2);
    } else if (randomFactor < 50) {
      // 20% chance for small rocks
      rockScale = 0.7 + Phaser.Math.FloatBetween(0, 0.2);
    }
    // 50% chance for normal rocks (scale = 1.0)
    
    const obstacle = this.createAdvancedRock(x, -40, rockScale);
    this.obstacles.push(obstacle);
  }
  
  spawnCollectible() {
    const x = Phaser.Math.Between(50, this.gameWidth - 50);
    const multiplier = this.createAdvancedPowerupItem(x, -30, 'multiplier');
    this.powerupItems.push(multiplier);
  }
  
  spawnTreasure() {
    const x = Phaser.Math.Between(50, this.gameWidth - 50);
    const treasure = this.createTreasure(x, -30);
    this.collectibles.push(treasure);
  }
  
  spawnPowerup() {
    const x = Phaser.Math.Between(50, this.gameWidth - 50);
    const powerupType = Phaser.Math.RND.pick(['shield', 'guns']);
    const powerup = this.createAdvancedPowerupItem(x, -30, powerupType);
    this.powerupItems.push(powerup);
  }
  
  createAdvancedSpaceship(x, y, designIndex = 0) {
    const ship = this.add.container(x, y);

    // 8-bit style player ships
    if (designIndex === 0) {
      this.create8BitPlayerFighter(ship);
    } else if (designIndex === 1) {
      this.create8BitPlayerRacer(ship);
    } else if (designIndex === 2) {
      this.create8BitPlayerBomber(ship);
    } else if (designIndex === 3) {
      this.create8BitPlayerQuantum(ship);
    } else if (designIndex === 4) {
      this.create8BitPlayerNebula(ship);
    } else if (designIndex === 5) {
      this.create8BitPlayerStorm(ship);
    } else if (designIndex === 6) {
      this.create8BitPlayerCosmos(ship);
    } else if (designIndex === 7) {
      this.create8BitPlayerTitan(ship);
    } else if (designIndex === 8) {
      this.create8BitPlayerLegend(ship);
    }

    ship.setDepth(10);
    ship.designIndex = designIndex;
    return ship;
  }
  
  create8BitPlayerFighter(ship) {
    // 8-bit Classic Fighter: Blue with cyan accents
    // Main body (16x14 pixels)
    const body = this.add.rectangle(0, 0, 16, 14, 0x1e90ff); // Dodger blue
    body.setStrokeStyle(1, 0x00bfff); // Deep sky blue outline
    
    // Wings (10x6 pixels each)
    const leftWing = this.add.rectangle(-13, -2, 10, 6, 0x4169e1); // Royal blue
    const rightWing = this.add.rectangle(13, -2, 10, 6, 0x4169e1);
    
    // Cockpit (4x4 pixels)
    const cockpit = this.add.rectangle(0, -6, 4, 4, 0x00ffff); // Cyan
    
    // Engine nozzles (2x4 pixels each)
    const leftEngine = this.add.rectangle(-6, 10, 2, 4, 0xff4500); // Orange red
    const rightEngine = this.add.rectangle(6, 10, 2, 4, 0xff4500);
    
    // Add glow effect
    const glow = this.add.rectangle(0, 0, 20, 18, 0x1e90ff);
    glow.setAlpha(0.2);
    
    ship.add([glow, body, leftWing, rightWing, cockpit, leftEngine, rightEngine]);
    
    // Add engine particle effects
    this.add8BitPlayerEngineTrail(ship, -6, 10);
    this.add8BitPlayerEngineTrail(ship, 6, 10);
  }
  
  create8BitPlayerRacer(ship) {
    // 8-bit Phantom Racer: Purple with magenta accents
    // Sleek body (14x12 pixels)
    const body = this.add.rectangle(0, 0, 14, 12, 0x8a2be2); // Blue violet
    body.setStrokeStyle(1, 0xda70d6); // Orchid outline
    
    // Side fins (6x8 pixels each)
    const leftFin = this.add.rectangle(-10, 0, 6, 8, 0x9932cc); // Dark orchid
    const rightFin = this.add.rectangle(10, 0, 6, 8, 0x9932cc);
    
    // Nose cone (4x6 pixels)
    const nose = this.add.rectangle(0, -8, 4, 6, 0xff00ff); // Magenta
    
    // Rear engine (6x4 pixels)
    const engine = this.add.rectangle(0, 10, 6, 4, 0xff1493); // Deep pink
    
    // Add glow
    const glow = this.add.rectangle(0, 0, 18, 16, 0x8a2be2);
    glow.setAlpha(0.2);
    
    ship.add([glow, body, leftFin, rightFin, nose, engine]);
    
    // Add engine trail
    this.add8BitPlayerEngineTrail(ship, 0, 10);
  }
  
  create8BitPlayerBomber(ship) {
    // 8-bit Inferno Bomber: Orange with red accents
    // Heavy body (18x16 pixels)
    const body = this.add.rectangle(0, 0, 18, 16, 0xff8c00); // Dark orange
    body.setStrokeStyle(1, 0xff4500); // Orange red outline
    
    // Bomb bay doors (6x8 pixels)
    const leftDoor = this.add.rectangle(-8, 6, 6, 8, 0xdc143c); // Crimson
    const rightDoor = this.add.rectangle(8, 6, 6, 8, 0xdc143c);
    
    // Wing tips (8x4 pixels each)
    const leftWing = this.add.rectangle(-13, -4, 8, 4, 0xb22222); // Firebrick
    const rightWing = this.add.rectangle(13, -4, 8, 4, 0xb22222);
    
    // Cockpit (4x4 pixels)
    const cockpit = this.add.rectangle(0, -8, 4, 4, 0xffff00); // Yellow
    
    // Engines (3x6 pixels each)
    const leftEngine = this.add.rectangle(-9, 12, 3, 6, 0xff0000); // Red
    const rightEngine = this.add.rectangle(9, 12, 3, 6, 0xff0000);
    
    // Add glow
    const glow = this.add.rectangle(0, 0, 22, 20, 0xff8c00);
    glow.setAlpha(0.2);
    
    ship.add([glow, body, leftDoor, rightDoor, leftWing, rightWing, cockpit, leftEngine, rightEngine]);
    
    // Add engine trails
    this.add8BitPlayerEngineTrail(ship, -9, 12);
    this.add8BitPlayerEngineTrail(ship, 9, 12);
  }
  
  create8BitPlayerQuantum(ship) {
    // 8-bit Quantum Ship: Green with lime accents
    // Advanced body (16x12 pixels)
    const body = this.add.rectangle(0, 0, 16, 12, 0x32cd32); // Lime green
    body.setStrokeStyle(1, 0x00ff00); // Lime outline

    // Energy wings (8x10 pixels each)
    const leftWing = this.add.rectangle(-12, -1, 8, 10, 0x228b22); // Forest green
    const rightWing = this.add.rectangle(12, -1, 8, 10, 0x228b22);

    // Core reactor (4x4 pixels)
    const core = this.add.rectangle(0, -4, 4, 4, 0x00ff7f); // Spring green

    // Quantum thrusters (2x6 pixels each)
    const leftThruster = this.add.rectangle(-7, 10, 2, 6, 0x00ffff); // Aqua
    const rightThruster = this.add.rectangle(7, 10, 2, 6, 0x00ffff);

    // Energy field (20x16 pixels)
    const field = this.add.rectangle(0, 0, 20, 16, 0x32cd32);
    field.setAlpha(0.1);

    ship.add([field, body, leftWing, rightWing, core, leftThruster, rightThruster]);

    // Add thruster effects
    this.add8BitPlayerEngineTrail(ship, -7, 10);
    this.add8BitPlayerEngineTrail(ship, 7, 10);
  }

  create8BitPlayerNebula(ship) {
    // 8-bit Nebula Cruiser: Purple with particle effects
    // Elegant body (14x14 pixels)
    const body = this.add.rectangle(0, 0, 14, 14, 0x6600ff); // Purple
    body.setStrokeStyle(1, 0x9900ff); // Light purple outline

    // Curved wings (10x8 pixels each)
    const leftWing = this.add.rectangle(-12, 1, 10, 8, 0x8a2be2); // Blue violet
    const rightWing = this.add.rectangle(12, 1, 10, 8, 0x8a2be2);

    // Energy core (6x6 pixels)
    const core = this.add.rectangle(0, -2, 6, 6, 0xffaaff); // Light magenta

    // Side thrusters (2x4 pixels each)
    const leftThruster = this.add.rectangle(-8, 10, 2, 4, 0x00ffff); // Cyan
    const rightThruster = this.add.rectangle(8, 10, 2, 4, 0x00ffff);

    // Particle field (18x18 pixels)
    const field = this.add.rectangle(0, 0, 18, 18, 0x6600ff);
    field.setAlpha(0.15);

    ship.add([field, body, leftWing, rightWing, core, leftThruster, rightThruster]);

    // Add enhanced thruster effects
    this.add8BitPlayerEngineTrail(ship, -8, 10);
    this.add8BitPlayerEngineTrail(ship, 8, 10);
  }

  create8BitPlayerStorm(ship) {
    // 8-bit Storm Fighter: Electric blue with lightning
    // Aerodynamic body (16x10 pixels)
    const body = this.add.rectangle(0, 0, 16, 10, 0x0088ff); // Electric blue
    body.setStrokeStyle(1, 0x00ccff); // Sky blue outline

    // Lightning wings (12x6 pixels each)
    const leftWing = this.add.rectangle(-14, -2, 12, 6, 0x4169e1); // Royal blue
    const rightWing = this.add.rectangle(14, -2, 12, 6, 0x4169e1);

    // Storm core (4x4 pixels)
    const core = this.add.rectangle(0, -4, 4, 4, 0xffffff); // White

    // Electric thrusters (3x5 pixels each)
    const leftThruster = this.add.rectangle(-8, 9, 3, 5, 0xffff00); // Yellow
    const rightThruster = this.add.rectangle(8, 9, 3, 5, 0xffff00);

    // Electric field (20x14 pixels)
    const field = this.add.rectangle(0, 0, 20, 14, 0x0088ff);
    field.setAlpha(0.2);

    ship.add([field, body, leftWing, rightWing, core, leftThruster, rightThruster]);

    // Add electric trail effects
    this.add8BitPlayerEngineTrail(ship, -8, 9);
    this.add8BitPlayerEngineTrail(ship, 8, 9);
  }

  create8BitPlayerCosmos(ship) {
    // 8-bit Cosmos Destroyer: Golden with cosmic patterns
    // Powerful body (18x12 pixels)
    const body = this.add.rectangle(0, 0, 18, 12, 0xffaa00); // Golden
    body.setStrokeStyle(1, 0xffdd00); // Light golden outline

    // Star wings (14x8 pixels each)
    const leftWing = this.add.rectangle(-16, 0, 14, 8, 0xb8860b); // Dark goldenrod
    const rightWing = this.add.rectangle(16, 0, 14, 8, 0xb8860b);

    // Cosmic core (6x6 pixels)
    const core = this.add.rectangle(0, -3, 6, 6, 0xffff00); // Yellow

    // Heavy thrusters (4x6 pixels each)
    const leftThruster = this.add.rectangle(-10, 11, 4, 6, 0xff6600); // Orange
    const rightThruster = this.add.rectangle(10, 11, 4, 6, 0xff6600);

    // Cosmic aura (22x16 pixels)
    const aura = this.add.rectangle(0, 0, 22, 16, 0xffaa00);
    aura.setAlpha(0.25);

    ship.add([aura, body, leftWing, rightWing, core, leftThruster, rightThruster]);

    // Add powerful thruster effects
    this.add8BitPlayerEngineTrail(ship, -10, 11);
    this.add8BitPlayerEngineTrail(ship, 10, 11);
  }

  create8BitPlayerTitan(ship) {
    // 8-bit Titan Battleship: Gray with heavy armor
    // Massive body (20x14 pixels)
    const body = this.add.rectangle(0, 0, 20, 14, 0x666666); // Gray
    body.setStrokeStyle(2, 0x999999); // Light gray outline

    // Armor plating (6x4 pixels each)
    const armor1 = this.add.rectangle(-12, -4, 6, 4, 0xaaaaaa);
    const armor2 = this.add.rectangle(12, -4, 6, 4, 0xaaaaaa);
    const armor3 = this.add.rectangle(0, 6, 12, 4, 0xaaaaaa);

    // Command bridge (4x4 pixels)
    const bridge = this.add.rectangle(0, -6, 4, 4, 0xff4444); // Red

    // Heavy engines (5x7 pixels each)
    const leftEngine = this.add.rectangle(-12, 12, 5, 7, 0x444444); // Dark gray
    const rightEngine = this.add.rectangle(12, 12, 5, 7, 0x444444);

    // Armor glow (24x18 pixels)
    const glow = this.add.rectangle(0, 0, 24, 18, 0x666666);
    glow.setAlpha(0.3);

    ship.add([glow, body, armor1, armor2, armor3, bridge, leftEngine, rightEngine]);

    // Add heavy engine effects
    this.add8BitPlayerEngineTrail(ship, -12, 12);
    this.add8BitPlayerEngineTrail(ship, 12, 12);
  }

  create8BitPlayerLegend(ship) {
    // 8-bit Legendary Ship: Rainbow with crown
    // Legendary body (16x16 pixels)
    const body = this.add.rectangle(0, 0, 16, 16, 0xff0088); // Hot pink
    body.setStrokeStyle(1, 0xff44aa); // Light pink outline

    // Rainbow wings (12x10 pixels each)
    const leftWing = this.add.rectangle(-14, 2, 12, 10, 0x00ff88); // Spring green
    const rightWing = this.add.rectangle(14, 2, 12, 10, 0x0088ff); // Electric blue

    // Crown (8x4 pixels)
    const crown = this.add.rectangle(0, -10, 8, 4, 0xffd700); // Gold

    // Legendary core (6x6 pixels)
    const core = this.add.rectangle(0, 0, 6, 6, 0xffffff); // White

    // Rainbow thrusters (3x6 pixels each)
    const leftThruster = this.add.rectangle(-8, 14, 3, 6, 0xff0000); // Red
    const rightThruster = this.add.rectangle(8, 14, 3, 6, 0x0000ff); // Blue

    // Legendary aura (20x20 pixels)
    const aura = this.add.rectangle(0, 0, 20, 20, 0xff0088);
    aura.setAlpha(0.3);

    ship.add([aura, body, leftWing, rightWing, crown, core, leftThruster, rightThruster]);

    // Add legendary thruster effects
    this.add8BitPlayerEngineTrail(ship, -8, 14);
    this.add8BitPlayerEngineTrail(ship, 8, 14);
  }
  
  add8BitPlayerEngineTrail(ship, x, y) {
    // Create pixelated engine trail for player ships
    const trail1 = this.add.rectangle(x, y + 2, 1, 3, 0xffaa00);
    trail1.setAlpha(0.9);
    const trail2 = this.add.rectangle(x, y + 4, 1, 2, 0xffff00);
    trail2.setAlpha(0.7);
    
    ship.add([trail1, trail2]);
    
    // Animate the trail
    this.tweens.add({
      targets: [trail1, trail2],
      alpha: { from: 0.9, to: 0.3 },
      y: '+=6',
      duration: 100,
      yoyo: true,
      repeat: -1
    });
  }
  
  drawClassicFighter(ship, primaryColor, secondaryColor) {
    // Enhanced classic fighter with glow effects
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    
    // Main ship body with gradient effect
    graphics.fillStyle(primaryColor, 1);
    graphics.beginPath();
    graphics.moveTo(-15, -12);
    graphics.lineTo(0, -20);
    graphics.lineTo(15, -12);
    graphics.lineTo(18, 8);
    graphics.lineTo(0, 14);
    graphics.lineTo(-18, 8);
    graphics.closePath();
    graphics.fillPath();
    graphics.lineStyle(2, secondaryColor, 1);
    graphics.strokePath();

    // Cockpit with enhanced glow
    graphics.fillStyle(0xffff00, 1);
    graphics.fillCircle(0, -14, 4);
    graphics.lineStyle(1, 0xffaa00, 1);
    graphics.strokeCircle(0, -14, 4);
    
    // Engine trails with glow
    graphics.fillStyle(0xff6600, 1);
    graphics.fillRect(-5, 10, 2, 6);
    graphics.fillRect(3, 10, 2, 6);
    
    // Add glow effect around engines
    graphics.lineStyle(1, 0xff4400, 0.8);
    graphics.strokeRect(-6, 9, 4, 8);
    graphics.strokeRect(2, 9, 4, 8);
    
    ship.add(graphics);
    
    // Add particle trail effect for engines
    const leftTrail = this.add.circle(-5, 16, 1.5, 0xff6600);
    leftTrail.setAlpha(0.7);
    const rightTrail = this.add.circle(5, 16, 1.5, 0xff6600);
    rightTrail.setAlpha(0.7);
    
    // Animate engine trails
    this.tweens.add({
      targets: [leftTrail, rightTrail],
      alpha: { from: 0.7, to: 0.2 },
      scale: { from: 1, to: 0.5 },
      y: '+=8',
      duration: 200,
      yoyo: true,
      repeat: -1
    });
    
    ship.add([leftTrail, rightTrail]);
  }
  
  drawPhantomRacer(ship, primaryColor, secondaryColor) {
    // Create graphics to draw the ship
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    
    graphics.fillStyle(0xff00ff, 1);
    graphics.beginPath();
    graphics.moveTo(-12, -14);
    graphics.lineTo(0, -20);
    graphics.lineTo(12, -14);
    graphics.lineTo(14, 6);
    graphics.lineTo(0, 12);
    graphics.lineTo(-14, 6);
    graphics.closePath();
    graphics.fillPath();
    graphics.lineStyle(2, 0xff88ff, 1);
    graphics.strokePath();

    graphics.fillStyle(0x00ffff, 1);
    graphics.fillCircle(0, -12, 3);
    graphics.fillStyle(0xff6600, 1);
    graphics.beginPath();
    graphics.moveTo(-6, 12);
    graphics.lineTo(6, 12);
    graphics.lineTo(3, 16);
    graphics.lineTo(-3, 16);
    graphics.closePath();
    graphics.fillPath();
    
    ship.add(graphics);
  }
  
  drawHeavyBomber(ship, primaryColor, secondaryColor) {
    // Create graphics to draw the ship
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    
    graphics.fillStyle(0xffaa00, 1);
    graphics.beginPath();
    graphics.moveTo(-14, -12);
    graphics.lineTo(0, -20);
    graphics.lineTo(14, -12);
    graphics.lineTo(16, 8);
    graphics.lineTo(0, 14);
    graphics.lineTo(-16, 8);
    graphics.closePath();
    graphics.fillPath();
    graphics.lineStyle(2, 0xffdd00, 1);
    graphics.strokePath();

    graphics.fillStyle(0xffff00, 1);
    graphics.fillCircle(0, -12, 4);
    graphics.fillStyle(0xff3333, 1);
    graphics.fillRect(-8, 4, 3, 6);
    graphics.fillRect(5, 4, 3, 6);
    graphics.fillStyle(0xff6600, 1);
    graphics.fillRect(-5, 10, 2, 5);
    graphics.fillRect(0, 10, 2, 5);
    graphics.fillRect(3, 10, 2, 5);
    
    ship.add(graphics);
  }
  
  drawQuantumShip(ship, primaryColor, secondaryColor) {
    // Create graphics to draw the ship
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    
    graphics.fillStyle(0x00ff88, 1);
    graphics.beginPath();
    graphics.moveTo(-12, -14);
    graphics.lineTo(0, -20);
    graphics.lineTo(12, -14);
    graphics.lineTo(14, 6);
    graphics.lineTo(0, 12);
    graphics.lineTo(-14, 6);
    graphics.closePath();
    graphics.fillPath();
    graphics.lineStyle(2, 0x00ffaa, 1);
    graphics.strokePath();

    graphics.lineStyle(1, 0x00ffaa, 0.4);
    graphics.strokeCircle(0, 0, 14);
    graphics.fillStyle(0x00ffff, 1);
    graphics.fillCircle(0, -10, 3);
    graphics.fillStyle(0xff6600, 1);
    graphics.beginPath();
    graphics.moveTo(-5, 12);
    graphics.lineTo(5, 12);
    graphics.lineTo(3, 16);
    graphics.lineTo(-3, 16);
    graphics.closePath();
    graphics.fillPath();
    
    ship.add(graphics);
  }
  
  createAdvancedRock(x, y, scale = 1.0) {
    const rock = this.add.container(x, y);

    // 8-bit pixel art rock design
    const rockPixels = [
      // Main rock body - irregular 8-bit shape
      { x: -12, y: -8, w: 8, h: 6, color: 0x8b6f47 },
      { x: -4, y: -12, w: 12, h: 4, color: 0x8b6f47 },
      { x: 8, y: -10, w: 6, h: 8, color: 0x8b6f47 },
      { x: 10, y: -2, w: 4, h: 10, color: 0x8b6f47 },
      { x: 2, y: 8, w: 10, h: 4, color: 0x8b6f47 },
      { x: -8, y: 6, w: 6, h: 6, color: 0x8b6f47 },
      { x: -14, y: 2, w: 4, h: 8, color: 0x8b6f47 },
      { x: -10, y: -2, w: 6, h: 4, color: 0x8b6f47 }
    ];

    // Scale the pixels
    const scaledPixels = rockPixels.map(pixel => ({
      x: pixel.x * scale,
      y: pixel.y * scale,
      w: pixel.w * scale,
      h: pixel.h * scale,
      color: pixel.color
    }));

    // Create pixel rectangles
    const rockBody = [];
    scaledPixels.forEach(pixel => {
      const rect = this.add.rectangle(pixel.x, pixel.y, pixel.w, pixel.h, pixel.color);
      rect.setStrokeStyle(1, 0x5c4c33);
      rockBody.push(rect);
    });

    // 8-bit highlight pixels
    const highlightPixels = [
      { x: -6 * scale, y: -10 * scale, w: 3 * scale, h: 2 * scale, color: 0xc9a876 },
      { x: 6 * scale, y: -6 * scale, w: 4 * scale, h: 2 * scale, color: 0xb8956a },
      { x: -8 * scale, y: 4 * scale, w: 2 * scale, h: 3 * scale, color: 0xc9a876 }
    ];

    const highlights = highlightPixels.map(pixel => {
      const rect = this.add.rectangle(pixel.x, pixel.y, pixel.w, pixel.h, pixel.color);
      rect.setAlpha(0.9);
      return rect;
    });

    // 8-bit shadow pixels
    const shadowPixels = [
      { x: -2 * scale, y: 10 * scale, w: 6 * scale, h: 2 * scale, color: 0x4a3928 },
      { x: 8 * scale, y: 8 * scale, w: 4 * scale, h: 3 * scale, color: 0x4a3928 }
    ];

    const shadows = shadowPixels.map(pixel => {
      const rect = this.add.rectangle(pixel.x, pixel.y, pixel.w, pixel.h, pixel.color);
      rect.setAlpha(0.7);
      return rect;
    });

    // Add glow effect for larger rocks
    let rockGlow = null;
    if (scale > 1.0) {
      rockGlow = this.add.circle(0, 0, 20 * scale, 0x8b6f47);
      rockGlow.setAlpha(0.15);
    }

    // 8-bit sparkle effects (pixel-style)
    const sparkles = [];
    if (scale > 0.9) {
      const sparklePositions = [
        { x: -14 * scale, y: -12 * scale },
        { x: 12 * scale, y: -8 * scale },
        { x: 16 * scale, y: 4 * scale },
        { x: -12 * scale, y: 12 * scale }
      ];

      sparklePositions.forEach(pos => {
        const sparkle = this.add.rectangle(pos.x, pos.y, 2, 2, 0xffffff);
        sparkle.setAlpha(0.8);
        sparkles.push(sparkle);

        // Animate sparkles with pixel-style flicker
        this.tweens.add({
          targets: sparkle,
          alpha: { from: 0.8, to: 0.3 },
          duration: 600 + Math.random() * 400,
          yoyo: true,
          repeat: -1,
          delay: Math.random() * 300
        });
      });
    }

    const elements = [...rockBody, ...highlights, ...shadows, ...sparkles];
    if (rockGlow) elements.unshift(rockGlow);

    // Create an inner artwork container so we can animate visuals without modifying the container's position
    const art = this.add.container(0, 0, elements);
    rock.add(art);
    rock.setDepth(5);
    rock.rotation = Phaser.Math.Between(0, Math.PI * 2);
    rock._pixelScale = scale; // Store scale for collision detection (avoid overwriting Phaser scale object)
    // Gentle rotation and bobbing for visual interest
    this.tweens.add({
      targets: art,
      angle: Phaser.Math.Between(-8, 8),
      duration: 1600 + Math.random() * 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this.tweens.add({
      targets: art,
      y: `+=${4 * scale}`,
      duration: 1200 + Math.random() * 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    return rock;
  }
  
  createAdvancedStar(x, y) {
    const star = this.add.container(x, y);
    
    const outerGlow = this.add.circle(0, 0, 18, 0xffff88);
    outerGlow.setAlpha(0.3);
    
    const points = [];
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 13 : 7;
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      points.push(radius * Math.cos(angle), radius * Math.sin(angle));
    }
    
    const starShape = this.add.polygon(0, 0, points, 0xffff00);
    starShape.setStrokeStyle(2, 0xffaa00);
    
    const innerGlow = this.add.circle(0, 0, 9, 0xffffff);
    innerGlow.setAlpha(0.4);
    
    star.add([outerGlow, starShape, innerGlow]);
    star.setDepth(5);
    return star;
  }
  
  createTreasure(x, y) {
    const treasure = this.add.container(x, y);
    treasure.isTreasure = true; // Mark as treasure for collision detection

    // 8-bit pixel art treasure chest
    const chestPixels = [
      // Chest base (bottom)
      { x: -10, y: 4, w: 20, h: 6, color: 0x8B4513 },
      // Chest body
      { x: -8, y: -2, w: 16, h: 8, color: 0xDAA520 },
      // Chest lid
      { x: -6, y: -8, w: 12, h: 4, color: 0xFFD700 },
      // Lock
      { x: -2, y: 0, w: 4, h: 4, color: 0xFFD700 },
      // Lock highlight
      { x: -1, y: 1, w: 2, h: 2, color: 0xFFFF00 }
    ];

    const chestElements = chestPixels.map(pixel => {
      const rect = this.add.rectangle(pixel.x, pixel.y, pixel.w, pixel.h, pixel.color);
      if (pixel.color === 0x8B4513) rect.setStrokeStyle(1, 0x654321);
      else if (pixel.color === 0xDAA520) rect.setStrokeStyle(1, 0xB8860B);
      else rect.setStrokeStyle(1, 0xFFED4E);
      return rect;
    });

    // 8-bit sparkle effects around chest
    const sparkles = [];
    const sparklePositions = [
      { x: -12, y: -10 }, { x: 12, y: -10 },
      { x: -14, y: 2 }, { x: 14, y: 2 },
      { x: 0, y: -12 }, { x: 0, y: 10 }
    ];

    sparklePositions.forEach(pos => {
      const sparkle = this.add.rectangle(pos.x, pos.y, 2, 2, 0xffffff);
      sparkle.setAlpha(0.9);
      sparkles.push(sparkle);

      // Twinkling animation
      this.tweens.add({
        targets: sparkle,
        alpha: { from: 0.9, to: 0.4 },
        duration: 800 + Math.random() * 400,
        yoyo: true,
        repeat: -1,
        delay: Math.random() * 500
      });
    });

    // Golden glow effect
    const glow = this.add.circle(0, 0, 18, 0xFFD700);
    glow.setAlpha(0.2);

    treasure.add([glow, ...chestElements, ...sparkles]);
    treasure.setDepth(5);
    return treasure;
  }
  
  createAdvancedPowerupItem(x, y, type) {
    const powerupItem = this.add.container(x, y);
    powerupItem.powerupType = type;
    let art = null; // inner art container for visuals (so parent y remains free for falling)

    if (type === 'shield') {
      // 8-bit shield design with clear "SHIELD" label
      const shieldPixels = [
        // Shield shape - more recognizable
        { x: -6, y: -12, w: 12, h: 4, color: 0x00AA00 }, // Top curve
        { x: -8, y: -8, w: 4, h: 12, color: 0x00AA00 }, // Left side
        { x: 4, y: -8, w: 4, h: 12, color: 0x00AA00 },  // Right side
        { x: -6, y: 4, w: 12, h: 4, color: 0x00AA00 },  // Bottom
        // Shield fill
        { x: -4, y: -10, w: 8, h: 2, color: 0x00FF00 },
        { x: -6, y: -6, w: 4, h: 8, color: 0x00FF00 },
        { x: 2, y: -6, w: 4, h: 8, color: 0x00FF00 },
        { x: -4, y: 2, w: 8, h: 2, color: 0x00FF00 },
        // Shield emblem - "S"
        { x: -2, y: -4, w: 4, h: 2, color: 0xFFFFFF }, // Top bar
        { x: -2, y: -2, w: 2, h: 2, color: 0xFFFFFF }, // Left top
        { x: 0, y: -2, w: 2, h: 4, color: 0xFFFFFF },  // Middle
        { x: -2, y: 2, w: 2, h: 2, color: 0xFFFFFF },  // Left bottom
        { x: 0, y: 4, w: 2, h: 2, color: 0xFFFFFF }    // Bottom bar
      ];

      const shieldElements = shieldPixels.map(pixel => {
        const rect = this.add.rectangle(pixel.x, pixel.y, pixel.w, pixel.h, pixel.color);
        rect.setStrokeStyle(1, pixel.color === 0xFFFFFF ? 0xCCCCCC : 0x008800);
        return rect;
      });

      // Clear "SHIELD" label
      const shieldLabel = this.add.text(0, 8, 'SHIELD', {
        fontSize: '6px',
        fill: '#00FF00',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 1
      });
      shieldLabel.setOrigin(0.5);

      // Green glow
      const glow = this.add.circle(0, 0, 14, 0x00FF00);
      glow.setAlpha(0.3);

      art = this.add.container(0, 0, [glow, ...shieldElements, shieldLabel]);
      powerupItem.add(art);
    } else if (type === 'guns') {
      // 8-bit gun design with clear weapon appearance and "GUNS" label
      const gunPixels = [
        // Gun barrel - more prominent
        { x: -2, y: -14, w: 4, h: 12, color: 0xFFAA00 }, // Main barrel
        { x: -4, y: -12, w: 2, h: 8, color: 0xFFAA00 },  // Left barrel
        { x: 2, y: -12, w: 2, h: 8, color: 0xFFAA00 },   // Right barrel
        // Gun body
        { x: -6, y: -2, w: 12, h: 8, color: 0xAA0000 },
        // Gun handle
        { x: -2, y: 6, w: 4, h: 6, color: 0x880000 },
        // Bullet indicators
        { x: -1, y: -16, w: 2, h: 2, color: 0xFFFF00 },
        { x: -1, y: -18, w: 2, h: 2, color: 0xFFFF00 },
        // "G" letter
        { x: -2, y: 0, w: 4, h: 2, color: 0xFFFFFF }, // Top bar
        { x: -2, y: 0, w: 2, h: 6, color: 0xFFFFFF }, // Left side
        { x: 0, y: 2, w: 2, h: 4, color: 0xFFFFFF },  // Bottom curve
        { x: -2, y: 4, w: 4, h: 2, color: 0xFFFFFF }  // Bottom bar
      ];

      const gunElements = gunPixels.map(pixel => {
        const rect = this.add.rectangle(pixel.x, pixel.y, pixel.w, pixel.h, pixel.color);
        rect.setStrokeStyle(1, pixel.color === 0xFFFFFF ? 0xCCCCCC : (pixel.color === 0xFFAA00 ? 0xCC8800 : 0x880000));
        return rect;
      });

      // Clear "GUNS" label
      const gunsLabel = this.add.text(0, 12, 'GUNS', {
        fontSize: '6px',
        fill: '#FF0000',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 1
      });
      gunsLabel.setOrigin(0.5);

      // Red glow
      const glow = this.add.circle(0, 0, 16, 0xFF0000);
      glow.setAlpha(0.3);

      art = this.add.container(0, 0, [glow, ...gunElements, gunsLabel]);
      powerupItem.add(art);
    } else if (type === 'multiplier') {
      // 8-bit star design with clearer "2X" emphasis
      const starPixels = [
        // Star shape - more defined
        { x: 0, y: -14, w: 2, h: 4, color: 0xFF00FF },   // Top point
        { x: -4, y: -10, w: 4, h: 2, color: 0xFF00FF },  // Upper left
        { x: 0, y: -10, w: 4, h: 2, color: 0xFF00FF },   // Upper right
        { x: -8, y: -4, w: 2, h: 4, color: 0xFF00FF },   // Left point
        { x: -2, y: -4, w: 2, h: 4, color: 0xFF00FF },   // Inner left
        { x: 2, y: -4, w: 2, h: 4, color: 0xFF00FF },    // Inner right
        { x: 6, y: -4, w: 2, h: 4, color: 0xFF00FF },    // Right point
        { x: -4, y: 0, w: 4, h: 2, color: 0xFF00FF },    // Lower left
        { x: 0, y: 0, w: 4, h: 2, color: 0xFF00FF },     // Lower right
        { x: 0, y: 6, w: 2, h: 4, color: 0xFF00FF },     // Bottom point
        // Star center - brighter
        { x: -2, y: -2, w: 4, h: 4, color: 0xFFFFFF }
      ];

      const starElements = starPixels.map(pixel => {
        const rect = this.add.rectangle(pixel.x, pixel.y, pixel.w, pixel.h, pixel.color);
        rect.setStrokeStyle(1, pixel.color === 0xFFFFFF ? 0xCCCCCC : 0xAA00AA);
        return rect;
      });

      // Large, clear "2X" text
      const multiplierText = this.add.text(0, 0, '2X', {
        fontSize: '12px',
        fill: '#FFFF00',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 2
      });
      multiplierText.setOrigin(0.5);

      // "SCORE" label
      const scoreLabel = this.add.text(0, 10, 'SCORE', {
        fontSize: '6px',
        fill: '#FF00FF',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 1
      });
      scoreLabel.setOrigin(0.5);

      // Purple glow
      const glow = this.add.circle(0, 0, 16, 0xFF00FF);
      glow.setAlpha(0.3);

      // 8-bit sparkles
      const sparkles = [];
      const sparklePositions = [
        { x: -12, y: -14 }, { x: 12, y: -14 },
        { x: -16, y: 0 }, { x: 16, y: 0 },
        { x: 0, y: 14 }
      ];

      sparklePositions.forEach(pos => {
        const sparkle = this.add.rectangle(pos.x, pos.y, 2, 2, 0xffffff);
        sparkle.setAlpha(0.8);
        sparkles.push(sparkle);

        this.tweens.add({
          targets: sparkle,
          alpha: { from: 0.8, to: 0.3 },
          duration: 600 + Math.random() * 300,
          yoyo: true,
          repeat: -1,
          delay: Math.random() * 400
        });
      });

      art = this.add.container(0, 0, [glow, ...starElements, multiplierText, scoreLabel, ...sparkles]);
      powerupItem.add(art);
    }

    powerupItem.setDepth(5);
    // Floating/bobbing and slight rotation
    if (art) {
      this.tweens.add({
        targets: art,
        y: '+=6',
        duration: 900 + Math.random() * 600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
      this.tweens.add({
        targets: art,
        angle: Phaser.Math.Between(-6, 6),
        duration: 1400 + Math.random() * 600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
    return powerupItem;
  }

  activatePowerup(type) {
    // Show HUD icon and pickup effect
    if (type === 'shield') {
      this.powerups.shield = true;
      // Apply shield upgrade: each level adds 2 seconds (2000ms)
      this.powerups.shieldDuration = 10000 + (this.upgrades.shield * 2000);
      this.showPowerupMessage('SHIELD ACTIVATED!', '#00ff00');
      this.showPowerupIcon('shield');
      this.spawnPickupParticles(this.player.x, this.player.y - 20, 'shield');
    } else if (type === 'guns') {
      this.powerups.guns = true;
      this.powerups.gunsDuration = 8000;
      this.showPowerupMessage('GUNS ACTIVATED!', '#ff0000');
      this.showPowerupIcon('guns');
      this.spawnPickupParticles(this.player.x, this.player.y - 20, 'guns');
    } else if (type === 'multiplier') {
      this.powerups.multiplier = true;
      this.powerups.multiplierDuration = 10000;
      this.showPowerupMessage('SCORE MULTIPLIER 2X!', '#ffff00');
      this.showPowerupIcon('mult');
      this.spawnPickupParticles(this.player.x, this.player.y - 20, 'mult');
    }
  }
  
  addScore(points) {
    if (this.powerups.multiplier) {
      points *= 2;
    }
    this.score += points;
    this.scoreText.setText('Score: ' + this.score);
  }

  showPowerupIcon(type) {
    if (!this._powerupIconRefs) return;
    const { shieldIcon, gunsIcon, multIcon } = this._powerupIconRefs;
    if (type === 'shield') shieldIcon.setVisible(true);
    if (type === 'guns') gunsIcon.setVisible(true);
    if (type === 'mult') multIcon.setVisible(true);
    // Simple pop animation for the icon to indicate activation
    try {
      const icon = type === 'shield' ? shieldIcon : (type === 'guns' ? gunsIcon : multIcon);
      this.tweens.add({
        targets: icon,
        scale: { from: 0.8, to: 1.25 },
        duration: 220,
        yoyo: true,
        ease: 'Sine.easeOut'
      });
    } catch (err) {
      // ignore tween errors in rare cases
    }
  }

  spawnPickupParticles(x, y, type) {
    let particles = null;
    if (type === 'shield') particles = this.particlesShield;
    else if (type === 'guns') particles = this.particlesGuns;
    else if (type === 'mult') particles = this.particlesMult;
    if (!particles) return;
    // A quick burst of particles
    const count = 8 + Math.floor(Math.random() * 8);
    // Use the emitter API if available; if not (Phaser versions where
    // createEmitter removed or the object isn't a manager), fall back to
    // a lightweight tween-based particle burst using images.
    try {
      // Prefer using pre-created emitter if available
      if (type === 'shield' && this._emitterShield) {
        this._emitterShield.explode(count, x, y);
        return;
      }
      if (type === 'guns' && this._emitterGuns) {
        this._emitterGuns.explode(count, x, y);
        return;
      }
      if (type === 'mult' && this._emitterMult) {
        this._emitterMult.explode(count, x, y);
        return;
      }
      if (typeof particles.createEmitter === 'function') {
        particles.createEmitter({
          speed: { min: 60, max: 140 },
          angle: { min: 0, max: 360 },
          lifespan: 500 + Math.random() * 400,
          gravityY: 200,
          scale: { start: 1, end: 0.25 },
          quantity: count,
          radial: true
        }).explode(count, x, y);
        return;
      }
    } catch (err) {
      // If createEmitter throws (some Phaser builds warn/remove it), fall back
    }

    // Fallback: manually spawn small images and tween them outwards
    const textureKey = type === 'shield' ? 'particle-shield' : (type === 'guns' ? 'particle-guns' : 'particle-mult');
    for (let i = 0; i < count; i++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const speed = Phaser.Math.Between(60, 140);
      const targetX = x + Math.cos(angle) * speed;
      const targetY = y + Math.sin(angle) * speed + Phaser.Math.Between(10, 80);
      const p = this.add.image(x, y, textureKey).setDepth(24).setScale(1);
      const dur = Phaser.Math.Between(420, 800);
      this.tweens.add({
        targets: p,
        x: targetX,
        y: targetY,
        alpha: { from: 1, to: 0 },
        scale: { from: 1, to: 0.25 },
        duration: dur,
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy()
      });
    }
  }

  updatePowerups(delta) {
    if (this.powerups.shield) {
      this.powerups.shieldDuration -= delta;
      if (this.powerups.shieldDuration <= 0) {
        this.powerups.shield = false;
      }
    }

    if (this.powerups.guns) {
      this.powerups.gunsDuration -= delta;
      if (this.powerups.gunsDuration <= 0) {
        this.powerups.guns = false;
      }
    }

    if (this.powerups.multiplier) {
      this.powerups.multiplierDuration -= delta;
      if (this.powerups.multiplierDuration <= 0) {
        this.powerups.multiplier = false;
      }
    }

    // Update HUD icons timers
    if (this._powerupIconRefs) {
      const { shieldTimer, gunsTimer, multTimer, shieldIcon, gunsIcon, multIcon } = this._powerupIconRefs;
      if (this.powerups.shield) {
        shieldIcon.setVisible(true);
        shieldTimer.setText(Math.ceil(this.powerups.shieldDuration / 1000) + 's');
        shieldTimer.setVisible(true);
        // Pulse the background
        if (!this._powerupIconRefs.shieldTween) {
          this._powerupIconRefs.shieldTween = this.tweens.add({
            targets: this._powerupIconRefs.shieldIconBg,
            alpha: { from: 0.12, to: 0.35 },
            duration: 600,
            yoyo: true,
            repeat: -1
          });
        }
      } else {
        shieldIcon.setVisible(false);
        shieldTimer.setText('');
        shieldTimer.setVisible(false);
        if (this._powerupIconRefs.shieldTween) {
          this.tweens.killTweensOf(this._powerupIconRefs.shieldIconBg);
          delete this._powerupIconRefs.shieldTween;
          this._powerupIconRefs.shieldIconBg.setAlpha(0.15);
        }
      }
      if (this.powerups.guns) {
        gunsIcon.setVisible(true);
        gunsTimer.setText(Math.ceil(this.powerups.gunsDuration / 1000) + 's');
        gunsTimer.setVisible(true);
        if (!this._powerupIconRefs.gunsTween) {
          this._powerupIconRefs.gunsTween = this.tweens.add({
            targets: this._powerupIconRefs.gunsIconBg,
            alpha: { from: 0.12, to: 0.35 },
            duration: 600,
            yoyo: true,
            repeat: -1
          });
        }
      } else {
        gunsIcon.setVisible(false);
        gunsTimer.setText('');
        gunsTimer.setVisible(false);
        if (this._powerupIconRefs.gunsTween) {
          this.tweens.killTweensOf(this._powerupIconRefs.gunsIconBg);
          delete this._powerupIconRefs.gunsTween;
          this._powerupIconRefs.gunsIconBg.setAlpha(0.12);
        }
      }
      if (this.powerups.multiplier) {
        multIcon.setVisible(true);
        multTimer.setText(Math.ceil(this.powerups.multiplierDuration / 1000) + 's');
        multTimer.setVisible(true);
        if (!this._powerupIconRefs.multTween) {
          this._powerupIconRefs.multTween = this.tweens.add({
            targets: this._powerupIconRefs.multIconBg,
            alpha: { from: 0.12, to: 0.35 },
            duration: 600,
            yoyo: true,
            repeat: -1
          });
        }
      } else {
        multIcon.setVisible(false);
        multTimer.setText('');
        multTimer.setVisible(false);
        if (this._powerupIconRefs.multTween) {
          this.tweens.killTweensOf(this._powerupIconRefs.multIconBg);
          delete this._powerupIconRefs.multTween;
          this._powerupIconRefs.multIconBg.setAlpha(0.12);
        }
      }
    }
    
    let powerupDisplay = '';
    if (this.powerups.shield) {
      powerupDisplay += 'Shield: ' + Math.ceil(this.powerups.shieldDuration / 1000) + 's ';
    }
    if (this.powerups.guns) {
      powerupDisplay += 'Guns: ' + Math.ceil(this.powerups.gunsDuration / 1000) + 's ';
    }
    if (this.powerups.multiplier) {
      powerupDisplay += '2x: ' + Math.ceil(this.powerups.multiplierDuration / 1000) + 's ';
    }
    this.powerupText.setText(powerupDisplay);
  }

  updateBackgroundColor() {
    // Change background color and music based on score milestones
    const score = this.score;
    let bgColor = 0x0a0e27; // Default dark blue
    let melodyType = 'darkSpace';

    if (score >= 5000) {
      // Very high score - bright blue to white transition
      const intensity = Math.min((score - 5000) / 5000, 1);
      const r = Math.floor(0x0a + intensity * (0xff - 0x0a));
      const g = Math.floor(0x0e + intensity * (0xff - 0x0e));
      const b = Math.floor(0x27 + intensity * (0xff - 0x27));
      bgColor = (r << 16) | (g << 8) | b;
      melodyType = 'whiteStar';
    } else if (score >= 3000) {
      // High score - blue to cyan
      const intensity = (score - 3000) / 2000;
      const r = Math.floor(0x0a + intensity * (0x00 - 0x0a));
      const g = Math.floor(0x0e + intensity * (0x88 - 0x0e));
      const b = Math.floor(0x27 + intensity * (0xff - 0x27));
      bgColor = (r << 16) | (g << 8) | b;
      melodyType = 'brightCosmic';
    } else if (score >= 1000) {
      // Medium score - dark blue to blue
      const intensity = (score - 1000) / 2000;
      const r = Math.floor(0x0a + intensity * (0x1a - 0x0a));
      const g = Math.floor(0x0e + intensity * (0x2e - 0x0e));
      const b = Math.floor(0x27 + intensity * (0x4e - 0x27));
      bgColor = (r << 16) | (g << 8) | b;
      melodyType = 'blueNebula';
    }

    this.cameras.main.setBackgroundColor(bgColor);
    
    // Switch music theme based on background
    if (this.musicEnabled && this.music) {
      this.music.switchMelody(melodyType);
    }
    
    // Update starfield colors to match background
    this.updateStarfield(bgColor);
  }
  
  showPowerupMessage(text, color) {
    const msg = this.add.text(this.gameWidth / 2, this.gameHeight / 2 - 100, text, {
      fontSize: '32px',
      fill: color,
      fontStyle: 'bold'
    });
    msg.setOrigin(0.5);
    msg.setDepth(25);
    
    this.tweens.add({
      targets: msg,
      alpha: 0,
      duration: 1500,
      ease: 'Linear',
      onComplete: () => msg.destroy()
    });
  }
  
  fireGun() {
    const bulletX = this.player.x;
    const bulletY = this.player.y - 35;
    
    // Enhanced bullet with glow effect
    const bullet = this.add.container(bulletX, bulletY);
    
    // Outer energy field
    const outerField = this.add.circle(0, 0, 8, 0x00ffff);
    outerField.setAlpha(0.3);
    
    // Main bullet body
    const bulletBody = this.add.rectangle(0, 0, 4, 12, 0xffff00);
    bulletBody.setStrokeStyle(1, 0xffaa00);
    
    // Bullet glow
    const bulletGlow = this.add.rectangle(0, 0, 6, 16, 0xffffff);
    bulletGlow.setAlpha(0.4);
    
    // Energy trail particles
    const trail1 = this.add.circle(0, 8, 1, 0xffaa00);
    trail1.setAlpha(0.8);
    const trail2 = this.add.circle(0, 12, 0.8, 0xffffff);
    trail2.setAlpha(0.6);
    
    // Additional spark effects
    const spark1 = this.add.circle(-2, -4, 0.5, 0xffffff);
    spark1.setAlpha(0.9);
    const spark2 = this.add.circle(2, -4, 0.5, 0xffffff);
    spark2.setAlpha(0.9);
    
    bullet.add([outerField, bulletGlow, bulletBody, trail1, trail2, spark1, spark2]);
    bullet.setDepth(8);
    this.bullets.push(bullet);
    
    // Animate the energy trails and sparks
    this.tweens.add({
      targets: [trail1, trail2],
      alpha: 0,
      y: '+=4',
      duration: 150,
      repeat: -1
    });
    
    this.tweens.add({
      targets: [spark1, spark2],
      alpha: { from: 0.9, to: 0.3 },
      scale: { from: 1, to: 1.5 },
      duration: 200,
      yoyo: true,
      repeat: -1
    });
    
    // Play gunshot sound
    if (this.musicEnabled) {
      this.music.playGunshot();
    }
  }

  checkCollision(obj1, obj2, customDistance = null) {
    const dx = obj1.x - obj2.x;
    const dy = obj1.y - obj2.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const minDistance = customDistance || 35;
    return distance < minDistance;
  }

  endGame() {
    this.gameActive = false;
    this.music.stop();
    this.gameOverText.setText(`GAME OVER`);
    this.restartText.setText(`Score: ${this.score}`);
    this.gameOverText.setVisible(true);
    this.restartText.setVisible(true);
    
    this.saveScore(this.score);
    this.cameras.main.setAlpha(0.7);
    
    // Add coins based on score (1 coin per 100 points)
    const coinsEarned = Math.floor(this.score / 100);
    this.addCoins(coinsEarned);
    
    // Create menu button
    const menuBtn = this.add.rectangle(this.gameWidth / 2, this.gameHeight / 2 + 80, 200, 50, 0x00ff88);
    menuBtn.setInteractive({ useHandCursor: true });
    menuBtn.setDepth(35);

    const menuText = this.add.text(this.gameWidth / 2, this.gameHeight / 2 + 80, 'BACK TO MENU', {
      fontSize: '20px',
      fill: '#000000',
      fontStyle: 'bold'
    });
    menuText.setOrigin(0.5);
    menuText.setDepth(35);
    menuText.setInteractive({ useHandCursor: true });

    const handleMenuClick = () => {
      this.cameras.main.setAlpha(1);
      this.scene.stop();
      this.scene.start('MenuScene');
    };

    menuBtn.on('pointerdown', handleMenuClick);
    menuText.on('pointerdown', handleMenuClick);
    
    // Also allow SPACE key
    this.input.keyboard.once('keydown-SPACE', handleMenuClick);
  }

  createStarfield() {
    // Dynamic multi-layer starfield
    this.stars = [];
    const layers = [ { count: 70, speed: 20, size: 1 }, { count: 40, speed: 50, size: 2 }, { count: 10, speed: 90, size: 3 } ];
    layers.forEach(layer => {
      for (let i = 0; i < layer.count; i++) {
        const x = Phaser.Math.Between(0, this.gameWidth);
        const y = Phaser.Math.Between(0, this.gameHeight);
        const star = this.add.circle(x, y, layer.size, 0xffffff);
        star.setDepth(0);
        star.setAlpha(0.6 + Math.random() * 0.4);
        star.originalAlpha = star.alpha;
        star.speed = layer.speed;
        this.stars.push(star);
      }
    });
  }
  
  updateStarfield(bgColor) {
    if (!this.stars) return;
    
    // Extract RGB components from background color
    const r = (bgColor >> 16) & 0xff;
    const g = (bgColor >> 8) & 0xff;
    const b = bgColor & 0xff;
    
    // Calculate brightness (0-1 scale)
    const brightness = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    
    // Adjust star colors and twinkling based on background brightness
    this.stars.forEach(star => {
      // Stars become more visible in darker backgrounds
      const targetAlpha = star.originalAlpha * (1 - brightness * 0.7);
      // Twinkle
      const twinkleSpeed = 0.5 + brightness * 2;
      const twinkleAmount = brightness * 0.3;
      const twinkle = Math.sin(this.game.getTime() * twinkleSpeed * 0.001 + star.x);
      star.setAlpha(Phaser.Math.Clamp(targetAlpha + twinkle * twinkleAmount, 0.2, 1));

      // Move star for parallax effect
      const dt = this.game.loop.delta; // ms
      star.y += (star.speed * dt) / 1000;
      if (star.y > this.gameHeight + 10) {
        star.y = -10;
        star.x = Phaser.Math.Between(0, this.gameWidth);
      }
    });
  }
  
  updateShieldVisual() {
    this.shieldGraphic.clear();
    if (this.powerups.shield) {
      this.shieldGraphic.setVisible(true);
      const time = this.game.getTime();
      const shieldRadius = 50 + Math.sin(time / 300) * 5; // Pulsing size
      const shieldAlpha = 0.7 + Math.sin(time / 200) * 0.2;
      
      // Outer energy field
      this.shieldGraphic.fillStyle(0x00ff88, shieldAlpha * 0.2);
      this.shieldGraphic.fillCircle(this.player.x, this.player.y, shieldRadius + 10);
      
      // Main shield bubble
      this.shieldGraphic.fillStyle(0x00ff00, shieldAlpha * 0.3);
      this.shieldGraphic.fillCircle(this.player.x, this.player.y, shieldRadius);
      
      // Energy rings with different colors
      const ringColors = [0x00ff00, 0x88ff00, 0xffff00, 0xff8800];
      const rings = 4;
      for (let i = 1; i <= rings; i++) {
        const ringRadius = shieldRadius * (i / rings);
        const ringAlpha = shieldAlpha * (1 - i / rings) * 0.8;
        const color = ringColors[i - 1] || 0x00ff00;
        this.shieldGraphic.lineStyle(2 + i, color, ringAlpha);
        this.shieldGraphic.strokeCircle(this.player.x, this.player.y, ringRadius);
      }
      
      // Add hexagonal energy pattern
      const hexRadius = shieldRadius * 0.8;
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const x1 = this.player.x + Math.cos(angle) * hexRadius;
        const y1 = this.player.y + Math.sin(angle) * hexRadius;
        const nextAngle = ((i + 1) / 6) * Math.PI * 2;
        const x2 = this.player.x + Math.cos(nextAngle) * hexRadius;
        const y2 = this.player.y + Math.sin(nextAngle) * hexRadius;
        
        this.shieldGraphic.lineStyle(1, 0xffffff, shieldAlpha * 0.5);
        this.shieldGraphic.lineBetween(x1, y1, x2, y2);
      }
      
      // Add energy particles orbiting the shield
      if (time % 100 < 10) { // Every 100ms, add particles
        for (let i = 0; i < 3; i++) {
          const angle = Math.random() * Math.PI * 2;
          const distance = shieldRadius + Math.random() * 15;
          const particleX = this.player.x + Math.cos(angle) * distance;
          const particleY = this.player.y + Math.sin(angle) * distance;
          
          const particle = this.add.circle(particleX, particleY, 1.5, 0x00ff88);
          particle.setDepth(9);
          
          this.tweens.add({
            targets: particle,
            x: this.player.x,
            y: this.player.y,
            alpha: 0,
            scale: 0.5,
            duration: 300,
            ease: 'Quad.In',
            onComplete: () => particle.destroy()
          });
        }
      }
    } else {
      this.shieldGraphic.setVisible(false);
    }
  }
  
  spawnEnemySpaceship() {
    const x = Phaser.Math.Between(50, this.gameWidth - 50);
    
    // Progressive difficulty: introduce alien enemies at higher scores
    let isAlien = false;
    if (this.score >= 1500) {
      isAlien = Phaser.Math.Between(0, 100) < 30; // 30% chance for alien at high scores
    }
    
    if (isAlien) {
      const enemy = this.createAlienEnemy(x, -50);
      this.enemies.push(enemy);
    } else {
      const designIndex = Phaser.Math.Between(0, 2);
      const enemy = this.createEnemySpaceship(x, -50, designIndex);
      this.enemies.push(enemy);
    }
  }
  
  createEnemySpaceship(x, y, designIndex = 0) {
    const enemy = this.add.container(x, y);
    enemy.designIndex = designIndex; // Store design for bullet positioning
    
    // 8-bit style enemy ships with pixel-perfect design
    if (designIndex === 0) {
      this.create8BitFighter(enemy);
    } else if (designIndex === 1) {
      this.create8BitBomber(enemy);
    } else {
      this.create8BitInterceptor(enemy);
    }
    
    enemy.setDepth(8);
    return enemy;
  }
  
  create8BitFighter(enemy) {
    // 8-bit Fighter: Classic red enemy ship
    // Main body (16x12 pixels)
    const body = this.add.rectangle(0, 0, 16, 12, 0xdc143c); // Crimson red
    body.setStrokeStyle(1, 0x8b0000); // Dark red outline
    
    // Wings (8x6 pixels each)
    const leftWing = this.add.rectangle(-12, -2, 8, 6, 0xb22222); // Firebrick
    const rightWing = this.add.rectangle(12, -2, 8, 6, 0xb22222);
    
    // Cockpit (4x4 pixels)
    const cockpit = this.add.rectangle(0, -4, 4, 4, 0xff4500); // Orange red
    
    // Engine exhaust (2x4 pixels)
    const leftEngine = this.add.rectangle(-6, 8, 2, 4, 0xff6347); // Tomato
    const rightEngine = this.add.rectangle(6, 8, 2, 4, 0xff6347);
    
    // Add subtle glow effect
    const glow = this.add.rectangle(0, 0, 20, 16, 0xdc143c);
    glow.setAlpha(0.2);
    
    enemy.add([glow, body, leftWing, rightWing, cockpit, leftEngine, rightEngine]);
    
    // Add engine particle effect
    this.add8BitEngineTrail(enemy, -6, 8);
    this.add8BitEngineTrail(enemy, 6, 8);
  }
  
  create8BitBomber(enemy) {
    // 8-bit Bomber: Green heavy bomber
    // Main body (20x14 pixels)
    const body = this.add.rectangle(0, 0, 20, 14, 0x228b22); // Forest green
    body.setStrokeStyle(1, 0x006400); // Dark green outline
    
    // Bomb bay (8x6 pixels)
    const bombBay = this.add.rectangle(0, 6, 8, 6, 0x32cd32); // Lime green
    
    // Wings (12x8 pixels each)
    const leftWing = this.add.rectangle(-16, 0, 12, 8, 0x006400); // Dark green
    const rightWing = this.add.rectangle(16, 0, 12, 8, 0x006400);
    
    // Engines (3x6 pixels each)
    const leftEngine = this.add.rectangle(-10, 10, 3, 6, 0xffa500); // Orange
    const rightEngine = this.add.rectangle(10, 10, 3, 6, 0xffa500);
    
    // Add glow
    const glow = this.add.rectangle(0, 0, 24, 18, 0x228b22);
    glow.setAlpha(0.15);
    
    enemy.add([glow, body, bombBay, leftWing, rightWing, leftEngine, rightEngine]);
    
    // Add engine trails
    this.add8BitEngineTrail(enemy, -10, 10);
    this.add8BitEngineTrail(enemy, 10, 10);
  }
  
  create8BitInterceptor(enemy) {
    // 8-bit Interceptor: Blue fast interceptor
    // Sleek body (18x10 pixels)
    const body = this.add.rectangle(0, 0, 18, 10, 0x4169e1); // Royal blue
    body.setStrokeStyle(1, 0x000080); // Navy outline
    
    // Nose cone (6x4 pixels)
    const nose = this.add.rectangle(0, -6, 6, 4, 0x87ceeb); // Sky blue
    
    // Stabilizers (4x8 pixels each)
    const leftStab = this.add.rectangle(-11, 2, 4, 8, 0x4682b4); // Steel blue
    const rightStab = this.add.rectangle(11, 2, 4, 8, 0x4682b4);
    
    // Engine (4x6 pixels)
    const engine = this.add.rectangle(0, 8, 4, 6, 0xffd700); // Gold
    
    // Add glow
    const glow = this.add.rectangle(0, 0, 22, 14, 0x4169e1);
    glow.setAlpha(0.2);
    
    enemy.add([glow, body, nose, leftStab, rightStab, engine]);
    
    // Add engine trail
    this.add8BitEngineTrail(enemy, 0, 8);
  }
  
  add8BitEngineTrail(enemy, x, y) {
    // Create pixelated engine trail effect
    const trail1 = this.add.rectangle(x, y + 3, 1, 2, 0xff4500);
    trail1.setAlpha(0.8);
    const trail2 = this.add.rectangle(x, y + 5, 1, 1, 0xff6347);
    trail2.setAlpha(0.6);
    
    enemy.add([trail1, trail2]);
    
    // Animate the trail
    this.tweens.add({
      targets: [trail1, trail2],
      alpha: { from: 0.8, to: 0.2 },
      y: '+=4',
      duration: 120,
      yoyo: true,
      repeat: -1
    });
  }
  
  createAlienEnemy(x, y) {
    const enemy = this.add.container(x, y);
    enemy.isAlien = true; // Mark as alien for special behavior
    
    // 8-bit style alien ship - purple organic design
    // Main body (14x12 pixels)
    const body = this.add.rectangle(0, 0, 14, 12, 0x8a2be2); // Blue violet
    body.setStrokeStyle(1, 0x4b0082); // Indigo outline
    
    // Tentacle arms (6x8 pixels each)
    const leftTentacle = this.add.rectangle(-10, 4, 6, 8, 0x9370db); // Medium purple
    const rightTentacle = this.add.rectangle(10, 4, 6, 8, 0x9370db);
    
    // Eyes (2x2 pixels each)
    const leftEye = this.add.rectangle(-4, -2, 2, 2, 0xff00ff); // Magenta
    const rightEye = this.add.rectangle(4, -2, 2, 2, 0xff00ff);
    
    // Central core (4x4 pixels)
    const core = this.add.rectangle(0, 2, 4, 4, 0xda70d6); // Orchid
    
    // Energy tendrils (2x6 pixels)
    const tendril1 = this.add.rectangle(-6, -6, 2, 6, 0xba55d3); // Medium orchid
    const tendril2 = this.add.rectangle(6, -6, 2, 6, 0xba55d3);
    
    // Add glow effect
    const glow = this.add.rectangle(0, 0, 18, 16, 0x8a2be2);
    glow.setAlpha(0.15);
    
    enemy.add([glow, body, leftTentacle, rightTentacle, leftEye, rightEye, core, tendril1, tendril2]);
    
    // Add random movement properties
    enemy.moveDirection = Phaser.Math.Between(-1, 1); // -1 left, 0 straight, 1 right
    enemy.moveSpeed = Phaser.Math.Between(50, 100); // Random horizontal speed
    
    enemy.setDepth(8);
    return enemy;
  }
  
  enemyShoot(enemy) {
    // Calculate bullet position based on enemy type and design
    let bulletOffset = 25; // Default vertical offset - slightly below ship bottom
    let bulletXOffset = 0; // Default horizontal offset - centered
    
    if (enemy.isAlien) {
      // Alien ships extend to y=15, bullets should come from slightly below
      bulletOffset = 20;
    } else {
      // Regular enemy ships - different offsets based on design
      if (enemy.designIndex === 0) {
        bulletOffset = 25; // Design 0: body extends to y=20, bullet at y=25
      } else if (enemy.designIndex === 1) {
        bulletOffset = 27; // Design 1: weapon at y=22, bullet at y=27
      } else if (enemy.designIndex === 2) {
        bulletOffset = 23; // Design 2: body extends to y=18, bullet at y=23
      }
    }
    
    const bulletX = enemy.x + bulletXOffset;
    const bulletY = enemy.y + bulletOffset;
    
    // Enhanced enemy bullet with plasma effect
    const bullet = this.add.container(bulletX, bulletY);
    
    // Main bullet body
    const bulletBody = this.add.rectangle(0, 0, 4, 12, 0xff3333);
    bulletBody.setStrokeStyle(1, 0xff0000);
    
    // Plasma glow
    const bulletGlow = this.add.rectangle(0, 0, 6, 16, 0xff6666);
    bulletGlow.setAlpha(0.5);
    
    // Energy particles
    const particle1 = this.add.circle(-2, -6, 1, 0xff0000);
    particle1.setAlpha(0.7);
    const particle2 = this.add.circle(2, -6, 1, 0xff0000);
    particle2.setAlpha(0.7);
    
    bullet.add([bulletGlow, bulletBody, particle1, particle2]);
    bullet.setDepth(8);
    
    // Track enemy bullets
    this.enemyBullets.push(bullet);
    
    // Animate plasma particles
    this.tweens.add({
      targets: [particle1, particle2],
      alpha: { from: 0.7, to: 0.2 },
      scale: { from: 1, to: 1.5 },
      duration: 200,
      yoyo: true,
      repeat: -1
    });
  }
  
  destroyWithEffect(obj) {
    // Enhanced explosion with multiple particle types
    const explosionColors = [0xffaa00, 0xff6600, 0xffffff, 0xff0088, 0x88ff00];
    
    for (let i = 0; i < 8; i++) {
      // Main explosion particles
      const particle = this.add.circle(obj.x, obj.y, 4 + Math.random() * 3, Phaser.Utils.Array.GetRandom(explosionColors));
      particle.setDepth(8);
      
      const angle = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const velocity = 120 + Math.random() * 80;
      const velocityX = Math.cos(angle) * velocity;
      const velocityY = Math.sin(angle) * velocity;
      
      this.tweens.add({
        targets: particle,
        x: obj.x + velocityX,
        y: obj.y + velocityY,
        alpha: 0,
        scale: 0.2,
        duration: 800 + Math.random() * 400,
        ease: 'Cubic.Out',
        onComplete: () => particle.destroy()
      });
    }
    
    // Additional spark particles
    for (let i = 0; i < 5; i++) {
      const spark = this.add.rectangle(obj.x, obj.y, 2, 8 + Math.random() * 4, 0xffffff);
      spark.setDepth(8);
      
      const angle = Math.random() * Math.PI * 2;
      const distance = 30 + Math.random() * 40;
      
      this.tweens.add({
        targets: spark,
        x: obj.x + Math.cos(angle) * distance,
        y: obj.y + Math.sin(angle) * distance,
        alpha: 0,
        rotation: Math.random() * Math.PI * 4,
        duration: 600 + Math.random() * 300,
        ease: 'Quad.Out',
        onComplete: () => spark.destroy()
      });
    }
    
    // Destroy the actual object
    if (obj && obj.destroy) {
      obj.destroy();
    }
  }
  
  saveScore(score) {
    const scores = JSON.parse(localStorage.getItem('cosmicRunnerHighScores')) || [];
    scores.push(score);
    localStorage.setItem('cosmicRunnerHighScores', JSON.stringify(scores));
  }
  
  getUnlockedShips() {
    const stored = localStorage.getItem('cosmicRunnerUnlockedShips');
    return stored ? JSON.parse(stored) : [true, false, false, false];
  }
  
  addCoins(amount) {
    const currentCoins = this.getPlayerCoins();
    const newCoins = currentCoins + amount;
    localStorage.setItem('cosmicRunnerCoins', newCoins.toString());
  }
  
  getPlayerCoins() {
    return parseInt(localStorage.getItem('cosmicRunnerCoins')) || 0;
  }
  
  getPlayerShields() {
    return parseInt(localStorage.getItem('cosmicRunnerPlayerShields')) || 0;
  }
  
  initializeStartingCoins() {
    const hasVisitedBefore = localStorage.getItem('cosmicRunnerVisited') === 'true';
    if (!hasVisitedBefore) {
      // First time player - give 500 starting coins
      localStorage.setItem('cosmicRunnerCoins', '500');
      localStorage.setItem('cosmicRunnerVisited', 'true');
    }
  }
  
  activateStoredShield() {
    if (this.storedShields > 0 && !this.powerups.shield) {
      this.storedShields -= 1;
      this.powerups.shield = true;
      this.powerups.shieldDuration = 10000;
      localStorage.setItem('cosmicRunnerPlayerShields', this.storedShields.toString());
      this.shieldsText.setText(`Shields: ${this.storedShields}`);
      this.showPowerupMessage('SHIELD ACTIVATED!', '#00ff00');
    }
  }
  
  // Responsive UI methods
  handleResize(gameSize) {
    if (this.scene && typeof this.scene.isActive === 'function' && !this.scene.isActive()) return;
    this.gameWidth = gameSize.width;
    this.gameHeight = gameSize.height;
    this.repositionUI();
  }
  
  repositionUI() {
    if (!this.scoreText) return; // Guard against calls before UI is created
    
    const margin = Math.min(this.gameWidth * 0.015, 15); // 1.5% margin, max 15px
    const fontSize = Math.min(Math.max(this.gameWidth * 0.025, 14), 28); // 2.5% of width, min 14px, max 28px
    
    // Reposition score text
    this.scoreText.setPosition(margin, margin);
    this.scoreText.setFontSize(`${fontSize}px`);
    
    // Reposition other UI elements with responsive spacing
    if (this.orientationText) {
      this.orientationText.setPosition(margin, margin + fontSize + 3);
      this.orientationText.setFontSize(`${Math.max(fontSize * 0.7, 12)}px`);
    }
    
    if (this.shieldsText) {
      this.shieldsText.setPosition(margin, margin + (fontSize + 3) * 2);
      this.shieldsText.setFontSize(`${Math.max(fontSize * 0.7, 12)}px`);
    }
    if (this.powerupIcons) {
      // Keep powerup icons near top-right with a responsive margin
      this.powerupIcons.setPosition(this.gameWidth - 140, margin);
    }
    
    if (this.powerupText) {
      this.powerupText.setPosition(margin, margin + (fontSize + 3) * 3);
      this.powerupText.setFontSize(`${Math.max(fontSize * 0.7, 12)}px`);
    }
    
    // Reposition game over elements if they exist
    if (this.gameOverText) {
      this.gameOverText.setPosition(this.gameWidth / 2, this.gameHeight / 2 - 40);
      this.restartText.setPosition(this.gameWidth / 2, this.gameHeight / 2 + 15);
    }
    
    // Reposition fullscreen button
    if (this.fullscreenButton) {
      this.fullscreenButton.setPosition(this.gameWidth - margin, this.gameHeight - margin);
      this.fullscreenButton.setFontSize(`${Math.max(fontSize * 0.9, 16)}px`);
    }
  }

  getPlayerUpgrades() {
    const stored = localStorage.getItem('cosmicRunnerUpgrades');
    if (stored) {
      return JSON.parse(stored);
    }
    // Default upgrades
    return {
      speed: 0,
      shield: 0,
      weapon: 0
    };
  }

  applyUpgrades() {
    // Apply speed upgrades (each level increases base speed by 50)
    const speedBonus = this.upgrades.speed * 50;
    this.baseMoveSpeed = 300 + speedBonus;
    this.moveSpeed = this.baseMoveSpeed;
    this.maxMoveSpeed = 800 + speedBonus;
    
    // Apply shield upgrades (each level increases shield duration by 2 seconds)
    // Shield duration is stored in powerups.shieldDuration when activated
    
    // Apply weapon upgrades (each level decreases cooldown by 20ms)
    // Weapon cooldown is used in the fireGun method
  }
}
