import * as THREE from 'three'
import { EffectConstants } from '../utils/Constants.js'
import { randomInSphere, randomRange } from '../utils/MathUtils.js'

export class EffectManager {
  constructor(game) {
    this.game = game
    this.scene = game.scene
    this.particlePool = []
    this.decalPool = []
    this.trailPool = []
    this.activeParticles = []
    this.activeDecals = []
    this.activeTrails = []
    this.shellPool = []
    this.activeShells = []
    this.decalIndex = 0
    this.particleTexture = null
    this.decalTexture = null
    this.initTextures()
    this.initPools()
  }

  initTextures() {
    const loader = new THREE.TextureLoader()
    this.particleTexture = loader.load('/assets/textures/particles/spark.png')
    this.particleTexture.colorSpace = THREE.SRGBColorSpace
    
    this.decalTexture = loader.load('/assets/textures/decals/bullet_hole.png')
    this.decalTexture.colorSpace = THREE.SRGBColorSpace
    this.decalTexture.wrapS = THREE.ClampToEdgeWrapping
    this.decalTexture.wrapT = THREE.ClampToEdgeWrapping
  }

  initPools() {
    for (let i = 0; i < EffectConstants.PARTICLE_POOL_SIZE; i++) {
      this.particlePool.push(this.createParticle())
    }
    for (let i = 0; i < EffectConstants.MAX_DECALS; i++) {
      this.decalPool.push(this.createDecal())
    }
  }

  createParticle() {
    const geometry = new THREE.PlaneGeometry(0.1, 0.1)
    const material = new THREE.MeshBasicMaterial({
      map: this.particleTexture,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xffff88
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.visible = false
    this.scene.add(mesh)
    return { mesh, life: 0, maxLife: 1, velocity: new THREE.Vector3(), type: 'spark' }
  }

  createDecal() {
    const geometry = new THREE.PlaneGeometry(0.15, 0.15)
    const material = new THREE.MeshBasicMaterial({
      map: this.decalTexture,
      transparent: true,
      opacity: 1,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: 0x222222
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.visible = false
    mesh.renderOrder = -1
    this.scene.add(mesh)
    return { mesh, life: 0, maxLife: EffectConstants.DECAL_LIFETIME }
  }

  createShell() {
    const geometry = new THREE.CylinderGeometry(0.01, 0.01, 0.03, 6)
    const material = new THREE.MeshStandardMaterial({ color: 0xffd700, roughness: 0.3, metalness: 0.8 })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.visible = false
    this.scene.add(mesh)
    return { mesh, life: 0, maxLife: EffectConstants.SHELL_EJECT_LIFETIME, velocity: new THREE.Vector3(), angularVelocity: new THREE.Vector3() }
  }

  getParticle() {
    let particle = this.particlePool.pop()
    if (!particle) particle = this.createParticle()
    return particle
  }

  returnParticle(particle) {
    particle.mesh.visible = false
    particle.life = 0
    this.particlePool.push(particle)
  }

  getDecal() {
    if (this.decalPool.length === 0) {
      const oldest = this.activeDecals.shift()
      if (oldest) {
        oldest.mesh.visible = false
        this.decalPool.push(oldest)
      }
    }
    let decal = this.decalPool.pop()
    if (!decal) decal = this.createDecal()
    return decal
  }

  getShell() {
    let shell = this.shellPool.pop()
    if (!shell) shell = this.createShell()
    return shell
  }

  update(deltaTime) {
    this.updateParticles(deltaTime)
    this.updateDecals(deltaTime)
    this.updateShells(deltaTime)
    this.updateTrails(deltaTime)
  }

  updateParticles(deltaTime) {
    for (let i = this.activeParticles.length - 1; i >= 0; i--) {
      const p = this.activeParticles[i]
      p.life += deltaTime
      if (p.life >= p.maxLife) {
        this.returnParticle(p)
        this.activeParticles.splice(i, 1)
        continue
      }
      
      p.mesh.position.addScaledVector(p.velocity, deltaTime)
      p.velocity.y -= 9.8 * deltaTime
      p.velocity.multiplyScalar(0.98)
      
      const alpha = 1 - p.life / p.maxLife
      p.mesh.material.opacity = alpha
      p.mesh.scale.setScalar(1 + alpha * 2)
      p.mesh.lookAt(this.game.camera.position)
    }
  }

  updateDecals(deltaTime) {
    for (let i = this.activeDecals.length - 1; i >= 0; i--) {
      const d = this.activeDecals[i]
      d.life += deltaTime
      if (d.life >= d.maxLife) {
        d.mesh.visible = false
        this.decalPool.push(d)
        this.activeDecals.splice(i, 1)
      } else {
        const alpha = 1 - d.life / d.maxLife
        d.mesh.material.opacity = alpha * 0.8
      }
    }
  }

  updateShells(deltaTime) {
    for (let i = this.activeShells.length - 1; i >= 0; i--) {
      const s = this.activeShells[i]
      s.life += deltaTime
      if (s.life >= s.maxLife) {
        s.mesh.visible = false
        this.shellPool.push(s)
        this.activeShells.splice(i, 1)
        continue
      }
      
      s.mesh.position.addScaledVector(s.velocity, deltaTime)
      s.velocity.y -= 9.8 * deltaTime
      s.velocity.multiplyScalar(0.99)
      s.mesh.rotation.x += s.angularVelocity.x * deltaTime
      s.mesh.rotation.y += s.angularVelocity.y * deltaTime
      s.mesh.rotation.z += s.angularVelocity.z * deltaTime
    }
  }

  updateTrails(deltaTime) {
    for (let i = this.activeTrails.length - 1; i >= 0; i--) {
      const t = this.activeTrails[i]
      t.life += deltaTime
      if (t.life >= t.maxLife) {
        this.scene.remove(t.mesh)
        t.mesh.geometry.dispose()
        t.mesh.material.dispose()
        this.activeTrails.splice(i, 1)
      } else {
        t.mesh.material.opacity = 1 - t.life / t.maxLife
      }
    }
  }

  createMuzzleFlash(position, direction) {
    const particle = this.getParticle()
    particle.mesh.position.copy(position)
    particle.mesh.rotation.z = Math.random() * Math.PI * 2
    particle.mesh.scale.setScalar(0.5 + Math.random() * 0.5)
    particle.mesh.material.color.setHex(0xffff88)
    particle.mesh.visible = true
    particle.life = 0
    particle.maxLife = 0.05
    particle.velocity.set(0, 0, 0)
    this.activeParticles.push(particle)
    
    const light = new THREE.PointLight(0xffaa00, 10, 5, 2)
    light.position.copy(position)
    this.scene.add(light)
    setTimeout(() => {
      this.scene.remove(light)
    }, 50)
  }

  createBulletTrail(start, end) {
    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array([start.x, start.y, start.z, end.x, end.y, end.z])
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    
    const material = new THREE.LineBasicMaterial({
      color: 0xffff88,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending
    })
    
    const line = new THREE.Line(geometry, material)
    this.scene.add(line)
    this.activeTrails.push({ mesh: line, life: 0, maxLife: 0.1 })
  }

  createImpactEffect(position, normal, materialType) {
    const colors = {
      metal: 0xffff88,
      wood: 0x8b6914,
      flesh: 0xff4444,
      concrete: 0x888888,
      default: 0xffffff
    }
    
    const color = colors[materialType] || colors.default
    const count = materialType === 'flesh' ? 8 : 5
    
    for (let i = 0; i < count; i++) {
      const particle = this.getParticle()
      particle.mesh.position.copy(position)
      particle.mesh.material.color.setHex(color)
      particle.mesh.scale.setScalar(0.05 + Math.random() * 0.1)
      particle.mesh.visible = true
      particle.life = 0
      particle.maxLife = 0.5 + Math.random() * 0.5
      particle.velocity.copy(normal).multiplyScalar(2 + Math.random() * 3)
      particle.velocity.add(randomInSphere(1))
      this.activeParticles.push(particle)
    }
    
    this.createDecalAt(position, normal, color)
  }

  createDecalAt(position, normal, color = 0x222222) {
    const decal = this.getDecal()
    decal.mesh.position.copy(position).addScaledVector(normal, 0.01)
    decal.mesh.lookAt(position.clone().add(normal))
    decal.mesh.rotateX(Math.PI / 2)
    decal.mesh.rotation.z = Math.random() * Math.PI * 2
    decal.mesh.scale.setScalar(0.1 + Math.random() * 0.05)
    decal.mesh.material.color.setHex(color)
    decal.mesh.visible = true
    decal.life = 0
    this.activeDecals.push(decal)
  }

  createShellEjection(position) {
    const shell = this.getShell()
    shell.mesh.position.copy(position)
    shell.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
    shell.mesh.visible = true
    shell.life = 0
    shell.velocity.set(
      (Math.random() - 0.5) * 2,
      2 + Math.random() * 2,
      (Math.random() - 0.5) * 2
    )
    shell.angularVelocity.set(
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 10
    )
    this.activeShells.push(shell)
  }

  createBloodEffect(position, direction) {
    for (let i = 0; i < 10; i++) {
      const particle = this.getParticle()
      particle.mesh.position.copy(position)
      particle.mesh.material.color.setHex(0xaa0000)
      particle.mesh.scale.setScalar(0.05 + Math.random() * 0.05)
      particle.mesh.visible = true
      particle.life = 0
      particle.maxLife = 1 + Math.random()
      particle.velocity.copy(direction).multiplyScalar(-1).multiplyScalar(3 + Math.random() * 5)
      particle.velocity.add(randomInSphere(0.5))
      this.activeParticles.push(particle)
    }
  }

  createExplosion(position, radius) {
    const geometry = new THREE.SphereGeometry(radius, 16, 16)
    const material = new THREE.MeshBasicMaterial({
      color: 0xff6600,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide
    })
    const sphere = new THREE.Mesh(geometry, material)
    sphere.position.copy(position)
    this.scene.add(sphere)
    
    const startTime = this.game.getTime()
    const animate = () => {
      const elapsed = this.game.getTime() - startTime
      if (elapsed > 1) {
        this.scene.remove(sphere)
        sphere.geometry.dispose()
        sphere.material.dispose()
        return
      }
      sphere.scale.setScalar(1 + elapsed * 2)
      material.opacity = 0.5 * (1 - elapsed)
      requestAnimationFrame(animate)
    }
    animate()
    
    this.createShockwave(position, radius)
  }

  createShockwave(position, radius) {
    const geometry = new THREE.RingGeometry(0.1, radius, 32)
    const material = new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    })
    const ring = new THREE.Mesh(geometry, material)
    ring.position.copy(position)
    ring.rotation.x = -Math.PI / 2
    this.scene.add(ring)
    
    const startTime = this.game.getTime()
    const animate = () => {
      const elapsed = this.game.getTime() - startTime
      if (elapsed > 0.5) {
        this.scene.remove(ring)
        ring.geometry.dispose()
        ring.material.dispose()
        return
      }
      ring.scale.setScalar(1 + elapsed * 4)
      material.opacity = 0.6 * (1 - elapsed / 0.5)
      requestAnimationFrame(animate)
    }
    animate()
  }

  createLandingDust(position) {
    for (let i = 0; i < 5; i++) {
      const particle = this.getParticle()
      particle.mesh.position.set(position.x + randomRange(-0.5, 0.5), position.y + 0.1, position.z + randomRange(-0.5, 0.5))
      particle.mesh.material.color.setHex(0xaaaaaa)
      particle.mesh.scale.setScalar(0.2 + Math.random() * 0.2)
      particle.mesh.visible = true
      particle.life = 0
      particle.maxLife = 0.5
      particle.velocity.set(randomRange(-1, 1), randomRange(0.5, 2), randomRange(-1, 1))
      this.activeParticles.push(particle)
    }
  }

  createHitMarker(position) {
    // Screen-space hit marker handled by UI
  }

  createDeathEffect(position) {
    for (let i = 0; i < 15; i++) {
      const particle = this.getParticle()
      particle.mesh.position.copy(position)
      particle.mesh.position.y += 1
      particle.mesh.material.color.setHex(0xff4444)
      particle.mesh.scale.setScalar(0.1 + Math.random() * 0.1)
      particle.mesh.visible = true
      particle.life = 0
      particle.maxLife = 1.5 + Math.random()
      particle.velocity.set(randomRange(-5, 5), randomRange(2, 8), randomRange(-5, 5))
      this.activeParticles.push(particle)
    }
  }

  createEnemyProjectile(start, direction) {
    const geometry = new THREE.SphereGeometry(0.05, 8, 8)
    const material = new THREE.MeshBasicMaterial({
      color: 0xff0000,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.copy(start)
    this.scene.add(mesh)
    
    const velocity = direction.multiplyScalar(30)
    const startTime = this.game.getTime()
    
    const animate = () => {
      const elapsed = this.game.getTime() - startTime
      if (elapsed > 5) {
        this.scene.remove(mesh)
        mesh.geometry.dispose()
        mesh.material.dispose()
        return
      }
      mesh.position.addScaledVector(velocity, this.game.getDeltaTime())
      velocity.y -= 9.8 * this.game.getDeltaTime()
      requestAnimationFrame(animate)
    }
    animate()
  }

  clear() {
    this.activeParticles.forEach(p => this.returnParticle(p))
    this.activeParticles = []
    this.activeDecals.forEach(d => {
      d.mesh.visible = false
      this.decalPool.push(d)
    })
    this.activeDecals = []
    this.activeShells.forEach(s => {
      s.mesh.visible = false
      this.shellPool.push(s)
    })
    this.activeShells = []
    this.activeTrails.forEach(t => {
      this.scene.remove(t.mesh)
      t.mesh.geometry.dispose()
      t.mesh.material.dispose()
    })
    this.activeTrails = []
  }

  dispose() {
    this.clear()
    this.particlePool.forEach(p => {
      this.scene.remove(p.mesh)
      p.mesh.geometry.dispose()
      p.mesh.material.dispose()
    })
    this.decalPool.forEach(d => {
      this.scene.remove(d.mesh)
      d.mesh.geometry.dispose()
      d.mesh.material.dispose()
    })
    this.shellPool.forEach(s => {
      this.scene.remove(s.mesh)
      s.mesh.geometry.dispose()
      s.mesh.material.dispose()
    })
  }
}