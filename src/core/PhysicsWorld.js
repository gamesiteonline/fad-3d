import * as CANNON from 'cannon-es'
import * as THREE from 'three'
import { CollisionGroups, CollisionMasks, PhysicsMaterials } from '../utils/Constants.js'

export function vector3ToCannon(vec, target = new CANNON.Vec3()) {
  target.x = vec.x
  target.y = vec.y
  target.z = vec.z
  return target
}

export function cannonToVector3(vec, target = new THREE.Vector3()) {
  target.x = vec.x
  target.y = vec.y
  target.z = vec.z
  return target
}

export function quaternionToCannon(quat, target = new CANNON.Quaternion()) {
  target.x = quat.x
  target.y = quat.y
  target.z = quat.z
  target.w = quat.w
  return target
}

export function cannonToQuaternion(quat, target = new THREE.Quaternion()) {
  target.x = quat.x
  target.y = quat.y
  target.z = quat.z
  target.w = quat.w
  return target
}

export class PhysicsWorld {
  constructor() {
    this.world = new CANNON.World()
    this.fixedTimeStep = 1 / 60
    this.maxSubSteps = 3
    this.lastTime = 0
    this.accumulator = 0
    
    this.setupWorld()
    this.createMaterials()
    this.setupCollisionMatrix()
  }

  setupWorld() {
    this.world.gravity.set(0, -9.82, 0)
    this.world.broadphase = new CANNON.SAPBroadphase(this.world)
    this.world.solver.iterations = 10
    this.world.solver.tolerance = 0.0001
    this.world.allowSleep = true
    this.world.sleepSpeedLimit = 0.1
    this.world.sleepTimeLimit = 1
  }

  createMaterials() {
    this.materials = {}
    this.contactMaterials = {}
    
    for (const [key, props] of Object.entries(PhysicsMaterials)) {
      const material = new CANNON.Material(props.name)
      material.friction = props.friction
      material.restitution = props.restitution
      this.materials[key.toLowerCase()] = material
    }
    
    this.defaultMaterial = new CANNON.Material('default')
    this.defaultMaterial.friction = 0.4
    this.defaultMaterial.restitution = 0.2
    
    this.defaultContactMaterial = new CANNON.ContactMaterial(
      this.defaultMaterial,
      this.defaultMaterial,
      { friction: 0.4, restitution: 0.2 }
    )
    this.world.defaultContactMaterial = this.defaultContactMaterial
  }

  setupCollisionMatrix() {
    for (const [groupKey, mask] of Object.entries(CollisionMasks)) {
      const group = CollisionGroups[groupKey]
      if (!group) continue
      
      for (const [otherKey, otherGroup] of Object.entries(CollisionGroups)) {
        if (group === otherGroup) continue
        const shouldCollide = (mask & otherGroup) !== 0
        if (!shouldCollide) {
          const matA = this.materials[groupKey.toLowerCase()] || this.defaultMaterial
          const matB = this.materials[otherKey.toLowerCase()] || this.defaultMaterial
          const contactMat = new CANNON.ContactMaterial(matA, matB, {
            friction: 0, restitution: 0, contactEquationStiffness: 0, contactEquationRelaxation: 1
          })
          this.contactMaterials[`${groupKey}_${otherKey}`] = contactMat
          this.world.addContactMaterial(contactMat)
        }
      }
    }
  }

  step(deltaTime) {
    this.accumulator += deltaTime
    while (this.accumulator >= this.fixedTimeStep) {
      this.world.step(this.fixedTimeStep)
      this.accumulator -= this.fixedTimeStep
    }
    this.lastTime = deltaTime
  }

  addBody(body) {
    this.world.addBody(body)
  }

  removeBody(body) {
    this.world.removeBody(body)
  }

  addConstraint(constraint) {
    this.world.addConstraint(constraint)
  }

  removeConstraint(constraint) {
    this.world.removeConstraint(constraint)
  }

  raycast(from, to, collisionFilterMask = -1, collisionFilterGroup = -1) {
    const ray = new CANNON.Ray(
      new CANNON.Vec3(from.x, from.y, from.z),
      new CANNON.Vec3(to.x - from.x, to.y - from.y, to.z - from.z).normalize()
    )
    ray._updateDirection()
    const result = new CANNON.RaycastResult()
    ray.intersectWorld(this.world, {
      collisionFilterMask,
      collisionFilterGroup,
      skipBackfaces: true
    }, result)
    return result
  }

  raycastClosest(from, direction, distance, collisionFilterMask = -1, collisionFilterGroup = -1) {
    const ray = new CANNON.Ray(
      new CANNON.Vec3(from.x, from.y, from.z),
      new CANNON.Vec3(direction.x, direction.y, direction.z)
    )
    const result = new CANNON.RaycastResult()
    ray.intersectWorld(this.world, {
      collisionFilterMask,
      collisionFilterGroup,
      skipBackfaces: true
    }, result)
    if (result.hasHit && result.distance <= distance) {
      return {
        hit: true,
        distance: result.distance,
        point: new CANNON.Vec3().copy(result.hitPointWorld),
        normal: new CANNON.Vec3().copy(result.hitNormalWorld),
        body: result.body,
        shape: result.shape
      }
    }
    return { hit: false }
  }

  sphereCast(center, radius, direction, distance, collisionFilterMask = -1, collisionFilterGroup = -1) {
    const from = new CANNON.Vec3().copy(center).vsub(new CANNON.Vec3().copy(direction).scale(radius))
    const to = new CANNON.Vec3().copy(center).vadd(new CANNON.Vec3().copy(direction).scale(distance + radius))
    return this.raycast(from, to, collisionFilterMask, collisionFilterGroup)
  }

  getWorld() {
    return this.world
  }
}

export function createBody(config) {
  const { mass, shape, position, rotation, material, type = 'dynamic', collisionFilterGroup, collisionFilterMask, linearDamping = 0.01, angularDamping = 0.01 } = config
  
  const body = new CANNON.Body({ mass, shape, material: material || null })
  
  if (position) body.position.copy(position)
  if (rotation) body.quaternion.copy(rotation)
  if (collisionFilterGroup) body.collisionFilterGroup = collisionFilterGroup
  if (collisionFilterMask) body.collisionFilterMask = collisionFilterMask
  body.linearDamping = linearDamping
  body.angularDamping = angularDamping
  body.type = type === 'kinematic' ? CANNON.Body.KINEMATIC : type === 'static' ? CANNON.Body.STATIC : CANNON.Body.DYNAMIC
  
  return body
}

export function createBoxBody(halfExtents, config = {}) {
  const shape = new CANNON.Box(new CANNON.Vec3(halfExtents.x, halfExtents.y, halfExtents.z))
  return createBody({ ...config, shape })
}

export function createSphereBody(radius, config = {}) {
  const shape = new CANNON.Sphere(radius)
  return createBody({ ...config, shape })
}

export function createCylinderBody(radiusTop, radiusBottom, height, numSegments = 8, config = {}) {
  const shape = new CANNON.Cylinder(radiusTop, radiusBottom, height, numSegments)
  return createBody({ ...config, shape })
}

export function createCapsuleBody(radius, height, config = {}) {
  const sphereShape = new CANNON.Sphere(radius)
  const cylinderShape = new CANNON.Cylinder(radius, radius, height, 8)
  const body = new CANNON.Body({ mass: config.mass || 0 })
  
  body.addShape(sphereShape, new CANNON.Vec3(0, height / 2, 0))
  body.addShape(cylinderShape, new CANNON.Vec3(0, 0, 0))
  body.addShape(sphereShape, new CANNON.Vec3(0, -height / 2, 0))
  
  if (config.position) body.position.copy(config.position)
  if (config.rotation) body.quaternion.copy(config.rotation)
  if (config.material) body.material = config.material
  if (config.collisionFilterGroup) body.collisionFilterGroup = config.collisionFilterGroup
  if (config.collisionFilterMask) body.collisionFilterMask = config.collisionFilterMask
  body.linearDamping = config.linearDamping || 0.01
  body.angularDamping = config.angularDamping || 0.01
  body.type = config.type === 'kinematic' ? CANNON.Body.KINEMATIC : config.type === 'static' ? CANNON.Body.STATIC : CANNON.Body.DYNAMIC
  
  return body
}

export function createTrimeshBody(vertices, indices, config = {}) {
  const shape = new CANNON.Trimesh(vertices, indices)
  return createBody({ ...config, shape })
}

export function createConvexPolyhedronBody(points, config = {}) {
  const shape = new CANNON.ConvexPolyhedron(points.map(p => new CANNON.Vec3(p.x, p.y, p.z)))
  return createBody({ ...config, shape })
}

export function createVehicleChassis(config) {
  const shape = new CANNON.Box(new CANNON.Vec3(
    config.chassisWidth / 2,
    config.chassisHeight / 2,
    config.chassisDepth / 2
  ))
  return createBody({ 
    ...config, 
    shape, 
    mass: config.mass 
  })
}

export function createWheelBody(config) {
  const shape = new CANNON.Cylinder(config.wheelRadius, config.wheelRadius, config.wheelWidth, 16)
  const body = new CANNON.Body({ mass: 0, shape })
  body.collisionFilterGroup = CollisionGroups.VEHICLE
  body.collisionFilterMask = CollisionMasks.VEHICLE
  return body
}