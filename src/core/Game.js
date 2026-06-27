import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { FilmPass } from 'three/examples/jsm/postprocessing/FilmPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js'
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { PhysicsWorld } from './PhysicsWorld.js'
import { AssetManager } from './AssetManager.js'
import { InputManager, inputManager } from './InputManager.js'
import { GameState } from '../utils/Constants.js'
import { PlayerController } from '../player/PlayerController.js'
import { WeaponManager } from '../player/WeaponManager.js'
import { EnemyManager } from '../entities/EnemyManager.js'
import { VehicleManager } from '../entities/VehicleManager.js'
import { EffectManager } from '../effects/EffectManager.js'
import { AudioManager } from '../audio/AudioManager.js'
import { UIManager } from '../ui/UIManager.js'

export class Game {
  constructor(canvas) {
    this.canvas = canvas
    this.state = GameState.LOADING
    this.clock = new THREE.Clock()
    this.deltaTime = 0
    this.time = 0
    this.frameId = null
    
    this.initRenderer()
    this.initScene()
    this.initCamera()
    this.initPhysics()
    this.initManagers()
    this.initPostProcessing()
    this.initLighting()
    this.initEventListeners()
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    })
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.physicallyCorrectLights = true
  }

  initScene() {
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x1a1a2e)
    this.scene.fog = new THREE.FogExp2(0x1a1a2e, 0.003)
  }

  initCamera() {
    this.camera = new THREE.PerspectiveCamera(85, window.innerWidth / window.innerHeight, 0.05, 500)
    this.camera.position.set(0, 1.7, 0)
  }

  initPhysics() {
    this.physics = new PhysicsWorld()
  }

  initManagers() {
    this.assets = new AssetManager(this.renderer)
    this.input = inputManager
    this.player = new PlayerController(this)
    this.weapons = new WeaponManager(this)
    this.enemies = new EnemyManager(this)
    this.vehicles = new VehicleManager(this)
    this.effects = new EffectManager(this)
    this.audio = new AudioManager(this)
    this.ui = new UIManager(this)
  }

  initPostProcessing() {
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.3, 0.5, 0.85
    )
    this.composer.addPass(this.bloomPass)
    
    this.vignettePass = new ShaderPass(VignetteShader)
    this.vignettePass.uniforms.offset.value = 0.5
    this.vignettePass.uniforms.darkness.value = 1.2
    this.composer.addPass(this.vignettePass)
    
    this.filmPass = new FilmPass(0.15, 0.02, 648, false)
    this.composer.addPass(this.filmPass)
    
    this.fxaaPass = new ShaderPass(FXAAShader)
    this.fxaaPass.material.uniforms.resolution.value.set(1 / window.innerWidth, 1 / window.innerHeight)
    this.composer.addPass(this.fxaaPass)
    
    this.outputPass = new OutputPass()
    this.composer.addPass(this.outputPass)
  }

  initLighting() {
    const ambient = new THREE.AmbientLight(0x404060, 0.3)
    this.scene.add(ambient)
    
    this.sunLight = new THREE.DirectionalLight(0xffffee, 2.5)
    this.sunLight.position.set(50, 100, 50)
    this.sunLight.castShadow = true
    this.sunLight.shadow.mapSize.width = 2048
    this.sunLight.shadow.mapSize.height = 2048
    this.sunLight.shadow.camera.near = 1
    this.sunLight.shadow.camera.far = 200
    this.sunLight.shadow.camera.left = -50
    this.sunLight.shadow.camera.right = 50
    this.sunLight.shadow.camera.top = 50
    this.sunLight.shadow.camera.bottom = -50
    this.sunLight.shadow.bias = -0.0005
    this.sunLight.shadow.normalBias = 0.02
    this.scene.add(this.sunLight)
    
    this.hemiLight = new THREE.HemisphereLight(0x88aaff, 0x443322, 0.5)
    this.scene.add(this.hemiLight)
  }

  initEventListeners() {
    window.addEventListener('resize', this.onResize.bind(this))
    window.addEventListener('visibilitychange', this.onVisibilityChange.bind(this))
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.composer.setSize(window.innerWidth, window.innerHeight)
    this.fxaaPass.material.uniforms.resolution.value.set(1 / window.innerWidth, 1 / window.innerHeight)
    this.ui.onResize()
  }

  onVisibilityChange() {
    if (document.hidden) {
      this.pause()
    }
  }

  async loadAssets() {
    const assetsToLoad = [
      '/assets/models/player/fps_arms.glb',
      '/assets/models/player/fps_arms_gloved.glb',
      '/assets/models/enemies/zombie.glb',
      ...this.getWeaponModelUrls(),
      ...this.getEnvironmentModelUrls()
    ]
    
    await this.assets.preload(assetsToLoad, (progress) => {
      this.ui.updateLoadingProgress(progress)
    })
  }

  getWeaponModelUrls() {
    const weapons = ['blaster-a', 'blaster-b', 'blaster-c', 'blaster-d', 'blaster-e', 'blaster-f']
    return weapons.map(w => `/assets/models/weapons/${w}.glb`)
  }

  getEnvironmentModelUrls() {
    return []
  }

  async start() {
    this.state = GameState.LOADING
    this.ui.showLoadingScreen()
    
    await this.loadAssets()
    await this.player.init()
    await this.weapons.init()
    await this.enemies.init()
    await this.vehicles.init()
    await this.effects.init()
    await this.audio.init()
    await this.ui.init()
    
    this.createLevel()
    
    this.state = GameState.MENU
    this.ui.showMainMenu()
    this.loop()
  }

  createLevel() {
    const groundGeo = new THREE.PlaneGeometry(200, 200, 50, 50)
    const groundMat = new THREE.MeshStandardMaterial({ 
      color: 0x3a3a4a, 
      roughness: 0.9, 
      metalness: 0.1 
    })
    const ground = new THREE.Mesh(groundGeo, groundMat)
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    this.scene.add(ground)
    
    const groundBody = this.physics.createBody({
      mass: 0,
      shape: new CANNON.Box(new CANNON.Vec3(100, 0.5, 100)),
      position: new CANNON.Vec3(0, -0.5, 0),
      collisionFilterGroup: 0x10,
      collisionFilterMask: 0xFFFF
    })
    this.physics.addBody(groundBody)
    
    this.spawnCover()
  }

  spawnCover() {
    const positions = [
      [-10, 0, -10], [10, 0, -10], [0, 0, 15],
      [-20, 0, 5], [20, 0, 5], [-15, 0, -20], [15, 0, -20]
    ]
    
    positions.forEach(([x, y, z]) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(4, 3, 4),
        new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.8, metalness: 0.2 })
      )
      box.position.set(x, 1.5, z)
      box.castShadow = true
      box.receiveShadow = true
      this.scene.add(box)
      
      const body = this.physics.createBody({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(2, 1.5, 2)),
        position: new CANNON.Vec3(x, 1.5, z),
        collisionFilterGroup: 0x10,
        collisionFilterMask: 0xFFFF
      })
      this.physics.addBody(body)
    })
  }

  startGame() {
    this.state = GameState.PLAYING
    this.player.spawn()
    this.weapons.equip('rifle')
    this.enemies.startWave(1)
    this.ui.showHUD()
    this.audio.playMusic('combat')
    this.input.requestPointerLock()
  }

  pause() {
    if (this.state === GameState.PLAYING) {
      this.state = GameState.PAUSED
      this.ui.showPauseMenu()
      this.input.exitPointerLock()
      this.audio.pauseAll()
    }
  }

  resume() {
    if (this.state === GameState.PAUSED) {
      this.state = GameState.PLAYING
      this.ui.hidePauseMenu()
      this.input.requestPointerLock()
      this.audio.resumeAll()
    }
  }

  gameOver() {
    this.state = GameState.GAME_OVER
    this.ui.showGameOver(this.enemies.getScore(), this.enemies.getWave())
    this.input.exitPointerLock()
    this.audio.stopMusic()
  }

  restart() {
    this.enemies.reset()
    this.player.reset()
    this.weapons.reset()
    this.effects.clear()
    this.startGame()
  }

  loop() {
    this.frameId = requestAnimationFrame(this.loop.bind(this))
    
    this.deltaTime = Math.min(this.clock.getDelta(), 0.1)
    this.time += this.deltaTime
    
    this.input.update()
    
    if (this.state === GameState.PLAYING) {
      this.update(this.deltaTime)
    }
    
    this.render()
  }

  update(deltaTime) {
    this.physics.step(deltaTime)
    this.player.update(deltaTime)
    this.weapons.update(deltaTime)
    this.enemies.update(deltaTime)
    this.vehicles.update(deltaTime)
    this.effects.update(deltaTime)
    this.audio.update(deltaTime)
    this.ui.update(deltaTime)
    
    if (this.input.isJustPressed('pause')) {
      this.pause()
    }
  }

  render() {
    this.composer.render()
  }

  getDeltaTime() {
    return this.deltaTime
  }

  getTime() {
    return this.time
  }

  getState() {
    return this.state
  }

  dispose() {
    if (this.frameId) cancelAnimationFrame(this.frameId)
    this.assets.clearCache()
    this.renderer.dispose()
    this.composer.dispose()
  }
}