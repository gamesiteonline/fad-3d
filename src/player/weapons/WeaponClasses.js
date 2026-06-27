import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { WeaponConstants } from '../../utils/Constants.js'
import { vector3ToCannon, cannonToVector3, createSphereBody } from '../../core/PhysicsWorld.js'
import { randomInCone } from '../../utils/MathUtils.js'

export class WeaponBase {
  constructor(game, config) {
    this.game = game
    this.config = { ...WeaponConstants[config.type.toUpperCase()], ...config }
    this.type = config.type
    this.name = config.name
    this.model = null
    this.mixer = null
    this.actions = {}
    
    this.currentAmmo = this.config.magSize
    this.reserveAmmo = this.config.reserveAmmo
    this.totalAmmo = this.currentAmmo + this.reserveAmmo
    
    this.isReloading = false
    this.reloadStartTime = 0
    this.isEquipped = false
    this.equipStartTime = 0
    this.isInspecting = false
    this.lastFireTime = 0
    this.spread = this.config.spread
    this.heat = 0
    
    this.muzzleFlash = null
    this.muzzleLight = null
  }

  async init() {
    await this.loadModel()
    this.createMuzzleFlash()
  }

  async loadModel() {
    try {
      const { scene } = await this.game.assets.loadGLTF(this.config.modelUrl, {
        castShadow: true,
        receiveShadow: true
      })
      this.model = scene
      this.model.scale.setScalar(this.config.modelScale || 1)
      
      if (scene.animations && scene.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(scene)
        scene.animations.forEach(clip => {
          const action = this.mixer.clipAction(clip)
          this.actions[clip.name] = action
        })
      }
    } catch (e) {
      console.warn(`Failed to load model for ${this.name}`, e)
      this.createPlaceholderModel()
    }
  }

  createPlaceholderModel() {
    const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.5)
    const material = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.7 })
    this.model = new THREE.Mesh(geometry, material)
  }

  createMuzzleFlash() {
    const geometry = new THREE.PlaneGeometry(0.3, 0.3)
    const material = new THREE.MeshBasicMaterial({
      color: 0xffff88,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
    this.muzzleFlash = new THREE.Mesh(geometry, material)
    this.model.add(this.muzzleFlash)
    this.muzzleFlash.position.set(0, 0.05, -0.4)
    
    this.muzzleLight = new THREE.PointLight(0xffaa00, 0, 5, 2)
    this.muzzleLight.visible = false
    this.model.add(this.muzzleLight)
    this.muzzleLight.position.set(0, 0.05, -0.35)
  }

  equip() {
    this.isEquipped = true
    this.equipStartTime = this.game.getTime()
    this.playAnimation('equip')
    this.game.player.camera.add(this.model)
    this.model.position.set(0.3, -0.2, -0.5)
    this.model.rotation.set(0, 0, 0)
  }

  unequip() {
    this.isEquipped = false
    this.playAnimation('unequip')
    if (this.model.parent) this.model.parent.remove(this.model)
  }

  update(deltaTime) {
    if (!this.isEquipped) return
    
    if (this.mixer) this.mixer.update(deltaTime)
    
    if (this.isReloading) {
      const elapsed = this.game.getTime() - this.reloadStartTime
      if (elapsed >= this.config.reloadTime) {
        this.finishReload()
      }
    }
    
    this.heat = Math.max(0, this.heat - deltaTime * 0.1)
    this.spread = THREE.MathUtils.lerp(this.spread, this.config.spread, deltaTime * 5)
  }

  canFire() {
    const now = this.game.getTime()
    const fireInterval = 1000 / this.config.fireRate
    return !this.isReloading && 
           this.currentAmmo > 0 && 
           (now - this.lastFireTime) >= fireInterval &&
           this.isEquipped
  }

  fire() {
    if (!this.canFire()) return false
    
    this.lastFireTime = this.game.getTime()
    this.currentAmmo--
    this.totalAmmo--
    this.spread += this.config.spread * 0.5
    this.heat = Math.min(1, this.heat + 0.1)
    
    this.playAnimation('fire')
    this.showMuzzleFlash()
    this.game.player.addRecoil(this.config.recoil.x, this.config.recoil.y)
    this.game.audio.playWeaponSound(this.name, 'fire')
    this.game.effects.createShellEjection(this.getEjectionPort())
    
    this.performFire()
    return true
  }

  performFire() {
    const origin = this.getMuzzlePosition()
    const direction = this.getFireDirection()
    
    if (this.config.type === 'projectile') {
      this.fireProjectile(origin, direction)
    } else {
      this.fireHitscan(origin, direction)
    }
  }

  fireHitscan(origin, direction) {
    const maxDistance = this.config.range
    const result = this.game.physics.raycastClosest(
      origin,
      direction,
      maxDistance,
      0x2 | 0x10 | 0x8 | 0x1 | 0x40
    )
    
    if (result.hit) {
      this.handleHit(result, direction)
      this.game.effects.createBulletTrail(origin, result.point)
      this.game.effects.createImpactEffect(result.point, result.normal, this.getMaterialType(result.body))
    } else {
      const endPoint = new THREE.Vector3().copy(origin).addScaledVector(direction, maxDistance)
      this.game.effects.createBulletTrail(origin, endPoint)
    }
  }

  fireProjectile(origin, direction) {
    const velocity = direction.multiplyScalar(this.config.projectileSpeed)
    const body = createSphereBody(0.05, {
      mass: 0.1,
      position: new CANNON.Vec3(origin.x, origin.y, origin.z),
      material: this.game.physics.materials.default,
      collisionFilterGroup: 0x4,
      collisionFilterMask: 0xFFFF,
      linearDamping: 0.01
    })
    body.velocity.set(velocity.x, velocity.y, velocity.z)
    body.angularDamping = 0.99
    this.game.physics.addBody(body)
    
    const trail = this.game.effects.createProjectileTrail(body)
    body.userData = { weapon: this, trail, damage: this.config.damage, isProjectile: true }
    
    body.addEventListener('collide', (e) => this.onProjectileCollide(e, body))
  }

  onProjectileCollide(event, body) {
    const contact = event.contact
    const impactPoint = new THREE.Vector3(contact.bi.position.x + contact.ri.x, contact.bi.position.y + contact.ri.y, contact.bi.position.z + contact.ri.z)
    const normal = new THREE.Vector3(contact.ni.x, contact.ni.y, contact.ni.z)
    
    this.handleExplosion(impactPoint, normal)
    this.game.effects.createImpactEffect(impactPoint, normal, 'explosion')
    
    if (body.userData.trail) body.userData.trail.dispose()
    this.game.physics.removeBody(body)
  }

  handleExplosion(position, normal) {
    const radius = this.config.explosionRadius
    const force = this.config.explosionForce
    
    this.game.physics.getWorld().bodies.forEach(body => {
      if (body.mass > 0) {
        const toBody = new CANNON.Vec3().copy(body.position).vsub(vector3ToCannon(position))
        const dist = toBody.length()
        if (dist < radius && dist > 0) {
          toBody.normalize()
          const impulse = toBody.scale(force * (1 - dist / radius) / dist / radius / body.mass)
          body.applyImpulse(impulse, body.position)
        }
      }
    })
    
    this.game.effects.createExplosion(position, radius)
    this.game.audio.playWeaponSound(this.name, 'explosion', position)
    this.game.player.addRecoil(0.5, 0.3)
  }

  handleHit(result, direction) {
    const { body, point, normal, distance } = result
    
    if (body.userData && body.userData.takeDamage) {
      const damage = this.calculateDamage(distance)
      body.userData.takeDamage(damage, direction, point, this)
    }
    
    if (body.mass > 0) {
      const impulse = new CANNON.Vec3(direction.x, direction.y, direction.z).scale(this.config.damage * 0.5)
      body.applyImpulse(impulse, vector3ToCannon(point))
    }
  }

  calculateDamage(distance) {
    const falloffStart = this.config.range * 0.5
    if (distance > falloffStart) {
      return this.config.damage * (1 - (distance - falloffStart) / (this.config.range - falloffStart)) * 0.5
    }
    return this.config.damage
  }

  getMaterialType(body) {
    if (!body || !body.material) return 'default'
    return body.material.name || 'default'
  }

  getMuzzlePosition() {
    if (!this.model) return this.game.player.getCameraPosition()
    const pos = new THREE.Vector3()
    this.model.getWorldPosition(pos)
    pos.z -= 0.4
    return pos
  }

  getEjectionPort() {
    if (!this.model) return this.game.player.getCameraPosition()
    const pos = new THREE.Vector3()
    this.model.getWorldPosition(pos)
    pos.x += 0.1
    pos.y += 0.05
    pos.z -= 0.1
    return pos
  }

  getFireDirection() {
    const baseDir = this.game.player.getCameraDirection()
    const spread = this.spread * (1 + this.heat)
    return randomInCone(baseDir, spread)
  }

  showMuzzleFlash() {
    if (!this.muzzleFlash) return
    this.muzzleFlash.material.opacity = 1
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2
    this.muzzleFlash.scale.setScalar(0.8 + Math.random() * 0.4)
    this.muzzleLight.visible = true
    this.muzzleLight.intensity = 5
    
    setTimeout(() => {
      if (this.muzzleFlash) this.muzzleFlash.material.opacity = 0
      if (this.muzzleLight) this.muzzleLight.visible = false
    }, 50)
  }

  playAnimation(name) {
    if (!this.actions[name]) return
    const action = this.actions[name]
    action.reset().play()
    action.setLoop(THREE.LoopOnce, 1)
    action.clampWhenFinished = true
  }

  startReload() {
    if (this.isReloading || this.currentAmmo === this.config.magSize || this.reserveAmmo === 0) return false
    this.isReloading = true
    this.reloadStartTime = this.game.getTime()
    this.playAnimation('reload')
    this.game.audio.playWeaponSound(this.name, 'reload')
    return true
  }

  finishReload() {
    const needed = this.config.magSize - this.currentAmmo
    const available = Math.min(needed, this.reserveAmmo)
    this.currentAmmo += available
    this.reserveAmmo -= available
    this.totalAmmo = this.currentAmmo + this.reserveAmmo
    this.isReloading = false
    this.playAnimation('idle')
  }

  addAmmo(amount) {
    this.reserveAmmo = Math.min(this.reserveAmmo + amount, this.config.reserveAmmo)
    this.totalAmmo = this.currentAmmo + this.reserveAmmo
  }

  getAmmoInfo() {
    return {
      current: this.currentAmmo,
      reserve: this.reserveAmmo,
      max: this.config.magSize,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? (this.game.getTime() - this.reloadStartTime) / this.config.reloadTime : 0
    }
  }

  inspect() {
    this.isInspecting = !this.isInspecting
    if (this.isInspecting) {
      this.playAnimation('inspect')
    } else {
      this.playAnimation('idle')
    }
  }

  getModel() {
    return this.model
  }

  dispose() {
    if (this.model) {
      this.model.traverse(child => {
        if (child.geometry) child.geometry.dispose()
        if (child.material) {
          Array.isArray(child.material) ? child.material.forEach(m => m.dispose()) : child.material.dispose()
        }
      })
    }
  }
}

export class HitscanWeapon extends WeaponBase {
  constructor(game, config) {
    super(game, { ...config, type: 'hitscan' })
  }
}

export class ProjectileWeapon extends WeaponBase {
  constructor(game, config) {
    super(game, { ...config, type: 'projectile' })
  }
}

export class ShotgunWeapon extends HitscanWeapon {
  constructor(game, config) {
    super(game, { ...config, type: 'shotgun' })
    this.pellets = config.pellets || 8
  }

  performFire() {
    const origin = this.getMuzzlePosition()
    const baseDir = this.getFireDirection()
    
    for (let i = 0; i < this.pellets; i++) {
      const spread = this.config.spread * (1 + this.heat)
      const dir = randomInCone(baseDir, spread)
      this.fireHitscan(origin, dir)
    }
  }
}