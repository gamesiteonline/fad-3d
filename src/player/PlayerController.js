import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { PlayerConstants } from '../utils/Constants.js'
import { vector3ToCannon, cannonToVector3, quaternionToCannon, cannonToQuaternion, createCapsuleBody } from '../core/PhysicsWorld.js'

export class PlayerController {
  constructor(game) {
    this.game = game
    this.body = null
    this.camera = game.camera
    this.input = game.input
    this.scene = game.scene
    this.physics = game.physics
    
    this.moveState = { forward: 0, right: 0 }
    this.isSprinting = false
    this.isCrouching = false
    this.isGrounded = false
    this.wasGrounded = false
    this.jumpRequested = false
    this.crouchTransition = 0
    this.lean = 0
    this.targetLean = 0
    
    this.bobTime = 0
    this.bobOffset = new THREE.Vector3()
    this.recoilOffset = new THREE.Euler()
    this.recoilTarget = new THREE.Euler()
    
    this.armsModel = null
    this.armsMixer = null
    this.armsActions = {}
    this.currentArmAnim = null
    
    this.velocity = new THREE.Vector3()
    this.wishDir = new THREE.Vector3()
    this.wishSpeed = 0
    
    this.raycaster = new THREE.Raycaster()
    this.groundCheckDistance = 0.1
  }

  async init() {
    this.createPhysicsBody()
    this.loadArmsModel()
    this.setupCamera()
  }

  createPhysicsBody() {
    this.body = createCapsuleBody(
      PlayerConstants.CAPSULE_RADIUS,
      PlayerConstants.HEIGHT - PlayerConstants.CAPSULE_RADIUS * 2,
      {
        mass: PlayerConstants.MASS,
        position: new CANNON.Vec3(0, PlayerConstants.HEIGHT, 0),
        material: this.physics.materials.player,
        collisionFilterGroup: 0x1,
        collisionFilterMask: 0xFFFF & ~0x20 & ~0x40,
        linearDamping: 0.1,
        angularDamping: 0.99,
        fixedRotation: true
      }
    )
    
    this.body.allowSleep = false
    this.body.updateMassProperties()
    this.physics.addBody(this.body)
  }

  async loadArmsModel() {
    try {
      const { scene } = await this.game.assets.loadGLTF('/assets/models/player/fps_arms.glb', {
        castShadow: false,
        receiveShadow: false,
        center: true,
        scale: 1
      })
      
      this.armsModel = scene
      this.armsModel.scale.setScalar(1)
      this.armsModel.position.set(0, -0.1, -0.3)
      
      this.camera.add(this.armsModel)
      this.scene.add(this.camera)
      
      if (scene.animations && scene.animations.length > 0) {
        this.armsMixer = new THREE.AnimationMixer(scene)
        scene.animations.forEach(clip => {
          const action = this.armsMixer.clipAction(clip)
          this.armsActions[clip.name] = action
        })
      }
    } catch (e) {
      console.warn('Failed to load arms model, using placeholder')
      this.createPlaceholderArms()
    }
  }

  createPlaceholderArms() {
    const geometry = new THREE.BoxGeometry(0.3, 0.3, 0.5)
    const material = new THREE.MeshStandardMaterial({ color: 0xffccaa, roughness: 0.8, metalness: 0.1 })
    this.armsModel = new THREE.Group()
    
    const leftArm = new THREE.Mesh(geometry, material)
    leftArm.position.set(-0.25, -0.1, -0.2)
    this.armsModel.add(leftArm)
    
    const rightArm = new THREE.Mesh(geometry, material)
    rightArm.position.set(0.25, -0.1, -0.2)
    this.armsModel.add(rightArm)
    
    this.camera.add(this.armsModel)
    this.scene.add(this.camera)
  }

  setupCamera() {
    this.camera.position.y = PlayerConstants.CAMERA_HEIGHT_OFFSET
  }

  spawn(position = new THREE.Vector3(0, 2, 0)) {
    this.body.position.set(position.x, position.y, position.z)
    this.body.velocity.set(0, 0, 0)
    this.body.angularVelocity.set(0, 0, 0)
    this.camera.position.copy(position)
    this.camera.position.y += PlayerConstants.CAMERA_HEIGHT_OFFSET
  }

  reset() {
    this.spawn()
    this.isSprinting = false
    this.isCrouching = false
    this.lean = 0
    this.targetLean = 0
    this.recoilOffset.set(0, 0, 0)
    this.recoilTarget.set(0, 0, 0)
  }

  update(deltaTime) {
    this.wasGrounded = this.isGrounded
    this.checkGrounded()
    this.handleInput()
    this.updateMovement(deltaTime)
    this.updateCamera(deltaTime)
    this.updateArms(deltaTime)
    this.updateRecoil(deltaTime)
    this.updateBob(deltaTime)
    this.updateLean(deltaTime)
    this.applyCameraTransform()
  }

  checkGrounded() {
    const from = new CANNON.Vec3().copy(this.body.position)
    from.y -= PlayerConstants.HEIGHT / 2 + 0.05
    const to = new CANNON.Vec3().copy(from)
    to.y -= this.groundCheckDistance
    
    const result = this.physics.raycastClosest(
      { x: from.x, y: from.y, z: from.z },
      { x: 0, y: -1, z: 0 },
      this.groundCheckDistance,
      0x10 | 0x8 | 0x2
    )
    
    this.isGrounded = result.hit
    
    if (this.isGrounded && !this.wasGrounded) {
      this.onLand()
    }
  }

  onLand() {
    this.game.effects.createLandingDust(this.body.position)
    this.game.audio.playFootstep('land')
  }

  handleInput() {
    this.moveState.forward = this.input.getAxis1D('backward', 'forward')
    this.moveState.right = this.input.getAxis1D('left', 'right')
    
    const sprintPressed = this.input.isPressed('sprint')
    const crouchPressed = this.input.isPressed('crouch')
    
    this.isSprinting = sprintPressed && this.moveState.forward > 0 && this.isGrounded && !this.isCrouching
    this.isCrouching = crouchPressed || (!this.isGrounded && this.wasCrouching)
    
    if (this.input.isJustPressed('jump') && this.isGrounded && !this.isCrouching) {
      this.jumpRequested = true
    }
    
    if (this.input.isPressed('leanLeft')) this.targetLean = -1
    else if (this.input.isPressed('leanRight')) this.targetLean = 1
    else this.targetLean = 0
    
    this.wasCrouching = this.isCrouching
  }

  updateMovement(deltaTime) {
    const forward = new THREE.Vector3()
    this.camera.getWorldDirection(forward)
    forward.y = 0
    forward.normalize()
    
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0))
    
    this.wishDir.set(0, 0, 0)
    this.wishDir.addScaledVector(forward, this.moveState.forward)
    this.wishDir.addScaledVector(right, this.moveState.right)
    
    if (this.wishDir.length() > 1) this.wishDir.normalize()
    
    let targetSpeed = PlayerConstants.WALK_SPEED
    if (this.isSprinting) targetSpeed = PlayerConstants.SPRINT_SPEED
    else if (this.isCrouching) targetSpeed = PlayerConstants.CROUCH_SPEED
    
    this.wishSpeed = this.wishDir.length() * targetSpeed
    
    if (this.wishSpeed > 0) {
      const wishDirNormalized = this.wishDir.clone().normalize()
      const currentVel = new THREE.Vector3(this.body.velocity.x, 0, this.body.velocity.z)
      const currentSpeed = currentVel.length()
      
      let accel = this.isGrounded ? 25 : 8
      if (this.isCrouching) accel *= 0.5
      
      const addSpeed = this.wishSpeed - currentSpeed
      if (addSpeed > 0) {
        const accelSpeed = Math.min(addSpeed, accel * deltaTime)
        const impulse = wishDirNormalized.multiplyScalar(accelSpeed * this.body.mass)
        this.body.velocity.x += impulse.x
        this.body.velocity.z += impulse.z
      }
    }
    
    if (this.isGrounded) {
      this.body.velocity.x *= 0.9
      this.body.velocity.z *= 0.9
    }
    
    if (this.jumpRequested && this.isGrounded) {
      this.body.velocity.y = PlayerConstants.JUMP_FORCE
      this.jumpRequested = false
      this.game.audio.playFootstep('jump')
    }
    
    const maxSpeed = this.isSprinting ? PlayerConstants.SPRINT_SPEED : 
                     this.isCrouching ? PlayerConstants.CROUCH_SPEED : PlayerConstants.WALK_SPEED
    const horizVel = new CANNON.Vec3(this.body.velocity.x, 0, this.body.velocity.z)
    if (horizVel.length() > maxSpeed) {
      horizVel.normalize()
      horizVel.scale(maxSpeed, horizVel)
      this.body.velocity.x = horizVel.x
      this.body.velocity.z = horizVel.z
    }
    
    this.body.velocity.y += PlayerConstants.GRAVITY * deltaTime
    
    if (this.body.position.y < -50) {
      this.spawn(new THREE.Vector3(0, 5, 0))
    }
  }

  updateCamera(deltaTime) {
    const targetHeight = this.isCrouching ? PlayerConstants.CAMERA_CROUCH_OFFSET : PlayerConstants.CAMERA_HEIGHT_OFFSET
    this.crouchTransition = THREE.MathUtils.lerp(this.crouchTransition, targetHeight, 15 * deltaTime)
    
    this.camera.position.x = this.body.position.x
    this.camera.position.z = this.body.position.z
    this.camera.position.y = this.body.position.y + this.crouchTransition
  }

  updateArms(deltaTime) {
    if (this.armsMixer) {
      this.armsMixer.update(deltaTime)
    }
  }

  updateRecoil(deltaTime) {
    this.recoilOffset.x = THREE.MathUtils.lerp(this.recoilOffset.x, this.recoilTarget.x, PlayerConstants.RECOIL_RECOVERY * deltaTime)
    this.recoilOffset.y = THREE.MathUtils.lerp(this.recoilOffset.y, this.recoilTarget.y, PlayerConstants.RECOIL_RECOVERY * deltaTime)
    this.recoilOffset.z = THREE.MathUtils.lerp(this.recoilOffset.z, this.recoilTarget.z, PlayerConstants.RECOIL_RECOVERY * deltaTime)
    
    this.recoilTarget.x *= 0.95
    this.recoilTarget.y *= 0.95
    this.recoilTarget.z *= 0.95
  }

  updateBob(deltaTime) {
    const horizVel = new THREE.Vector3(this.body.velocity.x, 0, this.body.velocity.z)
    const speed = horizVel.length()
    
    if (speed > 0.1 && this.isGrounded) {
      const freq = this.isSprinting ? PlayerConstants.BOB_FREQUENCY_SPRINT : PlayerConstants.BOB_FREQUENCY_WALK
      const amp = this.isSprinting ? PlayerConstants.BOB_AMPLITUDE_SPRINT : PlayerConstants.BOB_AMPLITUDE_WALK
      this.bobTime += deltaTime * freq * (speed / PlayerConstants.WALK_SPEED)
      
      this.bobOffset.y = Math.sin(this.bobTime * 2) * amp
      this.bobOffset.x = Math.sin(this.bobTime) * amp * 0.5
      this.bobOffset.z = Math.sin(this.bobTime * 1.5) * amp * 0.3
    } else {
      this.bobOffset.lerp(new THREE.Vector3(), 10 * deltaTime)
      this.bobTime = 0
    }
  }

  updateLean(deltaTime) {
    this.lean = THREE.MathUtils.lerp(this.lean, this.targetLean, PlayerConstants.LEAN_SPEED * deltaTime)
  }

  applyCameraTransform() {
    const bobQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      this.bobOffset.y * 0.5,
      this.bobOffset.x * 0.3,
      this.bobOffset.z * 0.2
    ))
    
    const leanQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, this.lean * PlayerConstants.LEAN_ANGLE))
    const recoilQuat = new THREE.Quaternion().setFromEuler(this.recoilOffset)
    
    const finalQuat = new THREE.Quaternion().multiplyQuaternions(leanQuat, recoilQuat).multiply(bobQuat)
    this.camera.quaternion.multiply(finalQuat)
  }

  addRecoil(pitch, yaw, roll = 0) {
    this.recoilTarget.x -= pitch
    this.recoilTarget.y += yaw * (Math.random() > 0.5 ? 1 : -1)
    this.recoilTarget.z += roll
  }

  playArmAnimation(name, crossFade = 0.1) {
    if (!this.armsActions[name]) return
    const action = this.armsActions[name]
    if (this.currentArmAnim) {
      this.currentArmAnim.crossFadeTo(action, crossFade, true)
    } else {
      action.play()
    }
    action.reset().setLoop(THREE.LoopOnce, 1).clampWhenFinished = true
    this.currentArmAnim = action
  }

  getCameraDirection(target = new THREE.Vector3()) {
    this.camera.getWorldDirection(target)
    return target
  }

  getCameraPosition(target = new THREE.Vector3()) {
    target.copy(this.camera.position)
    return target
  }

  getVelocity(target = new THREE.Vector3()) {
    target.set(this.body.velocity.x, this.body.velocity.y, this.body.velocity.z)
    return target
  }

  isOnGround() {
    return this.isGrounded
  }

  getBody() {
    return this.body
  }

  dispose() {
    if (this.body) this.physics.removeBody(this.body)
    if (this.armsModel) this.camera.remove(this.armsModel)
  }
}