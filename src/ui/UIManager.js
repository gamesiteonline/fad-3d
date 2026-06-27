export class UIManager {
  constructor(game) {
    this.game = game
    this.container = document.getElementById('app')
    this.hudContainer = null
    this.menuContainer = null
    this.loadingContainer = document.getElementById('loading')
    this.loadBar = document.getElementById('load-bar')
    this.loadText = document.getElementById('load-text')
    
    this.crosshair = null
    this.ammoDisplay = null
    this.healthDisplay = null
    this.waveDisplay = null
    this.scoreDisplay = null
    this.killFeedContainer = null
    this.hitMarkersContainer = null
    this.killFeed = []
    this.weaponNameDisplay = null
    
    this.init()
  }

  init() {
    this.createHUD()
    this.createMenus()
    this.bindEvents()
  }

  createHUD() {
    this.hudContainer = document.createElement('div')
    this.hudContainer.id = 'hud'
    this.hudContainer.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      pointer-events: none; z-index: 100; font-family: 'Courier New', monospace;
      display: none;
    `
    this.hudContainer.innerHTML = `
      <div id="crosshair" style="
        position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
        width: 24px; height: 24px; pointer-events: none; transition: transform 0.1s;
      ">
        <div style="position: absolute; top: 50%; left: 0; width: 12px; height: 2px; background: #fff; transform: translateY(-50%);"></div>
        <div style="position: absolute; top: 50%; right: 0; width: 12px; height: 2px; background: #fff; transform: translateY(-50%);"></div>
        <div style="position: absolute; top: 0; left: 50%; width: 2px; height: 12px; background: #fff; transform: translateX(-50%);"></div>
        <div style="position: absolute; bottom: 0; left: 50%; width: 2px; height: 12px; background: #fff; transform: translateX(-50%);"></div>
        <div style="position: absolute; top: 50%; left: 50%; width: 2px; height: 2px; background: #fff; transform: translate(-50%, -50%); border-radius: 50%;"></div>
      </div>
      <div id="ammo-display" style="
        position: fixed; bottom: 30px; right: 30px; color: #fff; font-size: 1.5rem;
        text-shadow: 0 0 10px #000, 0 0 20px #000; text-align: right;
      ">
        <div id="ammo-current" style="font-size: 2.5rem; font-weight: bold;">30</div>
        <div id="ammo-reserve" style="font-size: 1rem; opacity: 0.7;">/ 120</div>
      </div>
      <div id="weapon-name" style="
        position: fixed; bottom: 100px; right: 30px; color: #fff; font-size: 1rem;
        text-shadow: 0 0 10px #000; text-transform: uppercase; letter-spacing: 0.1em;
      ">RIFLE</div>
      <div id="health-display" style="
        position: fixed; bottom: 30px; left: 30px; color: #fff; font-size: 1rem;
        text-shadow: 0 0 10px #000;
      ">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div style="width: 200px; height: 20px; background: #222; border: 2px solid #444; border-radius: 10px; overflow: hidden;">
            <div id="health-bar" style="width: 100%; height: 100%; background: linear-gradient(90deg, #ff4444, #ff8800); transition: width 0.3s;"></div>
          </div>
          <div id="health-text" style="font-weight: bold; min-width: 40px;">100</div>
        </div>
      </div>
      <div id="wave-display" style="
        position: fixed; top: 30px; left: 50%; transform: translateX(-50%); color: #fff; font-size: 1.2rem;
        text-shadow: 0 0 10px #000; text-align: center;
      ">
        <div id="wave-text">WAVE 1</div>
        <div id="enemies-left" style="font-size: 0.9rem; opacity: 0.8;">Enemies: 5</div>
      </div>
      <div id="score-display" style="
        position: fixed; top: 30px; right: 30px; color: #fff; font-size: 1.5rem;
        text-shadow: 0 0 10px #000; font-weight: bold;
      ">SCORE: 0</div>
      <div id="kill-feed" style="
        position: fixed; top: 100px; right: 30px; color: #fff; font-size: 0.9rem;
        text-shadow: 0 0 10px #000; text-align: right; display: flex; flex-direction: column; gap: 4px;
      "></div>
      <div id="hit-markers" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none;"></div>
    `
    this.container.appendChild(this.hudContainer)
    
    this.crosshair = document.getElementById('crosshair')
    this.ammoCurrent = document.getElementById('ammo-current')
    this.ammoReserve = document.getElementById('ammo-reserve')
    this.weaponNameDisplay = document.getElementById('weapon-name')
    this.healthBar = document.getElementById('health-bar')
    this.healthText = document.getElementById('health-text')
    this.waveText = document.getElementById('wave-text')
    this.enemiesLeft = document.getElementById('enemies-left')
    this.scoreDisplay = document.getElementById('score-display')
    this.killFeedContainer = document.getElementById('kill-feed')
    this.hitMarkersContainer = document.getElementById('hit-markers')
  }

  createMenus() {
    this.menuContainer = document.createElement('div')
    this.menuContainer.id = 'menus'
    this.menuContainer.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0, 0, 0, 0.9); display: none; flex-direction: column;
      align-items: center; justify-content: center; z-index: 200; color: #fff;
      font-family: 'Segoe UI', system-ui, sans-serif;
    `
    this.menuContainer.innerHTML = `
      <div id="main-menu" style="display: none; text-align: center;">
        <h1 style="font-size: 4rem; font-weight: 800; letter-spacing: 0.2em; margin-bottom: 0.5rem; background: linear-gradient(135deg, #ff6b35, #f7931e); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">FAD 3D</h1>
        <p style="font-size: 1.2rem; opacity: 0.7; margin-bottom: 3rem;">First-Person Action Demo</p>
        <button id="btn-start" class="menu-btn">START GAME</button>
        <button id="btn-settings" class="menu-btn" style="margin-top: 1rem;">SETTINGS</button>
        <button id="btn-credits" class="menu-btn" style="margin-top: 1rem;">CREDITS</button>
      </div>
      <div id="pause-menu" style="display: none; text-align: center;">
        <h2 style="font-size: 3rem; margin-bottom: 2rem;">PAUSED</h2>
        <button id="btn-resume" class="menu-btn">RESUME</button>
        <button id="btn-restart" class="menu-btn" style="margin-top: 1rem;">RESTART</button>
        <button id="btn-settings-pause" class="menu-btn" style="margin-top: 1rem;">SETTINGS</button>
        <button id="btn-quit" class="menu-btn" style="margin-top: 1rem;">QUIT TO MENU</button>
      </div>
      <div id="game-over-menu" style="display: none; text-align: center;">
        <h2 style="font-size: 3rem; margin-bottom: 1rem; color: #ff4444;">GAME OVER</h2>
        <div id="final-score" style="font-size: 2rem; margin-bottom: 1rem;">Wave: 1 | Score: 0</div>
        <button id="btn-retry" class="menu-btn">TRY AGAIN</button>
        <button id="btn-menu" class="menu-btn" style="margin-top: 1rem;">MAIN MENU</button>
      </div>
      <div id="wave-complete-menu" style="display: none; text-align: center;">
        <h2 style="font-size: 3rem; margin-bottom: 1rem; color: #44ff44;">WAVE COMPLETE</h2>
        <div id="wave-stats" style="font-size: 1.5rem; margin-bottom: 2rem;"></div>
        <button id="btn-next-wave" class="menu-btn">NEXT WAVE</button>
      </div>
      <div id="victory-menu" style="display: none; text-align: center;">
        <h2 style="font-size: 3rem; margin-bottom: 1rem; color: #ffdd00;">VICTORY!</h2>
        <div id="victory-stats" style="font-size: 1.5rem; margin-bottom: 2rem;"></div>
        <button id="btn-play-again" class="menu-btn">PLAY AGAIN</button>
      </div>
      <div id="settings-menu" style="display: none; text-align: center; max-width: 400px;">
        <h2 style="font-size: 2rem; margin-bottom: 2rem;">SETTINGS</h2>
        <div style="display: flex; flex-direction: column; gap: 1rem; text-align: left;">
          <label>Master Volume <input type="range" id="vol-master" min="0" max="1" step="0.1" value="0.8" style="width: 100%;"></label>
          <label>SFX Volume <input type="range" id="vol-sfx" min="0" max="1" step="0.1" value="0.7" style="width: 100%;"></label>
          <label>Music Volume <input type="range" id="vol-music" min="0" max="1" step="0.1" value="0.5" style="width: 100%;"></label>
          <label>Mouse Sensitivity <input type="range" id="sens-mouse" min="0.1" max="3" step="0.1" value="1" style="width: 100%;"></label>
          <label>FOV <input type="range" id="fov" min="60" max="120" step="1" value="85" style="width: 100%;"></label>
          <label><input type="checkbox" id="toggle-bloom" checked> Bloom Effect</label>
          <label><input type="checkbox" id="toggle-vignette" checked> Vignette</label>
          <label><input type="checkbox" id="toggle-film" checked> Film Grain</label>
        </div>
        <button id="btn-back-settings" class="menu-btn" style="margin-top: 2rem;">BACK</button>
      </div>
    `
    this.container.appendChild(this.menuContainer)
    
    this.bindMenuEvents()
  }

  bindMenuEvents() {
    document.getElementById('btn-start').addEventListener('click', () => this.game.startGame())
    document.getElementById('btn-resume').addEventListener('click', () => this.game.resume())
    document.getElementById('btn-restart').addEventListener('click', () => this.game.restart())
    document.getElementById('btn-retry').addEventListener('click', () => this.game.restart())
    document.getElementById('btn-menu').addEventListener('click', () => this.showMainMenu())
    document.getElementById('btn-quit').addEventListener('click', () => this.showMainMenu())
    document.getElementById('btn-next-wave').addEventListener('click', () => this.hideAllMenus())
    document.getElementById('btn-play-again').addEventListener('click', () => this.game.restart())
    document.getElementById('btn-settings').addEventListener('click', () => this.showSettings())
    document.getElementById('btn-settings-pause').addEventListener('click', () => this.showSettings())
    document.getElementById('btn-back-settings').addEventListener('click', () => this.hideSettings())
    document.getElementById('btn-credits').addEventListener('click', () => this.showCredits())
    
    document.getElementById('vol-master').addEventListener('input', (e) => this.game.audio.setMasterVolume(parseFloat(e.target.value)))
    document.getElementById('vol-sfx').addEventListener('input', (e) => this.game.audio.setSfxVolume(parseFloat(e.target.value)))
    document.getElementById('vol-music').addEventListener('input', (e) => this.game.audio.setMusicVolume(parseFloat(e.target.value)))
  }

  bindEvents() {
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        if (this.game.getState() === 'PLAYING') this.game.pause()
        else if (this.game.getState() === 'PAUSED') this.game.resume()
        else if (this.game.getState() === 'MENU') this.showMainMenu()
      }
    })
  }

  showLoadingScreen() {
    this.loadingContainer.style.display = 'flex'
  }

  hideLoadingScreen() {
    this.loadingContainer.style.display = 'none'
  }

  updateLoadingProgress(progress) {
    this.loadBar.style.width = `${progress * 100}%`
    this.loadText.textContent = `Loading assets... ${Math.round(progress * 100)}%`
  }

  showMainMenu() {
    this.hideAllMenus()
    document.getElementById('main-menu').style.display = 'block'
    this.menuContainer.style.display = 'flex'
    this.hudContainer.style.display = 'none'
    this.game.input.exitPointerLock()
  }

  showPauseMenu() {
    this.hideAllMenus()
    document.getElementById('pause-menu').style.display = 'block'
    this.menuContainer.style.display = 'flex'
    this.hudContainer.style.display = 'none'
  }

  hidePauseMenu() {
    this.menuContainer.style.display = 'none'
    this.hudContainer.style.display = 'block'
  }

  showGameOver(wave, score) {
    this.hideAllMenus()
    document.getElementById('final-score').textContent = `Wave: ${wave} | Score: ${score}`
    document.getElementById('game-over-menu').style.display = 'block'
    this.menuContainer.style.display = 'flex'
    this.hudContainer.style.display = 'none'
  }

  showWaveComplete(wave, score) {
    this.hideAllMenus()
    document.getElementById('wave-stats').textContent = `Wave ${wave} Cleared! Score: ${score}`
    document.getElementById('wave-complete-menu').style.display = 'block'
    this.menuContainer.style.display = 'flex'
  }

  showVictory(score) {
    this.hideAllMenus()
    document.getElementById('victory-stats').textContent = `Final Score: ${score}`
    document.getElementById('victory-menu').style.display = 'block'
    this.menuContainer.style.display = 'flex'
  }

  showSettings() {
    this.hideAllMenus()
    document.getElementById('settings-menu').style.display = 'block'
    this.menuContainer.style.display = 'flex'
  }

  hideSettings() {
    if (this.game.getState() === 'PAUSED') {
      this.showPauseMenu()
    } else {
      this.showMainMenu()
    }
  }

  showCredits() {
    alert('FAD 3D - Built with Three.js, cannon-es, GSAP\nAssets: Kenney, Sketchfab, Custom\nCode: AI Assistant')
  }

  hideAllMenus() {
    document.querySelectorAll('#menus > div').forEach(el => el.style.display = 'none')
  }

  showHUD() {
    this.hudContainer.style.display = 'block'
    this.menuContainer.style.display = 'none'
  }

  updateAmmoUI(ammoInfo) {
    this.ammoCurrent.textContent = ammoInfo.current
    this.ammoReserve.textContent = `/ ${ammoInfo.reserve}`
    if (ammoInfo.isReloading) {
      this.ammoCurrent.style.color = '#ffaa00'
    } else {
      this.ammoCurrent.style.color = ammoInfo.current <= ammoInfo.max * 0.2 ? '#ff4444' : '#fff'
    }
  }

  updateWeaponUI(weaponName, ammoInfo) {
    this.weaponNameDisplay.textContent = weaponName.toUpperCase()
    this.updateAmmoUI(ammoInfo)
  }

  updateHealthUI(health, maxHealth) {
    const percent = Math.max(0, health / maxHealth)
    this.healthBar.style.width = `${percent * 100}%`
    this.healthText.textContent = Math.ceil(health)
    this.healthBar.style.background = percent > 0.5 ? 'linear-gradient(90deg, #44ff44, #88ff88)' : 
                                       percent > 0.25 ? 'linear-gradient(90deg, #ffaa00, #ff8800)' : 
                                       'linear-gradient(90deg, #ff4444, #ff8800)'
  }

  updateWaveUI(wave, enemiesLeft) {
    this.waveText.textContent = `WAVE ${wave}`
    this.enemiesLeft.textContent = `Enemies: ${enemiesLeft}`
  }

  updateScore(score) {
    this.scoreDisplay.textContent = `SCORE: ${score}`
  }

  addKillFeed(killer, victim, weapon) {
    const entry = document.createElement('div')
    entry.style.cssText = 'animation: fadeIn 0.2s; opacity: 1;'
    entry.innerHTML = `<span style="color: #44ff44;">${killer}</span> <span style="opacity: 0.5;">eliminated</span> <span style="color: #ffaa00;">${victim}</span>`
    this.killFeedContainer.prepend(entry)
    this.killFeed.push(entry)
    if (this.killFeed.length > 5) {
      const old = this.killFeed.shift()
      old.style.animation = 'fadeOut 0.3s forwards'
      setTimeout(() => old.remove(), 300)
    }
  }

  createHitMarker(screenX, screenY, isCrit = false) {
    const marker = document.createElement('div')
    marker.style.cssText = `
      position: absolute; left: ${screenX}px; top: ${screenY}px; transform: translate(-50%, -50%);
      width: 20px; height: 20px; pointer-events: none; animation: hitMarker 0.3s ease-out forwards;
    `
    marker.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 20 20">
        <line x1="4" y1="4" x2="8" y2="8" stroke="${isCrit ? '#ffff00' : '#fff'}" stroke-width="2" stroke-linecap="round"/>
        <line x1="16" y1="4" x2="12" y2="8" stroke="${isCrit ? '#ffff00' : '#fff'}" stroke-width="2" stroke-linecap="round"/>
        <line x1="4" y1="16" x2="8" y2="12" stroke="${isCrit ? '#ffff00' : '#fff'}" stroke-width="2" stroke-linecap="round"/>
        <line x1="16" y1="16" x2="12" y2="12" stroke="${isCrit ? '#ffff00' : '#fff'}" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `
    this.hitMarkersContainer.appendChild(marker)
    setTimeout(() => marker.remove(), 300)
  }

  onResize() {}

  update(deltaTime) {}

  dispose() {
    if (this.hudContainer) this.hudContainer.remove()
    if (this.menuContainer) this.menuContainer.remove()
  }
}