import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { EnemyConstants, WaveConfig } from '../utils/Constants.js'
import { createCapsuleBody } from '../core/PhysicsWorld.js'
import { vector3ToCannon, cannonToVector3, randomInCone } from '../utils/MathUtils.js'

export class Enemy {
  constructor(game, config) {
    this.game = game
    this.config = { ...EnemyConstants[config.type.toUpperCase()], ...config }
    this.type = config.type
    this.body = null
    this.model = null
    this.mixer = null
    this.actions = {}
    this.currentAction = null
    
    this.health = this.config.health
    this.maxHealth = this.config.health
    this.isDead = false
    this.isRagdoll = false
    this.ragdollParts = []
    this.ragdollConstraints = []
    
    this.state = 'idle'
    this.target = null
    this.lastAttackTime = 0
    this.attackCooldown = this.config.attackCooldown
    this.path = []
    this.pathIndex = 0
    this.wanderTarget = null
    this.wanderTimer = 0
    
    this.detectionRange = this.config.detectionRange
    this.attackRange = this.config.attackRange
    this.moveSpeed = this.config.speed
    this.damage = this.config.damage
    
    this.lastKnownPlayerPos = null
    this.investigateTimer = 0
  }

  async init(position) {
    await this.loadModel()
    this.createPhysicsBody(position)
    this.setupAnimations()
  }

  async loadModel() {
    try {
      const { scene } = await this.game.assets.loadGLTF(this.getModelUrl(), {
        castShadow: true,
        receiveShadow: true,
        center: true,
        scale: this.config.modelScale || 1
      })
      this.model = scene
      this.game.scene.add(this.model)
    } catch (e) {
      console.warn(`Failed to load enemy model ${this.type}`, e)
      this.createPlaceholderModel()
    }
  }

  getModelUrl() {
    if (this.type === 'MUTANT') return '/assets/models/enemies/zombie.glb'
    return `/assets/models/enemies/${this.type.toLowerCase()}.glb`
  }

  createPlaceholderModel() {
    const geometry = new THREE.CapsuleGeometry(0.4, 1.2, 4, 8)
    const material = new THREE.MeshStandardMaterial({ color: 0xff4444, roughness: 0.8, metalness: 0.1 })
    this.model = new THREE.Mesh(geometry, material)
    this.game.scene.add(this.model)
  }

  createPhysicsBody(position) {
    const height = this.type === 'DRONE' ? 0.8 : 1.8
    const radius = this.type === 'HEAVY' ? 0.5 : 0.4
    
    this.body = createCapsuleBody(radius, height - radius * 2, {
      mass: this.type === 'DRONE' ? 20 : 80,
      position: new CANNON.Vec3(position.x, position.y, position.z),
      material: this.game.physics.materials.enemy,
      collisionFilterGroup: 0x2,
      collisionFilterMask: 0x1 | 0x10 | 0x8 | 0x4 | 0x40,
      linearDamping: 0.9,
      angularDamping: 0.9,
      fixedRotation: true
    })
    
    this.body.userData = { enemy: this, takeDamage: this.takeDamage.bind(this) }
    this.game.physics.addBody(this.body)
  }

  setupAnimations() {
    if (this.model && this.model.animations && this.model.animations.length > 0) {
      this.mixer = new THREE.AnimationMixer(this.model)
      this.model.animations.forEach(clip => {
        const action = this.mixer.clipAction(clip)
        this.actions[clip.name] = action
      })
      this.playAnimation('idle', true)
    }
  }

  playAnimation(name, loop = false) {
    if (!this.actions[name]) return
    const action = this.actions[name]
    if (this.currentAction) {
      this.currentAction.crossFadeTo(action, 0.2, true)
    } else {
      action.play()
    }
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1)
    if (!loop) action.clampWhenFinished = true
    this.currentAction = action
  }

  update(deltaTime) {
    if (this.isDead) {
      this.updateRagdoll(deltaTime)
      return
    }
    
    if (this.mixer) this.mixer.update(deltaTime)
    
    this.updateAI(deltaTime)
    this.updateModelTransform()
  }

  updateAI(deltaTime) {
    const playerPos = this.game.player.getCameraPosition()
    const myPos = new THREE.Vector3(this.body.position.x, this.body.position.y, this.body.position.z)
    const distToPlayer = playerPos.distanceTo(myPos)
    
    const canSeePlayer = this.canSeePlayer(playerPos, myPos)
    
    switch (this.state) {
      case 'idle':
      case 'wander':
        if (canSeePlayer && distToPlayer < this.detectionRange) {
          this.state = 'chase'
          this.target = this.game.player
          this.lastKnownPlayerPos = playerPos.clone()
        } else {
          this.wander(deltaTime)
        }
        break
        
      case 'chase':
        if (canSeePlayer) {
          this.lastKnownPlayerPos = playerPos.clone()
          this.chasePlayer(deltaTime, playerPos)
        } else if (this.lastKnownPlayerPos) {
          this.state = 'investigate'
          this.investigateTimer = 3
        } else {
          this.state = 'wander'
        }
        break
        
      case 'investigate':
        this.investigateTimer -= deltaTime
        this.moveTo(this.lastKnownPlayerPos, deltaTime)
        if (this.investigateTimer <= 0 || myPos.distanceTo(this.lastKnownPlayerPos) < 1) {
          this.state = 'wander'
          this.lastKnownPlayerPos = null
        }
        break
    }
    
    if (distToPlayer < this.attackRange && canSeePlayer) {
      this.attack()
    }
  }

  canSeePlayer(playerPos, myPos) {
    const dir = new THREE.Vector3().subVectors(playerPos, myPos).normalize()
    const distance = playerPos.distanceTo(myPos)
    
    if (distance > this.detectionRange) return false
    
    const result = this.game.physics.raycastClosest(
      { x: myPos.x, y: myPos.y + 1.5, z: myPos.z },
      { x: dir.x, y: dir.y, z: dir.z },
      distance,
      0x10 | 0x1
    )
    
    return result.hit && result.body === this.game.player.getBody()
  }

  wander(deltaTime) {
    this.wanderTimer -= deltaTime
    if (this.wanderTimer <= 0 || !this.wanderTarget) {
      const angle = Math.random() * Math.PI * 2
      const dist = 5 + Math.random() * 10
      this.wanderTarget = new THREE.Vector3(
        this.body.position.x + Math.cos(angle) * dist,
        this.body.position.y,
        this.body.position.z + Math.sin(angle) * dist
      )
      this.wanderTimer = 3 + Math.random() * 5
    }
    this.moveTo(this.wanderTarget, deltaTime)
  }

  chasePlayer(deltaTime, playerPos) {
    this.moveTo(playerPos, deltaTime)
  }

  moveTo(targetPos, deltaTime) {
    const myPos = new THREE.Vector3(this.body.position.x, this.body.position.y, this.body.position.z)
    const dir = new THREE.Vector3().subVectors(targetPos, myPos)
    dir.y = 0
    const dist = dir.length()
    
    if (dist < 1) return
    
    dir.normalize()
    const force = dir.multiplyScalar(this.moveSpeed * this.body.mass * 10)
    this.body.velocity.x += force.x * deltaTime
    this.body.velocity.z += force.z * deltaTime
    
    const horizVel = new CANNON.Vec3(this.body.velocity.x, 0, this.body.velocity.z)
    if (horizVel.length() > this.moveSpeed) {
      horizVel.normalize()
      horizVel.scale(this.moveSpeed, horizVel)
      this.body.velocity.x = horizVel.x
      this.body.velocity.z = horizVel.z
    }
    
    const targetAngle = Math.atan2(dir.x, dir.z)
    const currentAngle = this.body.quaternion ? Math.atan2(2 * (this.body.quaternion.w * this.body.quaternion.y + this.body.quaternion.x * this.body.quaternion.z), 1 - 2 * (this.body.quaternion.y * this.body.quaternion.y + this.body.quaternion.z * this.body.quaternion.z)) : 0
    let diff = targetAngle - currentAngle
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    this.body.angularVelocity.y = diff * 5
    
    if (dist < this.attackRange) {
      this.playAnimation('walk', true)
    } else {
      this.playAnimation('run', true)
    }
  }

  attack() {
    const now = this.game.getTime()
    if (now - this.lastAttackTime < this.attackCooldown) return
    this.lastAttackTime = now
    
    this.playAnimation('attack', false)
    this.game.audio.playEnemySound(this.type, 'attack')
    
    const playerBody = this.game.player.getBody()
    const dir = new THREE.Vector3().subVectors(
      this.game.player.getCameraPosition(),
      new THREE.Vector3(this.body.position.x, this.body.position.y + 1.5, this.body.position.z)
    ).normalize()
    
    if (this.type === 'DRONE') {
      this.rangedAttack(dir)
    } else {
      this.meleeAttack(dir)
    }
  }

  meleeAttack(direction) {
    const origin = new THREE.Vector3(this.body.position.x, this.body.position.y + 1.5, this.body.position.z)
    const result = this.game.physics.raycastClosest(
      origin,
      direction,
      this.attackRange,
      0x1
    )
    
    if (result.hit && result.body === this.game.player.getBody()) {
      this.game.player.takeDamage(this.damage, direction)
    }
  }

  rangedAttack(direction) {
    const origin = new THREE.Vector3(this.body.position.x, this.body.position.y + 1, this.body.position.z)
    const spread = 0.05
    const dir = randomInCone(direction, spread)
    
    const body = this.game.physics.createBody({
      mass: 0.05,
      shape: new CANNON.Sphere(0.05),
      position: vector3ToCannon(origin),
      material: this.game.physics.materials.default,
      collisionFilterGroup: 0x4,
      collisionFilterMask: 0x1 | 0x10
    })
    body.velocity.set(dir.x * 30, dir.y * 30, dir.z * 30)
    body.userData = { damage: this.damage, isEnemyProjectile: true }
    this.game.physics.addBody(body)
    
    this.game.effects.createEnemyProjectile(origin, dir)
  }

  takeDamage(amount, direction, hitPoint, source) {
    if (this.isDead) return
    
    this.health -= amount
    this.game.effects.createHitMarker(hitPoint)
    this.game.effects.createBloodEffect(hitPoint, direction)
    this.game.audio.playEnemySound(this.type, 'hurt')
    
    if (this.health <= 0) {
      this.die(direction, hitPoint)
    } else {
      this.playAnimation('hit', false)
      this.applyHitImpulse(direction, amount)
    }
  }

  applyHitImpulse(direction, damage) {
    const force = damage * 2
    this.body.velocity.x += direction.x * force
    this.body.velocity.z += direction.z * force
    this.body.velocity.y += Math.abs(direction.y) * force * 0.5
  }

  die(direction, hitPoint) {
    if (this.isDead) return
    this.isDead = true
    this.isRagdoll = true
    
    this.game.enemies.onEnemyDeath(this)
    this.game.audio.playEnemySound(this.type, 'death')
    this.game.effects.createDeathEffect(hitPoint)
    
    this.createRagdoll(direction, hitPoint)
    this.cleanupModel()
  }

  createRagdoll(direction, hitPoint) {
    if (!this.model) return
    
    const bones = []
    this.model.traverse(child => {
      if (child.isBone) {
        const worldPos = new THREE.Vector3()
        child.getWorldPosition(worldPos)
        bones.push({ bone: child, position: worldPos.clone() })
      }
    })
    
    if (bones.length === 0) {
      this.createSimpleRagdoll(direction, hitPoint)
      return
    }
    
    bones.forEach(b => {
      const shape = new CANNON.Sphere(0.15)
      const body = this.game.physics.createBody({
        mass: 2,
        shape,
        position: vector3ToCannon(b.position),
        material: this.game.physics.materials.flesh,
        collisionFilterGroup: 0x20,
        collisionFilterMask: 0x10 | 0x1 | 0x8 | 0x40,
        linearDamping: 0.1,
        angularDamping: 0.5
      })
      body.userData = { isRagdollPart: true }
      this.game.physics.addBody(body)
      this.ragdollParts.push({ body, bone: b.bone })
    })
    
    for (let i = 0; i < this.ragdollParts.length - 1; i++) {
      const constraint = new CANNON.ConeTwistConstraint(
        this.ragdollParts[i].body,
        this.ragdollParts[i + 1].body,
        { pivotA: new CANNON.Vec3(0, 0.15, 0), pivotB: new CANNON.Vec3(0, -0.15, 0) }
      )
      constraint.collideConnected = false
      this.game.physics.addConstraint(constraint)
      this.ragdollConstraints.push(constraint)
    }
    
    const impulse = new CANNON.Vec3(direction.x, Math.max(0.2, direction.y), direction.z).scale(300)
    this.ragdollParts[0].body.applyImpulse(impulse, vector3ToCannon(hitPoint))
  }

  createSimpleRagdoll(direction, hitPoint) {
    const parts = [
      { pos: new THREE.Vector3(this.body.position.x, this.body.position.y + 1.2, this.body.position.z), mass: 10 },
      { pos: new THREE.Vector3(this.body.position.x, this.body.position.y + 0.6, this.body.position.z), mass: 15 },
      { pos: new THREE.Vector3(this.body.position.x - 0.3, this.body.position.y + 0.8, this.body.position.z), mass: 5 },
      { pos: new THREE.Vector3(this.body.position.x + 0.3, this.body.position.y + 0.8, this.body.position.z), mass: 5 },
      { pos: new THREE.Vector3(this.body.position.x - 0.2, this.body.position.y - 0.2, this.body.position.z), mass: 5 },
      { pos: new THREE.Vector3(this.body.position.x + 0.2, this.body.position.y - 0.2, this.body.position.z), mass: 5 }
    ]
    
    parts.forEach(p => {
      const shape = new CANNON.Sphere(0.18)
      const body = this.game.physics.createBody({
        mass: p.mass,
        shape,
        position: vector3ToCannon(p.pos),
        material: this.game.physics.materials.flesh,
        collisionFilterGroup: 0x20,
        collisionFilterMask: 0x10 | 0x1 | 0x8 | 0x40,
        linearDamping: 0.1,
        angularDamping: 0.5
      })
      this.game.physics.addBody(body)
      this.ragdollParts.push({ body })
    })
    
    const impulse = new CANNON.Vec3(direction.x, Math.max(0.2, direction.y), direction.z).scale(300)
    this.ragdollParts[0].body.applyImpulse(impulse, vector3ToCannon(hitPoint))
  }

  updateRagdoll(deltaTime) {
    this.ragdollParts.forEach(part => {
      if (part.bone && part.body) {
        cannonToVector3(part.body.position, part.bone.position)
        cannonToQuaternion(part.body.quaternion, part.bone.quaternion)
      }
    })
    
    this.ragdollTimer = (this.ragdollTimer || 0) + deltaTime
    if (this.ragdollTimer > 10) {
      this.disposeRagdoll()
    }
  }

  disposeRagdoll() {
    this.ragdollParts.forEach(part => {
      this.game.physics.removeBody(part.body)
    })
    this.ragdollConstraints.forEach(c => this.game.physics.removeConstraint(c))
    this.ragdollParts = []
    this.ragdollConstraints = []
  }

  cleanupModel() {
    if (this.model) {
      this.game.scene.remove(this.model)
      this.model.traverse(child => {
        if (child.geometry) child.geometry.dispose()
        if (child.material) {
          Array.isArray(child.material) ? child.material.forEach(m => m.dispose()) : child.material.dispose()
        }
      })
      this.model = null
    }
  }

  updateModelTransform() {
    if (!this.model || this.isRagdoll) return
    
    this.model.position.set(this.body.position.x, this.body.position.y, this.body.position.z)
    
    const quat = new THREE.Quaternion()
    cannonToQuaternion(this.body.quaternion, quat)
    this.model.quaternion.copy(quat)
  }

  dispose() {
    if (this.body) this.game.physics.removeBody(this.body)
    this.disposeRagdoll()
    this.cleanupModel()
    if (this.mixer) this.mixer.uncacheRoot(this.model)
  }
}

export class EnemyManager {
  constructor(game) {
    this.game = game
    this.enemies = []
    this.spawnPoints = []
    this.currentWave = 0
    this.waveActive = false
    this.enemiesRemaining = 0
    this.score = 0
    this.spawnTimer = 0
    this.spawnInterval = 2
  }

  async init() {
    this.generateSpawnPoints()
  }

  generateSpawnPoints() {
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2
      const radius = 20 + Math.random() * 30
      this.spawnPoints.push({
        position: new THREE.Vector3(Math.cos(angle) * radius, 2, Math.sin(angle) * radius),
        used: false
      })
    }
  }

  startWave(waveNumber) {
    this.currentWave = waveNumber
    this.waveActive = true
    this.enemiesRemaining = 0
    
    const waveConfig = WaveConfig[waveNumber - 1]
    if (!waveConfig) return
    
    waveConfig.enemies.forEach(e => {
      this.enemiesRemaining += e.count
      for (let i = 0; i < e.count; i++) {
        setTimeout(() => this.spawnEnemy(e.type), i * this.spawnInterval * 1000)
      }
    })
    
    if (waveConfig.vehicleSpawn) {
      this.game.vehicles.spawnVehicle('technical', new THREE.Vector3(0, 1, -30))
    }
    
    this.game.ui.updateWaveUI(waveNumber, this.enemiesRemaining)
  }

  spawnEnemy(type) {
    const spawnPoint = this.getRandomSpawnPoint()
    if (!spawnPoint) return
    
    const enemy = new Enemy(this.game, { type })
    enemy.init(spawnPoint.position).then(() => {
      this.enemies.push(enemy)
      this.game.ui.updateWaveUI(this.currentWave, this.enemiesRemaining)
    })
  }

  getRandomSpawnPoint() {
    const available = this.spawnPoints.filter(p => !p.used)
    if (available.length === 0) {
      this.spawnPoints.forEach(p => p.used = false)
      return this.spawnPoints[Math.floor(Math.random() * this.spawnPoints.length)]
    }
    const point = available[Math.floor(Math.random() * available.length)]
    point.used = true
    return point
  }

  update(deltaTime) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i]
      enemy.update(deltaTime)
      
      if (enemy.isDead && enemy.ragdollTimer > 10) {
        enemy.dispose()
        this.enemies.splice(i, 1)
      }
    }
    
    if (this.waveActive && this.enemiesRemaining <= 0 && this.enemies.length === 0) {
      this.onWaveComplete()
    }
  }

  onEnemyDeath(enemy) {
    this.enemiesRemaining--
    this.score += enemy.config.score
    this.game.ui.updateWaveUI(this.currentWave, this.enemiesRemaining)
    this.game.ui.updateScore(this.score)
  }

  onWaveComplete() {
    this.waveActive = false
    this.game.ui.showWaveComplete(this.currentWave, this.score)
    
    if (this.currentWave < WaveConfig.length) {
      setTimeout(() => this.startWave(this.currentWave + 1), 5000)
    } else {
      this.game.ui.showVictory(this.score)
    }
  }

  getScore() {
    return this.score
  }

  getWave() {
    return this.currentWave
  }

  reset() {
    this.enemies.forEach(e => e.dispose())
    this.enemies = []
    this.currentWave = 0
    this.waveActive = false
    this.enemiesRemaining = 0
    this.score = 0
    this.spawnPoints.forEach(p => p.used = false)
  }

  dispose() {
    this.enemies.forEach(e => e.dispose())
    this.enemies = []
  }
}