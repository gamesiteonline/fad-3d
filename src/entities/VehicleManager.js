import * as THREE from 'three'
import * as CANNON from 'cannon-es'
import { VehicleConstants, CollisionGroups, CollisionMasks } from '../utils/Constants.js'
import { vector3ToCannon, cannonToVector3, createVehicleChassis, createWheelBody } from '../core/PhysicsWorld.js'

export class Vehicle {
  constructor(game, config) {
    this.game = game
    this.config = { ...VehicleConstants[config.type.toUpperCase()], ...config }
    this.type = config.type
    this.vehicle = null
    this.chassisBody = null
    this.wheelBodies = []
    this.model = null
    this.driver = null
    this.isEntered = false
    this.engineForce = 0
    this.brakeForce = 0
    this.steering = 0
    this.maxSpeed = 0
    this.engineSound = null
  }

  async init(position) {
    this.createPhysicsVehicle(position)
    await this.loadModel()
  }

  createPhysicsVehicle(position) {
    this.chassisBody = createVehicleChassis(this.config)
    this.chassisBody.position.set(position.x, position.y + 1, position.z)
    this.chassisBody.collisionFilterGroup = CollisionGroups.VEHICLE
    this.chassisBody.collisionFilterMask = CollisionMasks.VEHICLE
    this.game.physics.addBody(this.chassisBody)
    
    this.vehicle = new CANNON.RaycastVehicle({ chassisBody: this.chassisBody })
    
    const wheelPositions = this.getWheelPositions()
    wheelPositions.forEach((pos, i) => {
      const wheel = this.vehicle.addWheel({
        chassisConnectionPointLocal: new CANNON.Vec3(pos.x, pos.y, pos.z),
        directionLocal: new CANNON.Vec3(0, -1, 0),
        axleLocal: new CANNON.Vec3(1, 0, 0),
        suspensionRestLength: this.config.suspensionRestLength,
        suspensionStiffness: this.config.suspensionStiffness,
        dampingRelaxation: this.config.dampingRelaxation,
        dampingCompression: this.config.dampingCompression,
        maxSuspensionForce: 100000,
        rollInfluence: 0.01,
        wheelRadius: this.config.wheelRadius,
        customSlidingRotationalSpeed: -30,
        useCustomSlidingRotationalSpeed: true,
        frictionSlip: this.config.frictionSlip,
        sideAcceleration: 10
      })
      
      wheel.setSideFriction(this.config.frictionSlip)
      this.wheelBodies.push(wheel)
    })
    
    this.game.physics.getWorld().addVehicle(this.vehicle)
  }

  getWheelPositions() {
    const hw = this.config.chassisWidth / 2
    const hl = this.config.chassisDepth / 2
    const hh = this.config.chassisHeight / 2
    const wr = this.config.wheelRadius
    
    return [
      new THREE.Vector3(-hw, -hh + wr, hl),  // Front left
      new THREE.Vector3(hw, -hh + wr, hl),   // Front right
      new THREE.Vector3(-hw, -hh + wr, -hl), // Rear left
      new THREE.Vector3(hw, -hh + wr, -hl)   // Rear right
    ]
  }

  async loadModel() {
    try {
      const { scene } = await this.game.assets.loadGLTF(`/assets/models/vehicles/${this.type}.glb`, {
        castShadow: true,
        receiveShadow: true
      })
      this.model = scene
      this.game.scene.add(this.model)
    } catch (e) {
      console.warn(`Failed to load vehicle model ${this.type}`, e)
      this.createPlaceholderModel()
    }
  }

  createPlaceholderModel() {
    const geometry = new THREE.BoxGeometry(
      this.config.chassisWidth,
      this.config.chassisHeight,
      this.config.chassisDepth
    )
    const material = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.6, metalness: 0.5 })
    this.model = new THREE.Mesh(geometry, material)
    this.game.scene.add(this.model)
  }

  update(deltaTime) {
    this.updatePhysics()
    this.updateModel()
    this.updateAudio()
  }

  updatePhysics() {
    this.vehicle.applyEngineForce(this.engineForce, 2)
    this.vehicle.applyEngineForce(this.engineForce, 3)
    this.vehicle.setBrake(this.brakeForce, 2)
    this.vehicle.setBrake(this.brakeForce, 3)
    this.vehicle.setSteeringValue(this.steering, 0)
    this.vehicle.setSteeringValue(this.steering, 1)
    
    this.maxSpeed = this.chassisBody.velocity.length()
  }

  updateModel() {
    if (!this.model) return
    
    cannonToVector3(this.chassisBody.position, this.model.position)
    cannonToQuaternion(this.chassisBody.quaternion, this.model.quaternion)
    
    this.vehicle.wheelInfos.forEach((wheel, i) => {
      if (wheel.body) {
        const wheelModel = this.model.getObjectByName(`wheel_${i}`)
        if (wheelModel) {
          cannonToVector3(wheel.body.position, wheelModel.position)
          cannonToQuaternion(wheel.body.quaternion, wheelModel.quaternion)
        }
      }
    })
  }

  updateAudio() {
    if (this.engineSound) {
      const rpm = Math.min(this.maxSpeed / 20, 1)
      this.engineSound.playbackRate = 0.5 + rpm * 1.5
      this.engineSound.setVolume(0.3 + rpm * 0.4)
    }
  }

  setInput(input) {
    this.engineForce = input.throttle * this.config.maxEngineForce
    this.brakeForce = input.brake * this.config.maxBrakeForce
    this.steering = input.steer * this.config.maxSteeringValue
  }

  enter(player) {
    if (this.driver) return false
    
    this.driver = player
    this.isEntered = true
    player.disableControls()
    this.game.camera = this.getCameraPosition()
    this.game.audio.playVehicleSound(this.type, 'engine_start')
    return true
  }

  exit() {
    if (!this.driver) return
    
    const exitPos = this.getExitPosition()
    this.driver.enableControls(exitPos)
    this.driver = null
    this.isEntered = false
    this.game.audio.playVehicleSound(this.type, 'engine_stop')
  }

  getCameraPosition() {
    const pos = new THREE.Vector3()
    this.chassisBody.position.copy(pos)
    pos.y += 1.5
    pos.z += 2
    return pos
  }

  getExitPosition() {
    const pos = new THREE.Vector3()
    this.chassisBody.position.copy(pos)
    pos.x += 2
    pos.y += 1
    return pos
  }

  canEnter(player) {
    const playerPos = player.getCameraPosition()
    const vehiclePos = new THREE.Vector3(this.chassisBody.position.x, this.chassisBody.position.y, this.chassisBody.position.z)
    return playerPos.distanceTo(vehiclePos) < 3
  }

  dispose() {
    if (this.vehicle) this.game.physics.getWorld().removeVehicle(this.vehicle)
    if (this.chassisBody) this.game.physics.removeBody(this.chassisBody)
    if (this.model) {
      this.game.scene.remove(this.model)
      this.model.traverse(child => {
        if (child.geometry) child.geometry.dispose()
        if (child.material) {
          Array.isArray(child.material) ? child.material.forEach(m => m.dispose()) : child.material.dispose()
        }
      })
    }
  }
}

export class VehicleManager {
  constructor(game) {
    this.game = game
    this.vehicles = []
  }

  async init() {}

  spawnVehicle(type, position) {
    const vehicle = new Vehicle(this.game, { type })
    vehicle.init(position).then(() => {
      this.vehicles.push(vehicle)
    })
    return vehicle
  }

  update(deltaTime) {
    this.vehicles.forEach(v => v.update(deltaTime))
  }

  tryEnterVehicle(player) {
    for (const vehicle of this.vehicles) {
      if (vehicle.canEnter(player) && !vehicle.driver) {
        vehicle.enter(player)
        return true
      }
    }
    return false
  }

  dispose() {
    this.vehicles.forEach(v => v.dispose())
    this.vehicles = []
  }
}