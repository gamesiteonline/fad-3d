export class InputManager {
  constructor() {
    this.keys = new Map()
    this.keysPressed = new Set()
    this.keysReleased = new Set()
    this.mouse = { x: 0, y: 0, deltaX: 0, deltaY: 0, buttons: new Set() }
    this.pointerLocked = false
    this.gamepad = null
    this.gamepadIndex = -1
    this.bindings = new Map()
    this.defaultBindings = {
      forward: ['KeyW'],
      backward: ['KeyS'],
      left: ['KeyA'],
      right: ['KeyD'],
      jump: ['Space'],
      sprint: ['ShiftLeft'],
      crouch: ['ControlLeft'],
      reload: ['KeyR'],
      interact: ['KeyE'],
      weapon1: ['Digit1'],
      weapon2: ['Digit2'],
      weapon3: ['Digit3'],
      weapon4: ['Digit4'],
      pause: ['Escape'],
      leanLeft: ['KeyQ'],
      leanRight: ['KeyE'],
      inspect: ['KeyV'],
      melee: ['KeyF'],
      fire: [0],
      aim: [2]
    }
    
    this.init()
  }

  init() {
    window.addEventListener('keydown', this.onKeyDown.bind(this))
    window.addEventListener('keyup', this.onKeyUp.bind(this))
    window.addEventListener('mousemove', this.onMouseMove.bind(this))
    window.addEventListener('mousedown', this.onMouseDown.bind(this))
    window.addEventListener('mouseup', this.onMouseUp.bind(this))
    window.addEventListener('contextmenu', (e) => e.preventDefault())
    window.addEventListener('wheel', this.onWheel.bind(this))
    window.addEventListener('pointerlockchange', this.onPointerLockChange.bind(this))
    window.addEventListener('gamepadconnected', this.onGamepadConnected.bind(this))
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected.bind(this))
    
    this.loadBindings()
  }

  loadBindings() {
    const saved = localStorage.getItem('fad3d_bindings')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        Object.entries(parsed).forEach(([action, keys]) => {
          this.bindings.set(action, keys)
        })
      } catch (e) {
        console.warn('Failed to load key bindings', e)
        this.resetBindings()
      }
    } else {
      this.resetBindings()
    }
  }

  saveBindings() {
    const obj = {}
    this.bindings.forEach((keys, action) => obj[action] = keys)
    localStorage.setItem('fad3d_bindings', JSON.stringify(obj))
  }

  resetBindings() {
    this.bindings.clear()
    Object.entries(this.defaultBindings).forEach(([action, keys]) => {
      this.bindings.set(action, [...keys])
    })
    this.saveBindings()
  }

  bind(action, keys) {
    this.bindings.set(action, Array.isArray(keys) ? keys : [keys])
    this.saveBindings()
  }

  isPressed(action) {
    const keys = this.bindings.get(action)
    if (!keys) return false
    return keys.some(key => this.keysPressed.has(key))
  }

  isJustPressed(action) {
    const keys = this.bindings.get(action)
    if (!keys) return false
    return keys.some(key => this.keysPressed.has(key))
  }

  isJustReleased(action) {
    const keys = this.bindings.get(action)
    if (!keys) return false
    return keys.some(key => this.keysReleased.has(key))
  }

  getAxis1D(negativeAction, positiveAction) {
    let value = 0
    if (this.isPressed(negativeAction)) value -= 1
    if (this.isPressed(positiveAction)) value += 1
    return value
  }

  getAxis2D(negativeX, positiveX, negativeY, positiveY) {
    return {
      x: this.getAxis1D(negativeX, positiveX),
      y: this.getAxis1D(negativeY, positiveY)
    }
  }

  getMouseDelta() {
    const delta = { x: this.mouse.deltaX, y: this.mouse.deltaY }
    this.mouse.deltaX = 0
    this.mouse.deltaY = 0
    return delta
  }

  getMousePosition() {
    return { x: this.mouse.x, y: this.mouse.y }
  }

  isMouseButtonPressed(button) {
    return this.mouse.buttons.has(button)
  }

  onKeyDown(event) {
    const code = event.code
    if (!this.keys.has(code)) {
      this.keys.set(code, false)
    }
    this.keys.set(code, true)
    this.keysPressed.add(code)
  }

  onKeyUp(event) {
    const code = event.code
    this.keys.set(code, false)
    this.keysReleased.add(code)
  }

  onMouseMove(event) {
    if (this.pointerLocked) {
      this.mouse.deltaX += event.movementX
      this.mouse.deltaY += event.movementY
    }
    this.mouse.x = event.clientX
    this.mouse.y = event.clientY
  }

  onMouseDown(event) {
    this.mouse.buttons.add(event.button)
  }

  onMouseUp(event) {
    this.mouse.buttons.delete(event.button)
  }

  onWheel(event) {
    this.mouse.wheelDelta = event.deltaY
  }

  onPointerLockChange() {
    this.pointerLocked = document.pointerLockElement === document.body
  }

  onGamepadConnected(event) {
    if (this.gamepadIndex === -1) {
      this.gamepadIndex = event.gamepad.index
      this.gamepad = event.gamepad
      console.log('Gamepad connected:', this.gamepad.id)
    }
  }

  onGamepadDisconnected(event) {
    if (event.gamepad.index === this.gamepadIndex) {
      this.gamepad = null
      this.gamepadIndex = -1
      console.log('Gamepad disconnected')
    }
  }

  updateGamepad() {
    if (this.gamepadIndex !== -1) {
      const gp = navigator.getGamepads()[this.gamepadIndex]
      if (gp) this.gamepad = gp
    }
  }

  getGamepadAxis(axis) {
    if (!this.gamepad) return 0
    const value = this.gamepad.axes[axis] || 0
    return Math.abs(value) > 0.1 ? value : 0
  }

  isGamepadButtonPressed(index) {
    if (!this.gamepad) return false
    const btn = this.gamepad.buttons[index]
    return btn && btn.pressed
  }

  requestPointerLock() {
    document.body.requestPointerLock().catch(() => {})
  }

  exitPointerLock() {
    document.exitPointerLock()
  }

  update() {
    this.keysPressed.clear()
    this.keysReleased.clear()
    this.mouse.wheelDelta = 0
    this.updateGamepad()
  }

  getBindingKeys(action) {
    return this.bindings.get(action) || []
  }

  setBinding(action, keys) {
    this.bindings.set(action, Array.isArray(keys) ? keys : [keys])
    this.saveBindings()
  }

  getAllBindings() {
    const obj = {}
    this.bindings.forEach((keys, action) => obj[action] = keys)
    return obj
  }
}

export const inputManager = new InputManager()