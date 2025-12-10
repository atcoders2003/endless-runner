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
    
    // Set background
    this.cameras.main.setBackgroundColor('#0a0e27');
    this.createStarfield();
    
    this.score = 0;
    this.gameActive = true;
    this.difficultyMultiplier = 1;
    
    // Initialize starting coins
    this.initializeStartingCoins();
    
    // Get unlocked ships
    this.unlockedShips = this.getUnlockedShips();
    this.currentShipDesign = parseInt(localStorage.getItem('cosmicRunnerSelectedShip')) || 0;
    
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
      gunCooldown: 0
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
        // Touch drag movement (only when device orientation is not available)
        const deltaX = pointer.x - this.touchLastX;
        const deltaY = pointer.y - this.touchLastY;
        
        const newX = this.player.x + deltaX * this.touchMoveSpeed;
        const newY = this.player.y + deltaY * this.touchMoveSpeed;
        
        // Apply boundaries
        if (newX >= this.playerSize / 2 && newX <= this.gameWidth - this.playerSize / 2) {
          this.player.x = newX;
        }
        if (newY >= 100 && newY <= this.gameHeight - this.playerSize / 2) {
          this.player.y = newY;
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
        this.powerups.gunCooldown = 200;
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
        if (this.checkCollision(bullet, obstacle, 25 * obstacle.scale)) {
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

      if (this.checkCollision(this.player, obstacle, 35 * obstacle.scale)) {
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
      powerupItem.scale = 1 + Math.sin(time / 200) * 0.2;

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

    if (upPressed) {
      moveY = -currentSpeed * deltaSeconds;
    } else if (downPressed) {
      moveY = currentSpeed * deltaSeconds;
    }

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

      // Use beta for up/down movement (inverted - tilting forward moves down)
      if (Math.abs(this.deviceOrientation.beta - 90) > 10) { // Dead zone around neutral
        const betaOffset = this.deviceOrientation.beta - 90;
        moveY = (betaOffset / 30) * currentSpeed * deltaSeconds * tiltSensitivity;
      }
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
    const collectible = this.createAdvancedStar(x, -30);
    this.collectibles.push(collectible);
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
    
    if (designIndex === 0) {
      this.drawClassicFighter(ship, 0x00d4ff, 0x00ffff);
    } else if (designIndex === 1) {
      this.drawPhantomRacer(ship, 0xff00ff, 0xff88ff);
    } else if (designIndex === 2) {
      this.drawHeavyBomber(ship, 0xffaa00, 0xffdd00);
    } else if (designIndex === 3) {
      this.drawQuantumShip(ship, 0x00ff88, 0x00ffaa);
    }
    
    ship.setDepth(10);
    ship.designIndex = designIndex;
    return ship;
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
    
    const basePoints = [
      -16, -12, -10, -20, 10, -18, 20, -8, 20, 10, 12, 20, -10, 22, -18, 12
    ];
    const scaledPoints = basePoints.map(point => point * scale);
    
    const rockBody = this.add.polygon(0, 0, scaledPoints, 0x8b6f47);
    rockBody.setStrokeStyle(2, 0x5c4c33);
    
    const highlight1Points = [-2, -16, 6, -14, 2, -6].map(point => point * scale);
    const highlight1 = this.add.polygon(-6 * scale, -10 * scale, highlight1Points, 0xc9a876);
    highlight1.setAlpha(0.8);
    
    const highlight2Points = [10, 2, 18, 8, 14, 12].map(point => point * scale);
    const highlight2 = this.add.polygon(10 * scale, 5 * scale, highlight2Points, 0xb8956a);
    highlight2.setAlpha(0.6);
    
    const shadowPoints = [-2, 15, 8, 18, 2, 22].map(point => point * scale);
    const shadow = this.add.polygon(-2 * scale, 15 * scale, shadowPoints, 0x4a3928);
    shadow.setAlpha(0.5);
    
    // Add rock glow effect for larger rocks
    let rockGlow = null;
    if (scale > 1.0) {
      const glowRadius = 22 * scale;
      rockGlow = this.add.circle(0, 0, glowRadius, 0x8b6f47);
      rockGlow.setAlpha(0.1);
    }
    
    // Add small sparkle effects for visual interest
    const sparkles = [];
    if (scale > 0.9) {
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2;
        const distance = 18 * scale;
        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance;
        const sparkle = this.add.circle(x, y, 1, 0xffffff);
        sparkle.setAlpha(0.6);
        sparkles.push(sparkle);
        
        // Animate sparkles
        this.tweens.add({
          targets: sparkle,
          alpha: { from: 0.6, to: 0.2 },
          scale: { from: 1, to: 1.5 },
          duration: 1000 + Math.random() * 500,
          yoyo: true,
          repeat: -1,
          delay: Math.random() * 500
        });
      }
    }
    
    const elements = [shadow, rockBody, highlight1, highlight2, ...sparkles];
    if (rockGlow) elements.unshift(rockGlow);
    
    rock.add(elements);
    rock.setDepth(5);
    rock.rotation = Phaser.Math.Between(0, Math.PI * 2);
    rock.scale = scale; // Store scale for collision detection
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
    
    // Golden chest appearance
    const chestBase = this.add.rectangle(0, 0, 24, 16, 0xffd700);
    chestBase.setStrokeStyle(2, 0xffaa00);
    
    const chestLid = this.add.rectangle(0, -6, 20, 6, 0xffd700);
    chestLid.setStrokeStyle(2, 0xffaa00);
    
    const lock = this.add.circle(0, 2, 3, 0xffaa00);
    lock.setStrokeStyle(1, 0x000000);
    
    // Sparkle effects
    const sparkle1 = this.add.circle(-8, -8, 2, 0xffffff);
    sparkle1.setAlpha(0.8);
    const sparkle2 = this.add.circle(8, -8, 2, 0xffffff);
    sparkle2.setAlpha(0.8);
    
    treasure.add([chestBase, chestLid, lock, sparkle1, sparkle2]);
    treasure.setDepth(5);
    return treasure;
  }
  
  createAdvancedPowerupItem(x, y, type) {
    const powerupItem = this.add.container(x, y);
    powerupItem.powerupType = type;
    
    if (type === 'shield') {
      const outerRing = this.add.circle(0, 0, 20, undefined, 0);
      outerRing.setStrokeStyle(3, 0x00ff00);
      
      const middleRing = this.add.circle(0, 0, 14, undefined, 0);
      middleRing.setStrokeStyle(2, 0x00ff00);
      middleRing.setAlpha(0.7);
      
      const innerRing = this.add.circle(0, 0, 8, undefined, 0);
      innerRing.setStrokeStyle(2, 0x00ff00);
      innerRing.setAlpha(0.5);
      
      const core = this.add.circle(0, 0, 4, 0x00ff00);
      core.setAlpha(0.9);
      
      const text = this.add.text(0, 2, 'S', { fontSize: '12px', fill: '#ffffff', fontStyle: 'bold' });
      text.setOrigin(0.5);
      
      powerupItem.add([outerRing, middleRing, innerRing, core, text]);
    } else if (type === 'guns') {
      const outerBox = this.add.rectangle(0, 0, 26, 26, undefined, 0);
      outerBox.setStrokeStyle(3, 0xff0000);
      
      const innerBox = this.add.rectangle(0, 0, 18, 18, 0xff0000);
      innerBox.setAlpha(0.5);
      
      const barrel1 = this.add.rectangle(-6, -8, 3, 8, 0xffaa00);
      const barrel2 = this.add.rectangle(6, -8, 3, 8, 0xffaa00);
      
      const text = this.add.text(0, 3, 'G', { fontSize: '12px', fill: '#ffffff', fontStyle: 'bold' });
      text.setOrigin(0.5);
      
      powerupItem.add([outerBox, innerBox, barrel1, barrel2, text]);
    } else if (type === 'starPowerup') {
      // Shining yellow star design with enhanced effects
      const starPoints = [];
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? 18 : 9;
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        starPoints.push(radius * Math.cos(angle), radius * Math.sin(angle));
      }
      
      const starShape = this.add.polygon(0, 0, starPoints, 0xffff00);
      starShape.setStrokeStyle(3, 0xffaa00);
      
      // Inner glowing core with pulsing effect
      const core = this.add.circle(0, 0, 6, 0xffffff);
      core.setAlpha(0.9);
      
      // Animated sparkle effects around the star
      const sparkles = [];
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const distance = 22;
        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance;
        const sparkle = this.add.circle(x, y, 1.5, 0xffffff);
        sparkle.setAlpha(0.9);
        
        // Add twinkling animation
        this.tweens.add({
          targets: sparkle,
          alpha: { from: 0.9, to: 0.3 },
          scale: { from: 1, to: 1.5 },
          duration: 800 + Math.random() * 400,
          yoyo: true,
          repeat: -1,
          delay: Math.random() * 500
        });
        
        sparkles.push(sparkle);
      }
      
      // Pulsing glow effect with multiple layers
      const glow1 = this.add.circle(0, 0, 25, 0xffff00);
      glow1.setAlpha(0.2);
      
      const glow2 = this.add.circle(0, 0, 30, 0xffaa00);
      glow2.setAlpha(0.1);
      
      // Animate the glows
      this.tweens.add({
        targets: [glow1, glow2],
        alpha: { from: 0.1, to: 0.3 },
        scale: { from: 1, to: 1.2 },
        duration: 1200,
        yoyo: true,
        repeat: -1
      });
      
      // Add a rotating star field effect
      const miniStars = [];
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2;
        const distance = 15;
        const x = Math.cos(angle) * distance;
        const y = Math.sin(angle) * distance;
        const miniStar = this.add.circle(x, y, 1, 0xffffff);
        miniStar.setAlpha(0.7);
        miniStars.push(miniStar);
      }
      
      // Rotate the mini stars
      this.tweens.add({
        targets: miniStars,
        angle: 360,
        duration: 3000,
        repeat: -1
      });
      
    }
    
    powerupItem.setDepth(5);
    return powerupItem;
  }
  
  activatePowerup(type) {
    if (type === 'shield') {
      this.powerups.shield = true;
      this.powerups.shieldDuration = 10000;
      this.showPowerupMessage('SHIELD ACTIVATED!', '#00ff00');
    } else if (type === 'guns') {
      this.powerups.guns = true;
      this.powerups.gunsDuration = 8000;
      this.showPowerupMessage('GUNS ACTIVATED!', '#ff0000');
    }
  }
  
  addScore(points) {
    this.score += points;
    this.scoreText.setText('Score: ' + this.score);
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
    
    let powerupDisplay = '';
    if (this.powerups.shield) {
      powerupDisplay += 'Shield: ' + Math.ceil(this.powerups.shieldDuration / 1000) + 's ';
    }
    if (this.powerups.guns) {
      powerupDisplay += 'Guns: ' + Math.ceil(this.powerups.gunsDuration / 1000) + 's ';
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
    this.stars = [];
    for (let i = 0; i < 120; i++) {
      const x = Phaser.Math.Between(0, this.gameWidth);
      const y = Phaser.Math.Between(0, this.gameHeight);
      const size = Phaser.Math.Between(1, 2);
      const star = this.add.circle(x, y, size, 0xffffff);
      star.setDepth(0);
      star.setAlpha(0.6 + Math.random() * 0.4);
      star.originalAlpha = star.alpha;
      this.stars.push(star);
    }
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
      star.setAlpha(targetAlpha);
      
      // Add subtle twinkling effect that intensifies with brightness
      const twinkleSpeed = 0.5 + brightness * 2;
      const twinkleAmount = brightness * 0.3;
      star.setAlpha(targetAlpha + Math.sin(this.game.getTime() * twinkleSpeed * 0.001) * twinkleAmount);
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
    
    if (designIndex === 0) {
      const body = this.add.polygon(0, 0, [0, -20, 18, 10, 12, 20, -12, 20, -18, 10], 0xff3333);
      body.setStrokeStyle(2, 0xff0000);
      
      const cockpit = this.add.circle(0, -10, 5, 0xff6666);
      cockpit.setStrokeStyle(2, 0xff0000);
      
      const leftWing = this.add.polygon(-14, 5, [-22, 5, -18, 8, -16, 6], 0xcc0000);
      const rightWing = this.add.polygon(14, 5, [22, 5, 18, 8, 16, 6], 0xcc0000);
      
      // Add engine glow effects
      const leftEngineGlow = this.add.circle(-10, 15, 3, 0xff6600);
      leftEngineGlow.setAlpha(0.6);
      const rightEngineGlow = this.add.circle(10, 15, 3, 0xff6600);
      rightEngineGlow.setAlpha(0.6);
      
      // Add particle trails
      const leftTrail = this.add.circle(-10, 18, 1, 0xff3300);
      leftTrail.setAlpha(0.8);
      const rightTrail = this.add.circle(10, 18, 1, 0xff3300);
      rightTrail.setAlpha(0.8);
      
      enemy.add([body, leftWing, rightWing, cockpit, leftEngineGlow, rightEngineGlow, leftTrail, rightTrail]);
      
      // Animate trails
      this.tweens.add({
        targets: [leftTrail, rightTrail],
        alpha: { from: 0.8, to: 0.2 },
        y: '+=6',
        duration: 150,
        yoyo: true,
        repeat: -1
      });
    } else if (designIndex === 1) {
      const body = this.add.polygon(0, 0, [0, -22, 16, -5, 14, 20, -14, 20, -16, -5], 0xff4444);
      body.setStrokeStyle(2, 0xff2222);
      
      const cockpit = this.add.circle(0, -12, 4, 0xff6666);
      const weapon = this.add.polygon(0, 18, [-4, 20, 0, 22, 4, 20], 0xff0000);
      
      // Add weapon glow
      const weaponGlow = this.add.polygon(0, 18, [-4, 20, 0, 22, 4, 20], 0xff4444);
      weaponGlow.setAlpha(0.4);
      
      // Add engine effects
      const leftEngine = this.add.circle(-8, 15, 2, 0xff6600);
      leftEngine.setAlpha(0.7);
      const rightEngine = this.add.circle(8, 15, 2, 0xff6600);
      rightEngine.setAlpha(0.7);
      
      enemy.add([body, cockpit, weapon, weaponGlow, leftEngine, rightEngine]);
    } else {
      const body = this.add.polygon(0, 0, [0, -24, 15, -8, 16, 18, -16, 18, -15, -8], 0xff5555);
      body.setStrokeStyle(2, 0xff1111);
      
      const cockpit = this.add.circle(0, -14, 4, 0xff8888);
      const stripe = this.add.rectangle(0, 0, 4, 24, undefined, 0);
      stripe.setStrokeStyle(1, 0xff2222);
      
      // Add body glow
      const bodyGlow = this.add.polygon(0, 0, [0, -24, 15, -8, 16, 18, -16, 18, -15, -8], 0xff8888);
      bodyGlow.setAlpha(0.2);
      
      enemy.add([bodyGlow, body, stripe, cockpit]);
    }
    
    enemy.setDepth(8);
    return enemy;
  }
  
  createAlienEnemy(x, y) {
    const enemy = this.add.container(x, y);
    enemy.isAlien = true; // Mark as alien for special behavior
    
    // Alien body - more organic, tentacle-like shape
    const body = this.add.polygon(0, 0, [
      0, -15, 12, -8, 15, 5, 8, 15, -8, 15, -15, 5, -12, -8
    ], 0x9900ff);
    body.setStrokeStyle(2, 0xff00ff);
    
    // Alien eyes
    const leftEye = this.add.circle(-6, -8, 3, 0xff00ff);
    leftEye.setStrokeStyle(1, 0xffffff);
    const rightEye = this.add.circle(6, -8, 3, 0xff00ff);
    rightEye.setStrokeStyle(1, 0xffffff);
    
    // Tentacle-like appendages
    const tentacle1 = this.add.polygon(-10, 8, [-12, 8, -14, 12, -8, 14, -6, 10], 0x7700cc);
    const tentacle2 = this.add.polygon(10, 8, [12, 8, 14, 12, 8, 14, 6, 10], 0x7700cc);
    
    // Alien glow effect
    const glow = this.add.circle(0, 0, 18, 0x9900ff);
    glow.setAlpha(0.2);
    
    enemy.add([glow, body, leftEye, rightEye, tentacle1, tentacle2]);
    enemy.setDepth(8);
    
    // Add random movement properties
    enemy.moveDirection = Phaser.Math.Between(-1, 1); // -1 left, 0 straight, 1 right
    enemy.moveSpeed = Phaser.Math.Between(50, 100); // Random horizontal speed
    
    return enemy;
  }
  
  enemyShoot(enemy) {
    // Calculate bullet position based on enemy type and design
    let bulletOffset = 20; // Default offset
    
    if (enemy.isAlien) {
      // Alien ships extend to y=15, bullets should come from the bottom
      bulletOffset = 18;
    } else {
      // Regular enemy ships - different offsets based on design
      if (enemy.designIndex === 0) {
        bulletOffset = 23; // Design 0: body extends to y=20
      } else if (enemy.designIndex === 1) {
        bulletOffset = 25; // Design 1: weapon at y=22
      } else if (enemy.designIndex === 2) {
        bulletOffset = 21; // Design 2: body extends to y=18
      }
    }
    
    const bulletX = enemy.x;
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
}
