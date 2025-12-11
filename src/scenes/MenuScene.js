import Phaser from 'phaser';
import { RetroMusic } from '../utils/RetroMusic.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  preload() {
    // No preloading needed
  }

  create() {
    try {
      this.gameWidth = this.cameras.main.width;
    this.gameHeight = this.cameras.main.height;

    // Initialize music system
    this.music = new RetroMusic();
    this.music.init();
    this.musicEnabled = localStorage.getItem('cosmicRunnerMusic') !== 'false'; // Default to true

    // Add shutdown handler to stop music when leaving the scene
    this.events.on('shutdown', () => {
      if (this.music) {
        this.music.stop();
      }
    });

    // Add resize handler for responsive design
    this.scale.on('resize', this.handleResize, this);

    // Background
    this.cameras.main.setBackgroundColor('#0a0e27');
    this.createStarfield();

    // Initialize starting coins for first-time players
    this.initializeStartingCoins();

    // Load game data
    this.highScores = this.getHighScores();
    this.playerCoins = this.getPlayerCoins();
    this.playerShields = this.getPlayerShields();
    this.unlockedShips = JSON.parse(localStorage.getItem('cosmicRunnerUnlockedShips')) || [true, false, false, false, false, false, false, false, false];

    // ===== HEADER SECTION =====
    const headerBg = this.add.rectangle(this.gameWidth / 2, 40, this.gameWidth, 80, 0x00ff88);
    headerBg.setAlpha(0.1);
    headerBg.setDepth(5);

    const title = this.add.text(this.gameWidth / 2, 40, 'COSMIC RUNNER', {
      fontSize: '44px',
      fill: '#00ff88',
      fontStyle: 'bold',
      stroke: '#00aa44',
      strokeThickness: 3
    });
    title.setOrigin(0.5);
    title.setDepth(10);

    // Coins display
    this.coinsBg = this.add.rectangle(100, 40, 100, 45, 0xffff00);
    this.coinsBg.setAlpha(0.1);
    this.coinsBg.setStrokeStyle(2, 0xffff00);
    this.coinsBg.setDepth(5);

    this.coinsText = this.add.text(100, 40, `💰 ${this.playerCoins}`, {
      fontSize: '18px',
      fill: '#ffff00',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2
    });
    this.coinsText.setOrigin(0.5);
    this.coinsText.setDepth(10);

    // Shields display
    this.shieldsBg = this.add.rectangle(this.gameWidth - 100, 40, 100, 45, 0x00ff88);
    this.shieldsBg.setAlpha(0.1);
    this.shieldsBg.setStrokeStyle(2, 0x00ff88);
    this.shieldsBg.setDepth(5);

    this.shieldsText = this.add.text(this.gameWidth - 100, 40, `🛡️ ${this.playerShields}`, {
      fontSize: '18px',
      fill: '#00ff88',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2
    });
    this.shieldsText.setOrigin(0.5);
    this.shieldsText.setDepth(10);

    // Music toggle button
    this.musicBg = this.add.rectangle(this.gameWidth - 250, 40, 80, 45, 0xff00ff);
    this.musicBg.setAlpha(0.1);
    this.musicBg.setStrokeStyle(2, 0xff00ff);
    this.musicBg.setDepth(5);
    this.musicBg.setInteractive({ useHandCursor: true });

    this.musicText = this.add.text(this.gameWidth - 250, 40, this.musicEnabled ? '🔊 ON' : '🔇 OFF', {
      fontSize: '14px',
      fill: '#ff00ff',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2
    });
    this.musicText.setOrigin(0.5);
    this.musicText.setDepth(10);

    this.toggleMusic = () => {
      this.musicEnabled = !this.musicEnabled;
      localStorage.setItem('cosmicRunnerMusic', this.musicEnabled.toString());
      this.musicText.setText(this.musicEnabled ? '🔊 ON' : '🔇 OFF');
      
      if (this.musicEnabled) {
        this.music.resume();
        this.music.play();
      } else {
        this.music.pause();
      }
    };

    this.musicBg.on('pointerdown', this.toggleMusic);
    this.musicText.on('pointerdown', this.toggleMusic);

    this.musicBg.on('pointerover', () => this.musicBg.setScale(1.05));
    this.musicBg.on('pointerout', () => this.musicBg.setScale(1));

    // Start music if enabled
    if (this.musicEnabled) {
      this.music.resume();
      this.music.play();
    }

    // Music volume controls (small)
    this.musicVolMinus = this.add.rectangle(this.gameWidth - 190, 40, 18, 26, 0x444444);
    this.musicVolMinus.setInteractive({ useHandCursor: true });
    this.musicVolMinus.setDepth(9);
    this.musicVolPlus = this.add.rectangle(this.gameWidth - 150, 40, 18, 26, 0x444444);
    this.musicVolPlus.setInteractive({ useHandCursor: true });
    this.musicVolPlus.setDepth(9);

    this.musicVolText = this.add.text(this.gameWidth - 170, 40, `${Math.round((this.music ? this.music.volume : 0.18) * 100)}%`, {
      fontSize: '10px',
      fill: '#ffffff'
    });
    this.musicVolText.setOrigin(0.5);
    this.musicVolText.setDepth(10);

    this.musicVolMinus.on('pointerdown', () => {
      if (this.music) {
        const v = Math.max(0, this.music.volume - 0.05);
        this.music.setVolume(v);
        this.musicVolText.setText(`${Math.round(v * 100)}%`);
      }
    });
    this.musicVolPlus.on('pointerdown', () => {
      if (this.music) {
        const v = Math.min(1, this.music.volume + 0.05);
        this.music.setVolume(v);
        this.musicVolText.setText(`${Math.round(v * 100)}%`);
      }
    });

    // ===== CONTENT AREA =====
    const contentY = 130;

    // HIGH SCORES (Left column)
    const scoresBg = this.add.rectangle(80, contentY + 120, 150, 200, 0xff00ff);
    scoresBg.setAlpha(0.05);
    scoresBg.setStrokeStyle(2, 0xff00ff);
    scoresBg.setDepth(5);

    const scoresTitle = this.add.text(80, contentY + 15, '🏆 HIGH SCORES', {
      fontSize: '16px',
      fill: '#ff00ff',
      fontStyle: 'bold'
    });
    scoresTitle.setOrigin(0.5);
    scoresTitle.setDepth(10);

    let scoreY = contentY + 50;
    if (this.highScores.length === 0) {
      const noScoreText = this.add.text(80, scoreY, 'Play\nto\nearn!', {
        fontSize: '12px',
        fill: '#00ffff',
        align: 'center'
      });
      noScoreText.setOrigin(0.5);
      noScoreText.setDepth(10);
    } else {
      for (let i = 0; i < Math.min(3, this.highScores.length); i++) {
        const scoreText = this.add.text(80, scoreY, `${i + 1}. ${this.highScores[i]}`, {
          fontSize: '11px',
          fill: i === 0 ? '#ffff00' : i === 1 ? '#ff8888' : '#00ffff',
          fontStyle: 'bold'
        });
        scoreText.setOrigin(0.5);
        scoreY += 30;
      }
    }

    // ===== SHOP SECTION (Center) - COLLAPSIBLE WITH TABS =====
    this.shopExpanded = false;
    this.currentTab = 'ships'; // 'ships' or 'upgrades'
    this.shopItems = [];
    this.shipCards = [];
    this.upgradeItems = [];

    this.shopBtnBg = this.add.rectangle(this.gameWidth / 2, contentY + 20, 200, 50, 0x00ff88);
    this.shopBtnBg.setInteractive({ useHandCursor: true });
    this.shopBtnBg.setDepth(9);

    this.shopBtnText = this.add.text(this.gameWidth / 2, contentY + 20, '⭐ SHOP ⭐', {
      fontSize: '20px',
      fill: '#000000',
      fontStyle: 'bold'
    });
    this.shopBtnText.setOrigin(0.5);
    this.shopBtnText.setDepth(10);
    this.shopBtnText.setInteractive({ useHandCursor: true });

    // Tab buttons (hidden by default)
    this.shipsTabBg = this.add.rectangle(this.gameWidth / 2 - 80, contentY + 80, 120, 35, 0x00ff88);
    this.shipsTabBg.setInteractive({ useHandCursor: true });
    this.shipsTabBg.setDepth(9);
    this.shipsTabBg.setVisible(false);

    this.shipsTabText = this.add.text(this.gameWidth / 2 - 80, contentY + 80, '🚀 SHIPS', {
      fontSize: '14px',
      fill: '#000000',
      fontStyle: 'bold'
    });
    this.shipsTabText.setOrigin(0.5);
    this.shipsTabText.setDepth(10);
    this.shipsTabText.setVisible(false);

    this.upgradesTabBg = this.add.rectangle(this.gameWidth / 2 + 80, contentY + 80, 120, 35, 0x4444ff);
    this.upgradesTabBg.setInteractive({ useHandCursor: true });
    this.upgradesTabBg.setDepth(9);
    this.upgradesTabBg.setVisible(false);

    this.upgradesTabText = this.add.text(this.gameWidth / 2 + 80, contentY + 80, '⚡ UPGRADES', {
      fontSize: '14px',
      fill: '#ffffff',
      fontStyle: 'bold'
    });
    this.upgradesTabText.setOrigin(0.5);
    this.upgradesTabText.setDepth(10);
    this.upgradesTabText.setVisible(false);

    const toggleShop = () => {
      this.shopExpanded = !this.shopExpanded;
      if (this.currentTab === 'ships') {
        // Only show the current ship page if the shop is expanded
        if (this.shopExpanded) {
          this.showShipPage(this.currentShipPageIndex);
          if (this.shopBg) this.shopBg.setVisible(true);
        } else {
          this.shopItems.forEach(item => item.setVisible(false));
        }
        this.upgradeItems.forEach(item => item.setVisible(false));
      } else {
        // Upgrades tab
        this.upgradeItems.forEach(item => item.setVisible(this.shopExpanded));
        if (this.upgradeBg) this.upgradeBg.setVisible(this.shopExpanded);
        this.shopItems.forEach(item => item.setVisible(false));
      }

      this.shipsTabBg.setVisible(this.shopExpanded);
      this.shipsTabText.setVisible(this.shopExpanded);
      this.upgradesTabBg.setVisible(this.shopExpanded);
      this.upgradesTabText.setVisible(this.shopExpanded);

      // Hide PLAY button when shop is expanded
      this.playBtn.setVisible(!this.shopExpanded);
      this.playText.setVisible(!this.shopExpanded);

      this.shopBtnBg.setFillStyle(this.shopExpanded ? 0x00ffaa : 0x00ff88);

      // Update tab appearance
      if (this.shopExpanded) {
        this.shipsTabBg.setFillStyle(this.currentTab === 'ships' ? 0x00ff88 : 0x666666);
        this.shipsTabText.setFill(this.currentTab === 'ships' ? '#000000' : '#cccccc');
        this.upgradesTabBg.setFillStyle(this.currentTab === 'upgrades' ? 0x4444ff : 0x666666);
        this.upgradesTabText.setFill(this.currentTab === 'upgrades' ? '#ffffff' : '#cccccc');
      }
    };

    const switchToShipsTab = () => {
      this.currentTab = 'ships';
      this.upgradeItems.forEach(item => item.setVisible(false));
      if (this.shopExpanded) {
        this.showShipPage(this.currentShipPageIndex);
      } else {
        this.shopItems.forEach(item => item.setVisible(false));
      }
      this.shipsTabBg.setFillStyle(0x00ff88);
      this.shipsTabText.setFill('#000000');
      this.upgradesTabBg.setFillStyle(0x666666);
      this.upgradesTabText.setFill('#cccccc');
      if (this.shopBg) this.shopBg.setVisible(this.shopExpanded);
    };

    const switchToUpgradesTab = () => {
      this.currentTab = 'upgrades';
      this.shopItems.forEach(item => item.setVisible(false));
      this.upgradeItems.forEach(item => item.setVisible(this.shopExpanded));
      this.shipsTabBg.setFillStyle(0x666666);
      this.shipsTabText.setFill('#cccccc');
      this.upgradesTabBg.setFillStyle(0x4444ff);
      this.upgradesTabText.setFill('#ffffff');
      if (this.upgradeBg) this.upgradeBg.setVisible(this.shopExpanded);
    };

    // Shop content background panel (hidden by default)
    this.shopBg = this.add.rectangle(this.gameWidth / 2, contentY + 300, this.gameWidth - 40, 450, 0x000000);
    this.shopBg.setAlpha(0.3);
    this.shopBg.setDepth(4);
    this.shopBg.setVisible(false);
    this.shopItems.push(this.shopBg);

    // Upgrade content background panel (hidden by default)
    this.upgradeBg = this.add.rectangle(this.gameWidth / 2, contentY + 300, this.gameWidth - 40, 450, 0x000000);
    this.upgradeBg.setAlpha(0.3);
    this.upgradeBg.setDepth(4);
    this.upgradeBg.setVisible(false);
    this.upgradeItems.push(this.upgradeBg);

    this.shopBtnBg.on('pointerover', () => {
      this.shopBtnBg.setScale(1.05);
    });
    this.shopBtnBg.on('pointerout', () => {
      this.shopBtnBg.setScale(1);
    });

    this.shopBtnBg.on('pointerdown', toggleShop);
    this.shopBtnText.on('pointerdown', toggleShop);

    this.shipsTabBg.on('pointerdown', switchToShipsTab);
    this.shipsTabText.on('pointerdown', switchToShipsTab);
    this.upgradesTabBg.on('pointerdown', switchToUpgradesTab);
    this.upgradesTabText.on('pointerdown', switchToUpgradesTab);

    // SPACESHIP DESIGNS (hidden by default)
    const shipDesigns = [
      { name: 'CLASSIC', cost: 0, index: 0 },
      { name: 'PHANTOM', cost: 500, index: 1 },
      { name: 'INFERNO', cost: 1000, index: 2 },
      { name: 'QUANTUM', cost: 2000, index: 3 },
      { name: 'NEBULA', cost: 3500, index: 4 },
      { name: 'STORM', cost: 5000, index: 5 },
      { name: 'COSMOS', cost: 7500, index: 6 },
      { name: 'TITAN', cost: 10000, index: 7 },
      { name: 'LEGEND', cost: 15000, index: 8 }
    ];

    const shipGridStartX = this.gameWidth / 2;
    const shipGridStartY = contentY + 150;
    this.shipGridStartX = shipGridStartX;
    this.shipGridStartY = shipGridStartY;
    const shipCardWidth = 85;
    const shipCardHeight = 120;
    const shipsPerRow = 3;
    const shipSpacingX = 100;
    const shipSpacingY = 135;
    this.shipSpacingY = shipSpacingY;
    const totalRows = Math.ceil(shipDesigns.length / shipsPerRow);
    const startX = shipGridStartX - ((shipsPerRow - 1) * shipSpacingX) / 2;

    for (let i = 0; i < shipDesigns.length; i++) {
      const design = shipDesigns[i];
      const row = Math.floor(i / shipsPerRow);
      const col = i % shipsPerRow;
      const shipX = startX + col * shipSpacingX;
      const shipY = shipGridStartY + row * shipSpacingY;
      const isUnlocked = this.unlockedShips[i] || false;

      // Card background
      const cardBg = this.add.rectangle(0, 0, shipCardWidth, shipCardHeight, 0x1a1a2e);
      cardBg.setStrokeStyle(2, isUnlocked ? 0x00ff88 : 0xff6666);
      cardBg.setDepth(6);
      // Card contents are visible by default; we toggle the container visibility instead

      // Draw modern spaceship
      const shipGraphic = this.drawModernSpaceship(0, -25, i, isUnlocked);
      // Ship graphic; container visibility will control overall visibility

      // Ship name
      const nameText = this.add.text(0, 15, design.name, {
        fontSize: '9px',
        fill: isUnlocked ? '#00ff88' : '#ffffff',
        fontStyle: 'bold'
      });
      nameText.setOrigin(0.5);
      nameText.setDepth(10);
      // Name text; visible by default inside container

      // Purchase section
      if (!isUnlocked) {
        const canAfford = this.playerCoins >= design.cost;
        
        const buyBtn = this.add.rectangle(0, 40, 90, 28, canAfford ? 0x00ff88 : 0xff3333);
        buyBtn.setInteractive({ useHandCursor: true });
        buyBtn.setDepth(9);
        // Buy button; visible by default inside container

        const buyText = this.add.text(0, 40, `${design.cost}`, {
          fontSize: '9px',
          fill: '#000000',
          fontStyle: 'bold'
        });
        buyText.setOrigin(0.5);
        buyText.setDepth(10);
        // Buy cost text; visible by default inside container
      const cardContainer = this.add.container(shipX, shipY, [cardBg, shipGraphic, nameText, buyBtn, buyText]);
      cardContainer._origX = shipX;
      cardContainer._origY = shipY;
      cardContainer.setVisible(false);
      this.shopItems.push(cardContainer);
      this.shipCards.push(cardContainer);

        const menuScene = this;
        const handlePurchase = () => {
          menuScene.purchaseShip(i, design.cost, design.name);
        };

        buyBtn.on('pointerdown', handlePurchase);
        buyBtn.on('pointerover', () => buyBtn.setScale(1.05));
        buyBtn.on('pointerout', () => buyBtn.setScale(1));

        // Container holds the card elements; don't push raw elements individually.
      } else {
        const ownedBg = this.add.rectangle(0, 40, 75, 20, 0x00aa00);
        ownedBg.setInteractive({ useHandCursor: true });
        ownedBg.setDepth(9);
        // Owned/select background; visible inside container

        const ownedText = this.add.text(0, 40, '✓ SELECT', {
          fontSize: '8px',
          fill: '#ffffff',
          fontStyle: 'bold'
        });
        ownedText.setOrigin(0.5);
        ownedText.setDepth(10);
        // Owned/select text; visible inside container

        const menuScene = this;
        const handleSelect = () => {
          menuScene.selectShip(i, design.name);
        };

        ownedBg.on('pointerdown', handleSelect);
        ownedBg.on('pointerover', () => ownedBg.setScale(1.05));
        ownedBg.on('pointerout', () => ownedBg.setScale(1));

        const cardContainer = this.add.container(shipX, shipY, [cardBg, shipGraphic, nameText, ownedBg, ownedText]);
        cardContainer._origX = shipX;
        cardContainer._origY = shipY;
        cardContainer.setVisible(false);
        this.shopItems.push(cardContainer);
        this.shipCards.push(cardContainer);
      }
    }

    // Build ship pages and pagination for small screens
    const isMobileWidth = this.scale.width <= 480;
    // If not mobile, show a grid (no paging). On mobile use a 1-card-per-page paging.
    this.shipCardsPerPage = isMobileWidth ? 1 : 0;
    this.currentShipPageIndex = 0;
    this.totalShipPages = this.shipCardsPerPage > 0 ? Math.max(1, Math.ceil(this.shipCards.length / this.shipCardsPerPage)) : 1;

    // Build pagination dots (hidden initially; shown when shop is opened)
    this.paginationDots = [];
    const paginationY = shipGridStartY + shipSpacingY + 30;
    const dotSpacing = 14;
    const paginationStartX = this.gameWidth / 2 - ((this.totalShipPages - 1) * dotSpacing) / 2;
    for (let p = 0; p < this.totalShipPages; p++) {
      const dot = this.add.circle(paginationStartX + p * dotSpacing, paginationY, 4, p === this.currentShipPageIndex ? 0xffffff : 0x888888);
      dot.setDepth(11);
      dot.setVisible(false);
      this.paginationDots.push(dot);
    }

    // Helper to show only one page worth of ships
    this.showShipPage = (pageIndex) => {
      // If shipCardsPerPage is 0, then show all cards in a grid (no paging)
      if (this.shipCardsPerPage === 0) {
        // Desktop: show grid and restore positions
        this.shipCards.forEach(item => {
          item.setVisible(this.shopExpanded && this.currentTab === 'ships');
          if (item._origX !== undefined) item.setPosition(item._origX, item._origY);
        });
        this.paginationDots.forEach(d => d.setVisible(false));
        return;
      }
      const clamped = Phaser.Math.Clamp(pageIndex, 0, this.totalShipPages - 1);
      this.currentShipPageIndex = clamped;
      for (let i = 0; i < this.shipCards.length; i++) {
        const pageOfItem = Math.floor(i / this.shipCardsPerPage);
        const shouldShow = this.shopExpanded && this.currentTab === 'ships' && pageOfItem === clamped;
        this.shipCards[i].setVisible(shouldShow);
        // For mobile paging, center the visible card(s)
        if (this.shipCardsPerPage === 1) {
          if (shouldShow) {
            this.shipCards[i].setPosition(this.gameWidth / 2, this.shipGridStartY);
          } else if (this.shipCards[i]._origX !== undefined) {
            // keep offscreen cards at their original positions
            this.shipCards[i].setPosition(this.shipCards[i]._origX, this.shipCards[i]._origY);
          }
        }
      }
      for (let d = 0; d < this.paginationDots.length; d++) {
        this.paginationDots[d].setFillStyle(d === clamped ? 0xffffff : 0x888888);
        this.paginationDots[d].setVisible(this.shopExpanded);
      }
    };

    // Setup pointer swipe handling for pages on small screens
    if (isMobileWidth) {
      let startX = null;
      const threshold = 40; // pixels
      // Make sure shopBg is interactive so swipe is restricted to shop area
      if (this.shopBg) this.shopBg.setInteractive({ useHandCursor: true });
      const swipeTarget = this.shopBg || this; // fallback to input if not available
      swipeTarget.on('pointerdown', (pointer) => {
        if (!this.shopExpanded || this.currentTab !== 'ships') return;
        startX = pointer.x;
      });
      swipeTarget.on('pointerup', (pointer) => {
        if (startX === null) return;
        const deltaX = pointer.x - startX;
        if (deltaX > threshold) {
          this.showShipPage(this.currentShipPageIndex - 1);
        } else if (deltaX < -threshold) {
          this.showShipPage(this.currentShipPageIndex + 1);
        }
        startX = null;
      });
    }

    // ===== UPGRADES IN SHOP (under upgrades tab) =====
    const upgradesY = contentY + 150;

    // Load upgrade data
    this.upgrades = this.getPlayerUpgrades();

    // Speed Upgrade
    const speedX = this.gameWidth / 4;
    const speedCard = this.add.rectangle(speedX, upgradesY + 60, 80, 60, 0x1a1a2e);
    speedCard.setStrokeStyle(2, this.upgrades.speed >= 3 ? 0x00ff88 : 0xff6666);
    speedCard.setDepth(6);
    speedCard.setInteractive({ useHandCursor: true });
    speedCard.setVisible(false);

    const speedText = this.add.text(speedX, upgradesY + 45, 'SPEED', {
      fontSize: '10px',
      fill: '#ffffff',
      fontStyle: 'bold'
    });
    speedText.setOrigin(0.5);
    speedText.setDepth(10);
    speedText.setVisible(false);

    const speedLevel = this.add.text(speedX, upgradesY + 55, `Lv.${this.upgrades.speed}`, {
      fontSize: '8px',
      fill: '#ffff00'
    });
    speedLevel.setOrigin(0.5);
    speedLevel.setDepth(10);
    speedLevel.setVisible(false);

    const speedCost = 200 * (this.upgrades.speed + 1);
    const speedCostText = this.add.text(speedX, upgradesY + 75, speedCost >= 1000000 ? `${Math.floor(speedCost/1000000)}M` : `${speedCost}`, {
      fontSize: '8px',
      fill: this.playerCoins >= speedCost ? '#00ff88' : '#ff6666'
    });
    speedCostText.setOrigin(0.5);
    speedCostText.setDepth(10);
    speedCostText.setVisible(false);

    speedCard.on('pointerdown', () => {
      if (this.playerCoins >= speedCost && this.upgrades.speed < 5) {
        this.playerCoins -= speedCost;
        this.upgrades.speed++;
        localStorage.setItem('cosmicRunnerCoins', this.playerCoins);
        localStorage.setItem('cosmicRunnerUpgrades', JSON.stringify(this.upgrades));
        this.scene.restart();
      }
    });

    // Shield Upgrade
    const shieldUpgradeX = this.gameWidth / 2;
    const shieldUpCard = this.add.rectangle(shieldUpgradeX, upgradesY + 60, 80, 60, 0x1a1a2e);
    shieldUpCard.setStrokeStyle(2, this.upgrades.shield >= 3 ? 0x00ff88 : 0xff6666);
    shieldUpCard.setDepth(6);
    shieldUpCard.setInteractive({ useHandCursor: true });
    shieldUpCard.setVisible(false);

    const shieldUpText = this.add.text(shieldUpgradeX, upgradesY + 45, 'SHIELD', {
      fontSize: '10px',
      fill: '#ffffff',
      fontStyle: 'bold'
    });
    shieldUpText.setOrigin(0.5);
    shieldUpText.setDepth(10);
    shieldUpText.setVisible(false);

    const shieldLevel = this.add.text(shieldUpgradeX, upgradesY + 55, `Lv.${this.upgrades.shield}`, {
      fontSize: '8px',
      fill: '#ffff00'
    });
    shieldLevel.setOrigin(0.5);
    shieldLevel.setDepth(10);
    shieldLevel.setVisible(false);

    const shieldCost = 150 * (this.upgrades.shield + 1);
    const shieldCostText = this.add.text(shieldUpgradeX, upgradesY + 75, shieldCost >= 1000000 ? `${Math.floor(shieldCost/1000000)}M` : `${shieldCost}`, {
      fontSize: '8px',
      fill: this.playerCoins >= shieldCost ? '#00ff88' : '#ff6666'
    });
    shieldCostText.setOrigin(0.5);
    shieldCostText.setDepth(10);
    shieldCostText.setVisible(false);

    shieldUpCard.on('pointerdown', () => {
      if (this.playerCoins >= shieldCost && this.upgrades.shield < 5) {
        this.playerCoins -= shieldCost;
        this.upgrades.shield++;
        localStorage.setItem('cosmicRunnerCoins', this.playerCoins);
        localStorage.setItem('cosmicRunnerUpgrades', JSON.stringify(this.upgrades));
        this.scene.restart();
      }
    });

    // Weapon Upgrade
    const weaponX = (this.gameWidth * 3) / 4;
    const weaponCard = this.add.rectangle(weaponX, upgradesY + 60, 80, 60, 0x1a1a2e);
    weaponCard.setStrokeStyle(2, this.upgrades.weapon >= 3 ? 0x00ff88 : 0xff6666);
    weaponCard.setDepth(6);
    weaponCard.setInteractive({ useHandCursor: true });
    weaponCard.setVisible(false);

    const weaponText = this.add.text(weaponX, upgradesY + 45, 'WEAPON', {
      fontSize: '10px',
      fill: '#ffffff',
      fontStyle: 'bold'
    });
    weaponText.setOrigin(0.5);
    weaponText.setDepth(10);
    weaponText.setVisible(false);

    const weaponLevel = this.add.text(weaponX, upgradesY + 55, `Lv.${this.upgrades.weapon}`, {
      fontSize: '8px',
      fill: '#ffff00'
    });
    weaponLevel.setOrigin(0.5);
    weaponLevel.setDepth(10);
    weaponLevel.setVisible(false);

    const weaponCost = 300 * (this.upgrades.weapon + 1);
    const weaponCostText = this.add.text(weaponX, upgradesY + 75, weaponCost >= 1000000 ? `${Math.floor(weaponCost/1000000)}M` : `${weaponCost}`, {
      fontSize: '8px',
      fill: this.playerCoins >= weaponCost ? '#00ff88' : '#ff6666'
    });
    weaponCostText.setOrigin(0.5);
    weaponCostText.setDepth(10);
    weaponCostText.setVisible(false);

    weaponCard.on('pointerdown', () => {
      if (this.playerCoins >= weaponCost && this.upgrades.weapon < 5) {
        this.playerCoins -= weaponCost;
        this.upgrades.weapon++;
        localStorage.setItem('cosmicRunnerCoins', this.playerCoins);
        localStorage.setItem('cosmicRunnerUpgrades', JSON.stringify(this.upgrades));
        this.scene.restart();
      }
    });

    // Buy Shield (Consumable)
    const buyShieldX = this.gameWidth / 2;
    const buyShieldY = upgradesY + 140;
    const buyShieldCard = this.add.rectangle(buyShieldX, buyShieldY, 80, 60, 0x1a1a2e);
    buyShieldCard.setStrokeStyle(2, 0x00ff88);
    buyShieldCard.setDepth(6);
    buyShieldCard.setInteractive({ useHandCursor: true });
    buyShieldCard.setVisible(false);

    const buyShieldText = this.add.text(buyShieldX, buyShieldY - 15, '🛡️ BUY', {
      fontSize: '10px',
      fill: '#ffffff',
      fontStyle: 'bold'
    });
    buyShieldText.setOrigin(0.5);
    buyShieldText.setDepth(10);
    buyShieldText.setVisible(false);

    const buyShieldSubText = this.add.text(buyShieldX, buyShieldY - 5, 'SHIELD', {
      fontSize: '8px',
      fill: '#00ff88',
      fontStyle: 'bold'
    });
    buyShieldSubText.setOrigin(0.5);
    buyShieldSubText.setDepth(10);
    buyShieldSubText.setVisible(false);

    const shieldPurchaseCost = 50;
    const buyShieldCostText = this.add.text(buyShieldX, buyShieldY + 15, `${shieldPurchaseCost}`, {
      fontSize: '10px',
      fill: this.playerCoins >= shieldPurchaseCost ? '#00ff88' : '#ff6666',
      fontStyle: 'bold'
    });
    buyShieldCostText.setOrigin(0.5);
    buyShieldCostText.setDepth(10);
    buyShieldCostText.setVisible(false);

    buyShieldCard.on('pointerdown', () => {
      this.purchaseShield(shieldPurchaseCost);
    });

    // Add upgrade items to the upgradeItems array
    this.upgradeItems.push(
      speedCard, speedText, speedLevel, speedCostText,
      shieldUpCard, shieldUpText, shieldLevel, shieldCostText,
      weaponCard, weaponText, weaponLevel, weaponCostText,
      buyShieldCard, buyShieldText, buyShieldSubText, buyShieldCostText
    );

    // ===== FOOTER: PLAY BUTTON =====
    this.playBtn = this.add.rectangle(this.gameWidth / 2, this.gameHeight - 150, 180, 50, 0x00ff88); // Moved higher to ensure no overlap with shop
    this.playBtn.setInteractive({ useHandCursor: true });
    this.playBtn.setDepth(9);

    this.playText = this.add.text(this.gameWidth / 2, this.gameHeight - 150, '▶ PLAY', { // Moved higher to ensure no overlap with shop
      fontSize: '24px',
      fill: '#000000',
      fontStyle: 'bold'
    });
    this.playText.setOrigin(0.5);
    this.playText.setDepth(10);

    const handlePlay = () => {
      this.scene.stop();
      this.scene.start('GameScene');
    };

    this.playBtn.on('pointerdown', handlePlay);
    this.playBtn.on('pointerover', () => {
      this.playBtn.setScale(1.08);
      this.playBtn.setFillStyle(0x00ffaa);
    });
    this.playBtn.on('pointerout', () => {
      this.playBtn.setScale(1);
      this.playBtn.setFillStyle(0x00ff88);
    });

    // Initial UI positioning for responsive design
    this.repositionUI();
    } catch (e) {
      console.error('MenuScene.create() error', e);
      const errText = this.add.text((this.gameWidth || 200) / 2, (this.gameHeight || 120) / 2, `ERROR: ${e.message}`, {
        fontSize: '18px',
        fill: '#ff4444',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 2,
        wordWrap: { width: Math.min(this.gameWidth, 600) }
      });
      errText.setOrigin(0.5);
      errText.setDepth(99);
    }
  }

  handleResize(gameSize) {
    // Avoid handling resize if the scene is not active (e.g., during teardown)
    if (this.scene && typeof this.scene.isActive === 'function' && !this.scene.isActive()) return;
    this.gameWidth = gameSize.width;
    this.gameHeight = gameSize.height;
    this.repositionUI();
  }

  repositionUI() {
    // Responsive font sizing and layout
    const isMobile = this.gameWidth <= 480 || this.gameHeight <= 600;
    const margin = Math.min(this.gameWidth * 0.03, 20);
    const titleY = margin + 10;

    // Header controls
    if (this.coinsBg && this.coinsText) {
      if (isMobile) {
        this.coinsBg.setPosition(margin + 30, titleY);
        this.coinsText.setPosition(margin + 30, titleY);
        this.coinsText.setFontSize('14px');
      } else {
        this.coinsBg.setPosition(100, 40);
        this.coinsText.setPosition(100, 40);
        this.coinsText.setFontSize('18px');
      }
    }

    if (this.shieldsBg && this.shieldsText) {
      if (isMobile) {
        this.shieldsBg.setPosition(this.gameWidth - (margin + 30), titleY);
        this.shieldsText.setPosition(this.gameWidth - (margin + 30), titleY);
        this.shieldsText.setFontSize('14px');
      } else {
        this.shieldsBg.setPosition(this.gameWidth - 100, 40);
        this.shieldsText.setPosition(this.gameWidth - 100, 40);
        this.shieldsText.setFontSize('18px');
      }
    }

    if (this.musicBg && this.musicText) {
      if (isMobile) {
        this.musicBg.setPosition(this.gameWidth - (margin + 90), titleY);
        this.musicText.setPosition(this.gameWidth - (margin + 90), titleY);
        this.musicText.setFontSize('12px');
      } else {
        this.musicBg.setPosition(this.gameWidth - 250, 40);
        this.musicText.setPosition(this.gameWidth - 250, 40);
        this.musicText.setFontSize('14px');
      }
    }

    if (this.musicVolMinus && this.musicVolPlus && this.musicVolText) {
      if (isMobile) {
        this.musicVolMinus.setPosition(this.gameWidth - (margin + 140), titleY);
        this.musicVolPlus.setPosition(this.gameWidth - (margin + 100), titleY);
        this.musicVolText.setPosition(this.gameWidth - (margin + 120), titleY);
      } else {
        this.musicVolMinus.setPosition(this.gameWidth - 190, 40);
        this.musicVolPlus.setPosition(this.gameWidth - 150, 40);
        this.musicVolText.setPosition(this.gameWidth - 170, 40);
      }
    }

    // Shop button and play button placement
    const contentY = Math.max(120, this.gameHeight * 0.12);
    if (this.shopBtnBg && this.shopBtnText) {
      this.shopBtnBg.setPosition(this.gameWidth / 2, contentY + 20);
      this.shopBtnText.setPosition(this.gameWidth / 2, contentY + 20);
      this.shopBtnText.setFontSize(isMobile ? '18px' : '20px');
    }

    if (this.playBtn && this.playText) {
      this.playBtn.setPosition(this.gameWidth / 2, this.gameHeight - (isMobile ? 120 : 150));
      this.playText.setPosition(this.gameWidth / 2, this.gameHeight - (isMobile ? 120 : 150));
      this.playText.setFontSize(isMobile ? '20px' : '24px');
      this.playBtn.setScale(isMobile ? 1.1 : 1);
    }

    // Shop panel adjustments when expanded
    if (this.shopBg && typeof this.shopBg.setSize === 'function' && this.shopBg.geom) {
      if (this.shopExpanded) {
        const w = isMobile ? this.gameWidth - 40 : this.gameWidth - 80;
        const h = isMobile ? this.gameHeight - 220 : 450;
        this.shopBg.setSize(w, h);
        this.shopBg.setPosition(this.gameWidth / 2, contentY + h / 2 + 10);
      } else {
        this.shopBg.setSize(this.gameWidth - 40, 450);
        this.shopBg.setPosition(this.gameWidth / 2, contentY + 300);
      }
    } else if (this.shopBg && typeof this.shopBg.setSize === 'function' && !this.shopBg.geom) {
      // During teardown/scene transitions geom can be null; avoid calling setSize
      // and warn in debug builds.
      if (window && window.location && window.location.hostname === 'localhost') {
        // eslint-disable-next-line no-console
        console.warn('MenuScene.repositionUI: shopBg exists but geom is null; skipping setSize to avoid exception');
      }
    }

    if (this.upgradeBg && typeof this.upgradeBg.setSize === 'function' && this.upgradeBg.geom) {
      if (this.shopExpanded) {
        const w = isMobile ? this.gameWidth - 40 : this.gameWidth - 80;
        const h = isMobile ? this.gameHeight - 220 : 450;
        this.upgradeBg.setSize(w, h);
        this.upgradeBg.setPosition(this.gameWidth / 2, contentY + h / 2 + 10);
      } else {
        this.upgradeBg.setSize(this.gameWidth - 40, 450);
        this.upgradeBg.setPosition(this.gameWidth / 2, contentY + 300);
      }
    } else if (this.upgradeBg && typeof this.upgradeBg.setSize === 'function' && !this.upgradeBg.geom) {
      if (window && window.location && window.location.hostname === 'localhost') {
        // eslint-disable-next-line no-console
        console.warn('MenuScene.repositionUI: upgradeBg exists but geom is null; skipping setSize to avoid exception');
      }
    }

    // Reflow shop items for mobile - simple single column layout
    if (isMobile && this.shopExpanded) {
      const items = this.currentTab === 'ships' ? this.shopItems : this.upgradeItems;
      let y = contentY + 80;
      const x = this.gameWidth / 2;
      items.forEach((item, idx) => {
        if (item.setPosition) item.setPosition(x, y + idx * 70);
      });
    } else if (this.shopExpanded) {
      // Desktop grid layout - keep previous appearance
      // (We rely on original positions when created)
    }

    // Reposition pagination dots if present
    if (this.paginationDots && this.paginationDots.length) {
      const dotSpacing = 14;
      const paginationY = (this.shipGridStartY || contentY + 150) + (this.shipSpacingY || 135) + 30;
      const paginationStartX = this.gameWidth / 2 - ((this.paginationDots.length - 1) * dotSpacing) / 2;
      this.paginationDots.forEach((dot, idx) => {
        dot.setPosition(paginationStartX + idx * dotSpacing, paginationY);
      });
    }
  }

  update(time, delta) {
    // Animate menu stars (simple downward parallax)
    if (this.menuStars && this.menuStars.length) {
      this.menuStars.forEach(s => {
        s.sprite.y += (s.speed * delta) / 1000;
        // Twinkle alpha
        const a = 0.5 + Math.sin((time + s.sprite.x) / 300 + s.size) * 0.2;
        s.sprite.setAlpha(Phaser.Math.Clamp(a, 0.3, 0.9));
        if (s.sprite.y > this.gameHeight + 10) {
          s.sprite.y = -10;
          s.sprite.x = Phaser.Math.Between(0, this.gameWidth);
        }
      });
    }
  }

  drawModernSpaceship(x, y, designIndex, isUnlocked) {
    const graphics = this.make.graphics({ x, y, add: true });
    graphics.setDepth(8);
    graphics.setAlpha(isUnlocked ? 1 : 0.6);
    graphics.setScale(0.6);

    if (designIndex === 0) {
      this.drawClassicFighterShop(graphics);
    } else if (designIndex === 1) {
      this.drawPhantomRacerShop(graphics);
    } else if (designIndex === 2) {
      this.drawInfernoBomberShop(graphics);
    } else if (designIndex === 3) {
      this.drawQuantumShipShop(graphics);
    } else if (designIndex === 4) {
      this.drawNebulaCruiserShop(graphics);
    } else if (designIndex === 5) {
      this.drawStormFighterShop(graphics);
    } else if (designIndex === 6) {
      this.drawCosmosDestroyerShop(graphics);
    } else if (designIndex === 7) {
      this.drawTitanBattleshipShop(graphics);
    } else if (designIndex === 8) {
      this.drawLegendaryShipShop(graphics);
    }

    return graphics;
  }

  drawClassicFighterShop(g) {
    g.fillStyle(0x00d4ff, 1);
    g.beginPath();
    g.moveTo(-15, -12);
    g.lineTo(0, -20);
    g.lineTo(15, -12);
    g.lineTo(18, 8);
    g.lineTo(0, 14);
    g.lineTo(-18, 8);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, 0x00ffff, 1);
    g.strokePath();

    g.fillStyle(0xffff00, 1);
    g.fillCircle(0, -14, 4);
    g.fillStyle(0xff6600, 1);
    g.fillRect(-5, 10, 2, 6);
    g.fillRect(3, 10, 2, 6);
  }

  drawPhantomRacerShop(g) {
    g.fillStyle(0xff00ff, 1);
    g.beginPath();
    g.moveTo(-12, -14);
    g.lineTo(0, -20);
    g.lineTo(12, -14);
    g.lineTo(16, 6);
    g.lineTo(0, 12);
    g.lineTo(-16, 6);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, 0xff88ff, 1);
    g.strokePath();

    g.fillStyle(0x00ffff, 1);
    g.fillCircle(0, -12, 3);
    g.fillStyle(0xff6600, 1);
    g.beginPath();
    g.moveTo(-6, 12);
    g.lineTo(6, 12);
    g.lineTo(3, 16);
    g.lineTo(-3, 16);
    g.closePath();
    g.fillPath();
  }

  drawInfernoBomberShop(g) {
    g.fillStyle(0xffaa00, 1);
    g.beginPath();
    g.moveTo(-14, -12);
    g.lineTo(0, -20);
    g.lineTo(14, -12);
    g.lineTo(16, 8);
    g.lineTo(0, 14);
    g.lineTo(-16, 8);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, 0xffdd00, 1);
    g.strokePath();

    g.fillStyle(0xffff00, 1);
    g.fillCircle(0, -12, 4);
    g.fillStyle(0xff3333, 1);
    g.fillRect(-8, 4, 3, 6);
    g.fillRect(5, 4, 3, 6);
    g.fillStyle(0xff6600, 1);
    g.fillRect(-5, 10, 2, 5);
    g.fillRect(0, 10, 2, 5);
    g.fillRect(3, 10, 2, 5);
  }

  drawQuantumShipShop(g) {
    g.fillStyle(0x00ff88, 1);
    g.beginPath();
    g.moveTo(-12, -14);
    g.lineTo(0, -20);
    g.lineTo(12, -14);
    g.lineTo(14, 6);
    g.lineTo(0, 12);
    g.lineTo(-14, 6);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, 0x00ffaa, 1);
    g.strokePath();

    g.lineStyle(1, 0x00ffaa, 0.4);
    g.strokeCircle(0, 0, 14);
    g.fillStyle(0x00ffff, 1);
    g.fillCircle(0, -10, 3);
    g.fillStyle(0xff6600, 1);
    g.beginPath();
    g.moveTo(-5, 12);
    g.lineTo(5, 12);
    g.lineTo(3, 16);
    g.lineTo(-3, 16);
    g.closePath();
    g.fillPath();
  }

  drawNebulaCruiserShop(g) {
    // Premium purple/blue nebula design with particle effects
    g.fillStyle(0x6600ff, 1);
    g.beginPath();
    g.moveTo(-16, -10);
    g.lineTo(0, -18);
    g.lineTo(16, -10);
    g.lineTo(18, 8);
    g.lineTo(0, 16);
    g.lineTo(-18, 8);
    g.closePath();
    g.fillPath();
    g.lineStyle(3, 0x9900ff, 1);
    g.strokePath();

    // Energy rings
    g.lineStyle(2, 0x00aaff, 0.6);
    g.strokeCircle(0, 0, 12);
    g.strokeCircle(0, 0, 16);

    g.fillStyle(0xffaaff, 1);
    g.fillCircle(0, -12, 4);
    g.fillStyle(0x00ffff, 1);
    g.fillRect(-6, 12, 3, 8);
    g.fillRect(3, 12, 3, 8);

    // Particle trail effect
    g.fillStyle(0x9900ff, 0.4);
    g.fillCircle(-20, 4, 3);
    g.fillCircle(20, 4, 3);
  }

  drawStormFighterShop(g) {
    // Electric blue storm design with lightning effects
    g.fillStyle(0x0088ff, 1);
    g.beginPath();
    g.moveTo(-14, -12);
    g.lineTo(0, -20);
    g.lineTo(14, -12);
    g.lineTo(16, 10);
    g.lineTo(0, 18);
    g.lineTo(-16, 10);
    g.closePath();
    g.fillPath();
    g.lineStyle(3, 0x00ccff, 1);
    g.strokePath();

    // Lightning bolts
    g.lineStyle(2, 0xffff00, 1);
    g.beginPath();
    g.moveTo(-8, -8);
    g.lineTo(-4, -8);
    g.lineTo(-6, -4);
    g.lineTo(-2, -4);
    g.strokePath();

    g.beginPath();
    g.moveTo(8, -8);
    g.lineTo(4, -8);
    g.lineTo(6, -4);
    g.lineTo(2, -4);
    g.strokePath();

    g.fillStyle(0xffffff, 1);
    g.fillCircle(0, -14, 5);
    g.fillStyle(0xffaa00, 1);
    g.fillRect(-4, 14, 2, 6);
    g.fillRect(2, 14, 2, 6);
  }

  drawCosmosDestroyerShop(g) {
    // Golden destroyer with cosmic patterns
    g.fillStyle(0xffaa00, 1);
    g.beginPath();
    g.moveTo(-18, -8);
    g.lineTo(0, -16);
    g.lineTo(18, -8);
    g.lineTo(20, 12);
    g.lineTo(0, 20);
    g.lineTo(-20, 12);
    g.closePath();
    g.fillPath();
    g.lineStyle(3, 0xffdd00, 1);
    g.strokePath();

    // Cosmic symbols
    g.lineStyle(2, 0xffffff, 0.8);
    g.strokeCircle(0, 0, 10);
    g.beginPath();
    g.moveTo(-6, -6);
    g.lineTo(6, 6);
    g.moveTo(6, -6);
    g.lineTo(-6, 6);
    g.strokePath();

    g.fillStyle(0xffff00, 1);
    g.fillCircle(0, -10, 4);
    g.fillStyle(0xff6600, 1);
    g.fillRect(-8, 16, 4, 8);
    g.fillRect(4, 16, 4, 8);
    g.fillRect(-2, 16, 4, 8);
  }

  drawTitanBattleshipShop(g) {
    // Massive battleship with heavy armor
    g.fillStyle(0x666666, 1);
    g.beginPath();
    g.moveTo(-20, -6);
    g.lineTo(0, -14);
    g.lineTo(20, -6);
    g.lineTo(22, 14);
    g.lineTo(0, 22);
    g.lineTo(-22, 14);
    g.closePath();
    g.fillPath();
    g.lineStyle(4, 0x999999, 1);
    g.strokePath();

    // Armor plating
    g.fillStyle(0xaaaaaa, 1);
    g.fillRect(-16, -2, 6, 4);
    g.fillRect(10, -2, 6, 4);
    g.fillRect(-6, 8, 12, 6);

    g.fillStyle(0xff4444, 1);
    g.fillCircle(0, -8, 5);
    g.fillStyle(0xffaa00, 1);
    g.fillRect(-10, 18, 3, 10);
    g.fillRect(-3, 18, 3, 10);
    g.fillRect(4, 18, 3, 10);
    g.fillRect(7, 18, 3, 10);
  }

  drawLegendaryShipShop(g) {
    // Ultimate legendary design with rainbow effects
    g.fillStyle(0xff0088, 1);
    g.beginPath();
    g.moveTo(-16, -12);
    g.lineTo(0, -20);
    g.lineTo(16, -12);
    g.lineTo(18, 10);
    g.lineTo(0, 18);
    g.lineTo(-18, 10);
    g.closePath();
    g.fillPath();
    g.lineStyle(3, 0xff44aa, 1);
    g.strokePath();

    // Rainbow aura
    g.lineStyle(2, 0x00ff00, 0.5);
    g.strokeCircle(0, 0, 14);
    g.lineStyle(2, 0x0000ff, 0.5);
    g.strokeCircle(0, 0, 16);
    g.lineStyle(2, 0xff0000, 0.5);
    g.strokeCircle(0, 0, 18);

    g.fillStyle(0xffffff, 1);
    g.fillCircle(0, -14, 6);
    g.fillStyle(0xffff00, 0.8);
    g.fillCircle(0, -14, 4);

    // Legendary weapons
    g.fillStyle(0xffaa00, 1);
    g.fillRect(-12, 14, 4, 12);
    g.fillRect(-4, 14, 4, 12);
    g.fillRect(4, 14, 4, 12);
    g.fillRect(8, 14, 4, 12);

    // Crown effect
    g.fillStyle(0xffd700, 1);
    g.beginPath();
    g.moveTo(-8, -16);
    g.lineTo(-4, -20);
    g.lineTo(0, -16);
    g.lineTo(4, -20);
    g.lineTo(8, -16);
    g.lineTo(6, -12);
    g.lineTo(-6, -12);
    g.closePath();
    g.fillPath();
  }

  drawShieldGraphic(x, y, visibility) {
    const graphics = this.make.graphics({ x, y, add: true });
    graphics.setDepth(8);
    graphics.setScale(0.7);

    // Shield rings
    graphics.lineStyle(3, 0x00ff88, 1);
    graphics.strokeCircle(0, 0, 18);
    graphics.lineStyle(2, 0x00ff88, 0.7);
    graphics.strokeCircle(0, 0, 12);
    graphics.lineStyle(1, 0x00ff88, 0.4);
    graphics.strokeCircle(0, 0, 6);

    // Center glow
    graphics.fillStyle(0x00ffff, 0.6);
    graphics.fillCircle(0, 0, 4);
  }

  purchaseShip(shipIndex, cost, shipName) {
    if (this.playerCoins >= cost) {
      this.playerCoins -= cost;
      this.unlockedShips[shipIndex] = true;

      localStorage.setItem('cosmicRunnerCoins', this.playerCoins.toString());
      localStorage.setItem('cosmicRunnerUnlockedShips', JSON.stringify(this.unlockedShips));

      const msg = this.add.text(this.gameWidth / 2, 100, `✓ ${shipName} Unlocked!`, {
        fontSize: '28px',
        fill: '#00ff88',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 2
      });
      msg.setOrigin(0.5);
      msg.setDepth(30);
      msg.setAlpha(0);

      this.tweens.add({
        targets: msg,
        alpha: 1,
        duration: 200
      });

      this.time.delayedCall(800, () => {
        this.scene.restart();
      });
    } else {
      const msg = this.add.text(this.gameWidth / 2, 100, '✗ Not Enough Coins!', {
        fontSize: '28px',
        fill: '#ff3333',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 2
      });
      msg.setOrigin(0.5);
      msg.setDepth(30);
      msg.setAlpha(0);

      this.tweens.add({
        targets: msg,
        alpha: 1,
        duration: 200,
        onComplete: () => {
          this.tweens.add({
            targets: msg,
            alpha: 0,
            duration: 200,
            delay: 1500,
            onComplete: () => msg.destroy()
          });
        }
      });
    }
  }

  purchaseShield(cost) {
    if (this.playerCoins >= cost) {
      this.playerCoins -= cost;
      this.playerShields += 1;

      localStorage.setItem('cosmicRunnerCoins', this.playerCoins.toString());
      localStorage.setItem('cosmicRunnerPlayerShields', this.playerShields.toString());

      const msg = this.add.text(this.gameWidth / 2, 100, `✓ Shield Purchased!`, {
        fontSize: '28px',
        fill: '#00ff88',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 2
      });
      msg.setOrigin(0.5);
      msg.setDepth(30);
      msg.setAlpha(0);

      this.tweens.add({
        targets: msg,
        alpha: 1,
        duration: 200
      });

      this.time.delayedCall(800, () => {
        this.scene.restart();
      });
    } else {
      const msg = this.add.text(this.gameWidth / 2, 100, '✗ Not Enough Coins!', {
        fontSize: '28px',
        fill: '#ff3333',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 2
      });
      msg.setOrigin(0.5);
      msg.setDepth(30);
      msg.setAlpha(0);

      this.tweens.add({
        targets: msg,
        alpha: 1,
        duration: 200,
        onComplete: () => {
          this.tweens.add({
            targets: msg,
            alpha: 0,
            duration: 200,
            delay: 1500,
            onComplete: () => msg.destroy()
          });
        }
      });
    }
  }

  createStarfield() {
    // Create dynamic multi-layer starfield with parallax
    this.menuStars = [];
    const layers = [ { count: 40, speed: 10, size: 1 }, { count: 20, speed: 30, size: 2 }, { count: 8, speed: 60, size: 3 } ];
    layers.forEach(layer => {
      for (let i = 0; i < layer.count; i++) {
        const x = Phaser.Math.Between(0, this.gameWidth);
        const y = Phaser.Math.Between(0, this.gameHeight);
        const starSprite = this.add.circle(x, y, layer.size, 0xffffff);
        starSprite.setDepth(0);
        starSprite.setAlpha(0.6 + Math.random() * 0.4);
        this.menuStars.push({ sprite: starSprite, speed: layer.speed, size: layer.size });
      }
    });
  }

  getHighScores() {
    const stored = localStorage.getItem('cosmicRunnerHighScores');
    if (stored) {
      return JSON.parse(stored).sort((a, b) => b - a).slice(0, 3);
    }
    return [];
  }

  getPlayerCoins() {
    const stored = localStorage.getItem('cosmicRunnerCoins');
    return stored ? parseInt(stored) : 0;
  }

  getPlayerShields() {
    const stored = localStorage.getItem('cosmicRunnerPlayerShields');
    return stored ? parseInt(stored) : 0;
  }

  initializeStartingCoins() {
    const hasVisitedBefore = localStorage.getItem('cosmicRunnerVisited') === 'true';
    if (!hasVisitedBefore) {
      // First time player - give 500 starting coins
      localStorage.setItem('cosmicRunnerCoins', '500');
      localStorage.setItem('cosmicRunnerVisited', 'true');
    }
  }

  selectShip(shipIndex, shipName) {
    localStorage.setItem('cosmicRunnerSelectedShip', shipIndex.toString());
    
    const msg = this.add.text(this.gameWidth / 2, 100, `✓ ${shipName} Selected!`, {
      fontSize: '28px',
      fill: '#00ff88',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 2
    });
    msg.setOrigin(0.5);
    msg.setDepth(30);
    msg.setAlpha(0);

    this.tweens.add({
      targets: msg,
      alpha: 1,
      duration: 200
    });

    this.time.delayedCall(800, () => {
      this.scene.restart();
    });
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
}
