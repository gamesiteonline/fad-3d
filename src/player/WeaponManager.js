import { WeaponBase, HitscanWeapon, ProjectileWeapon, ShotgunWeapon } from './weapons/WeaponClasses.js'
import { WeaponConstants } from '../utils/Constants.js'

export class WeaponManager {
  constructor(game) {
    this.game = game
    this.weapons = new Map()
    this.currentWeapon = null
    this.currentWeaponName = null
    this.weaponSlots = ['pistol', 'rifle', 'shotgun']
    this.weaponModels = {}
  }

  async init() {
    await this.createWeapons()
    this.equip(this.weaponSlots[1])
  }

  async createWeapons() {
    const weaponConfigs = [
      {
        name: 'pistol',
        type: 'hitscan',
        modelUrl: '/assets/models/weapons/blaster-a.glb',
        modelScale: 0.8,
        ...WeaponConstants.PISTOL
      },
      {
        name: 'rifle',
        type: 'hitscan',
        modelUrl: '/assets/models/weapons/blaster-e.glb',
        modelScale: 1.0,
        ...WeaponConstants.RIFLE
      },
      {
        name: 'shotgun',
        type: 'shotgun',
        modelUrl: '/assets/models/weapons/blaster-p.glb',
        modelScale: 1.0,
        ...WeaponConstants.SHOTGUN
      }
    ]
    
    for (const config of weaponConfigs) {
      let weapon
      if (config.type === 'shotgun') {
        weapon = new ShotgunWeapon(this.game, config)
      } else if (config.type === 'projectile') {
        weapon = new ProjectileWeapon(this.game, config)
      } else {
        weapon = new HitscanWeapon(this.game, config)
      }
      
      await weapon.init()
      this.weapons.set(config.name, weapon)
    }
  }

  equip(weaponName) {
    const weapon = this.weapons.get(weaponName)
    if (!weapon || weapon === this.currentWeapon) return
    
    if (this.currentWeapon) {
      this.currentWeapon.unequip()
    }
    
    this.currentWeapon = weapon
    this.currentWeaponName = weaponName
    weapon.equip()
    this.game.ui.updateWeaponUI(weaponName, weapon.getAmmoInfo())
  }

  switchWeapon(delta) {
    const currentIndex = this.weaponSlots.indexOf(this.currentWeaponName)
    let newIndex = (currentIndex + delta + this.weaponSlots.length) % this.weaponSlots.length
    this.equip(this.weaponSlots[newIndex])
  }

  update(deltaTime) {
    if (this.currentWeapon) {
      this.currentWeapon.update(deltaTime)
      this.game.ui.updateAmmoUI(this.currentWeapon.getAmmoInfo())
    }
  }

  tryFire() {
    if (this.currentWeapon) {
      return this.currentWeapon.fire()
    }
    return false
  }

  tryReload() {
    if (this.currentWeapon) {
      return this.currentWeapon.startReload()
    }
    return false
  }

  inspect() {
    if (this.currentWeapon) {
      this.currentWeapon.inspect()
    }
  }

  getCurrentWeapon() {
    return this.currentWeapon
  }

  getCurrentWeaponName() {
    return this.currentWeaponName
  }

  getWeapon(name) {
    return this.weapons.get(name)
  }

  addAmmo(weaponName, amount) {
    const weapon = this.weapons.get(weaponName)
    if (weapon) weapon.addAmmo(amount)
  }

  reset() {
    this.weapons.forEach(w => {
      w.currentAmmo = w.config.magSize
      w.reserveAmmo = w.config.reserveAmmo
      w.totalAmmo = w.currentAmmo + w.reserveAmmo
      w.isReloading = false
    })
    if (this.currentWeapon) {
      this.game.ui.updateAmmoUI(this.currentWeapon.getAmmoInfo())
    }
  }

  dispose() {
    this.weapons.forEach(w => w.dispose())
    this.weapons.clear()
  }
}