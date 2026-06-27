import * as THREE from 'three'
import * as CANNON from 'cannon-es'

export function lerp(a, b, t) {
  return a + (b - a) * t
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

export function smoothStep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

export function smootherStep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * t * (t * (t * 6 - 15) + 10)
}

export function randomRange(min, max) {
  return min + Math.random() * (max - min)
}

export function randomInSphere(radius) {
  const u = Math.random()
  const v = Math.random()
  const theta = 2 * Math.PI * u
  const phi = Math.acos(2 * v - 1)
  const r = radius * Math.cbrt(Math.random())
  return new THREE.Vector3(
    r * Math.sin(phi) * Math.cos(theta),
    r * Math.sin(phi) * Math.sin(theta),
    r * Math.cos(phi)
  )
}

export function randomInCone(direction, angle) {
  const cosAngle = Math.cos(angle)
  const theta = 2 * Math.PI * Math.random()
  const z = cosAngle + (1 - cosAngle) * Math.random()
  const sinT = Math.sqrt(1 - z * z)
  const x = sinT * Math.cos(theta)
  const y = sinT * Math.sin(theta)
  const v = new THREE.Vector3(x, y, z)
  const axis = new THREE.Vector3(0, 1, 0)
  const quat = new THREE.Quaternion().setFromUnitVectors(axis, direction.clone().normalize())
  return v.applyQuaternion(quat)
}

export function degreesToRadians(deg) {
  return deg * (Math.PI / 180)
}

export function radiansToDegrees(rad) {
  return rad * (180 / Math.PI)
}

export function getForwardVector(quaternion) {
  const forward = new THREE.Vector3(0, 0, -1)
  return forward.applyQuaternion(quaternion)
}

export function getRightVector(quaternion) {
  const right = new THREE.Vector3(1, 0, 0)
  return right.applyQuaternion(quaternion)
}

export function getUpVector(quaternion) {
  const up = new THREE.Vector3(0, 1, 0)
  return up.applyQuaternion(quaternion)
}

export function quaternionFromEuler(x, y, z) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))
}

export function eulerFromQuaternion(quaternion) {
  return new THREE.Euler().setFromQuaternion(quaternion)
}

export function damp(current, target, smoothing, dt) {
  return current + (target - current) * (1 - Math.exp(-smoothing * dt))
}

export function springDamper(current, target, velocity, stiffness, damping, dt) {
  const force = stiffness * (target - current) - damping * velocity
  velocity += force * dt
  current += velocity * dt
  return { current, velocity }
}

export function solveSpringDamper(current, target, velocity, stiffness, damping, dt) {
  const result = springDamper(current, target, velocity, stiffness, damping, dt)
  return { value: result.current, velocity: result.velocity }
}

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

export function matrix4ToCannon(mat, target = new CANNON.Mat3()) {
  target.e[0] = mat.elements[0]; target.e[1] = mat.elements[1]; target.e[2] = mat.elements[2]
  target.e[3] = mat.elements[4]; target.e[4] = mat.elements[5]; target.e[5] = mat.elements[6]
  target.e[6] = mat.elements[8]; target.e[7] = mat.elements[9]; target.e[8] = mat.elements[10]
  return target
}

export function calculateInertiaBox(mass, halfExtents) {
  const w = halfExtents.x * 2, h = halfExtents.y * 2, d = halfExtents.z * 2
  return new CANNON.Vec3(
    (mass / 12) * (h * h + d * d),
    (mass / 12) * (w * w + d * d),
    (mass / 12) * (w * w + h * h)
  )
}

export function calculateInertiaSphere(mass, radius) {
  const i = (2 / 5) * mass * radius * radius
  return new CANNON.Vec3(i, i, i)
}

export function calculateInertiaCylinder(mass, radius, height) {
  return new CANNON.Vec3(
    (mass / 12) * (3 * radius * radius + height * height),
    (mass / 2) * radius * radius,
    (mass / 12) * (3 * radius * radius + height * height)
  )
}