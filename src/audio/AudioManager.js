import * as THREE from 'three'
import { AudioConstants } from '../utils/Constants.js'

export class AudioManager {
  constructor(game) {
    this.game = game
    this.listener = game.assets.getAudioListener()
    this.sounds = new Map()
    this.soundPools = new Map()
    this.music = null
    this.currentMusic = null
    this.masterVolume = AudioConstants.MASTER_VOLUME
    this.sfxVolume = AudioConstants.SFX_VOLUME
    this.musicVolume = AudioConstants.MUSIC_VOLUME
    this.footstepTimer = 0
    this.lastSurface = 'default'
  }

  async init() {
    this.game.camera.add(this.listener)
    await this.loadSounds()
  }

  async loadSounds() {
    const soundManifest = {
      weapons: {
        pistol_fire: '/assets/audio/weapons/pistol_fire.mp3',
        pistol_reload: '/assets/audio/weapons/pistol_reload.mp3',
        rifle_fire: '/assets/audio/weapons/rifle_fire.mp3',
        rifle_reload: '/assets/audio/weapons/rifle_reload.mp3',
        shotgun_fire: '/assets/audio/weapons/shotgun_fire.mp3',
        shotgun_reload: '/assets/audio/weapons/shotgun_reload.mp3',
        sniper_fire: '/assets/audio/weapons/sniper_fire.mp3',
        sniper_reload: '/assets/audio/weapons/sniper_reload.mp3',
        grenade_fire: '/assets/audio/weapons/grenade_fire.mp3',
        grenade_explosion: '/assets/audio/weapons/explosion.mp3'
      },
      foley: {
        footstep_concrete: '/assets/audio/foley/footstep_concrete.mp3',
        footstep_metal: '/assets/audio/foley/footstep_metal.mp3',
        footstep_wood: '/assets/audio/foley/footstep_wood.mp3',
        footstep_dirt: '/assets/audio/foley/footstep_dirt.mp3',
        jump: '/assets/audio/foley/jump.mp3',
        land: '/assets/audio/foley/land.mp3',
        body_fall: '/assets/audio/foley/body_fall.mp3'
      },
      vehicles: {
        engine_start: '/assets/audio/vehicles/engine_start.mp3',
        engine_loop: '/assets/audio/vehicles/engine_loop.mp3',
        engine_stop: '/assets/audio/vehicles/engine_stop.mp3',
        tire_skid: '/assets/audio/vehicles/tire_skid.mp3',
        crash: '/assets/audio/vehicles/crash.mp3'
      },
      enemies: {
        grunt_hurt: '/assets/audio/enemies/grunt_hurt.mp3',
        grunt_death: '/assets/audio/enemies/grunt_death.mp3',
        grunt_attack: '/assets/audio/enemies/grunt_attack.mp3',
        heavy_hurt: '/assets/audio/enemies/heavy_hurt.mp3',
        heavy_death: '/assets/audio/enemies/heavy_death.mp3',
        heavy_attack: '/assets/audio/enemies/heavy_attack.mp3',
        drone_hurt: '/assets/audio/enemies/drone_hurt.mp3',
        drone_death: '/assets/audio/enemies/drone_death.mp3',
        drone_attack: '/assets/audio/enemies/drone_attack.mp3',
        mutant_hurt: '/assets/audio/enemies/mutant_hurt.mp3',
        mutant_death: '/assets/audio/enemies/mutant_death.mp3',
        mutant_attack: '/assets/audio/enemies/mutant_attack.mp3'
      },
      music: {
        ambient: '/assets/audio/music/ambient.mp3',
        combat: '/assets/audio/music/combat.mp3',
        victory: '/assets/audio/music/victory.mp3'
      }
    }
    
    for (const [category, sounds] of Object.entries(soundManifest)) {
      for (const [name, url] of Object.entries(sounds)) {
        try {
          const buffer = await this.game.assets.loadAudioBuffer(url)
          this.sounds.set(`${category}_${name}`, buffer)
          if (!this.soundPools.has(`${category}_${name}`)) {
            this.soundPools.set(`${category}_${name}`, [])
          }
        } catch (e) {
          console.warn(`Failed to load sound: ${url}`, e)
        }
      }
    }
  }

  playSound(category, name, options = {}) {
    const key = `${category}_${name}`
    const buffer = this.sounds.get(key)
    if (!buffer) return null
    
    let sound = this.getPooledSound(key)
    if (!sound) {
      sound = new THREE.PositionalAudio(this.listener)
      sound.setBuffer(buffer)
      this.soundPools.get(key).push(sound)
    }
    
    sound.setRefDistance(options.refDistance || 1)
    sound.setMaxDistance(options.maxDistance || 50)
    sound.setRolloffFactor(options.rolloffFactor || 1)
    sound.setVolume((options.volume || 1) * this.sfxVolume * this.masterVolume)
    sound.setLoop(options.loop || false)
    
    if (options.position) {
      sound.position.copy(options.position)
    }
    
    if (options.object) {
      options.object.add(sound)
    }
    
    sound.play()
    return sound
  }

  getPooledSound(key) {
    const pool = this.soundPools.get(key)
    if (!pool) return null
    for (const sound of pool) {
      if (!sound.isPlaying) return sound
    }
    if (pool.length < 4) return null
    return pool[0]
  }

  playWeaponSound(weapon, action, position) {
    this.playSound('weapons', `${weapon}_${action}`, { position, volume: 1 })
  }

  playFootstep(surface = 'concrete') {
    const now = this.game.getTime()
    const interval = this.game.player.isSprinting ? AudioConstants.FOOTSTEP_INTERVAL_SPRINT :
                     this.game.player.isCrouching ? AudioConstants.FOOTSTEP_INTERVAL_CROUCH :
                     AudioConstants.FOOTSTEP_INTERVAL_WALK
    
    if (now - this.footstepTimer < interval) return
    this.footstepTimer = now
    
    this.playSound('foley', `footstep_${surface}`, { 
      position: this.game.player.getCameraPosition(),
      volume: this.game.player.isCrouching ? 0.3 : (this.game.player.isSprinting ? 1 : 0.7)
    })
  }

  playEnemySound(type, action, position) {
    this.playSound('enemies', `${type.toLowerCase()}_${action}`, { position, volume: 0.8 })
  }

  playVehicleSound(type, action, position) {
    if (action === 'engine_loop') {
      if (this.engineSound && this.engineSound.isPlaying) return this.engineSound
      this.engineSound = this.playSound('vehicles', `${type}_${action}`, { position, loop: true, volume: 0.5 })
      return this.engineSound
    }
    return this.playSound('vehicles', `${type}_${action}`, { position, volume: 1 })
  }

  playMusic(track, fadeTime = 2) {
    const buffer = this.sounds.get(`music_${track}`)
    if (!buffer) return
    
    if (this.music && this.music.isPlaying) {
      this.fadeOutMusic(fadeTime).then(() => this.startMusic(buffer, fadeTime))
    } else {
      this.startMusic(buffer, fadeTime)
    }
    this.currentMusic = track
  }

  startMusic(buffer, fadeTime) {
    this.music = new THREE.Audio(this.listener)
    this.music.setBuffer(buffer)
    this.music.setLoop(true)
    this.music.setVolume(0)
    this.music.play()
    
    const targetVolume = this.musicVolume * this.masterVolume
    const startTime = this.game.getTime()
    const fade = () => {
      const elapsed = this.game.getTime() - startTime
      const progress = Math.min(elapsed / fadeTime, 1)
      this.music.setVolume(targetVolume * progress)
      if (progress < 1) requestAnimationFrame(fade)
    }
    fade()
  }

  fadeOutMusic(fadeTime) {
    return new Promise(resolve => {
      if (!this.music || !this.music.isPlaying) {
        resolve()
        return
      }
      const startVolume = this.music.getVolume()
      const startTime = this.game.getTime()
      const fade = () => {
        const elapsed = this.game.getTime() - startTime
        const progress = Math.min(elapsed / fadeTime, 1)
        this.music.setVolume(startVolume * (1 - progress))
        if (progress < 1) requestAnimationFrame(fade)
        else {
          this.music.stop()
          resolve()
        }
      }
      fade()
    })
  }

  stopMusic() {
    if (this.music) {
      this.music.stop()
      this.music = null
      this.currentMusic = null
    }
  }

  pauseAll() {
    this.soundPools.forEach(pool => {
      pool.forEach(sound => {
        if (sound.isPlaying) sound.pause()
      })
    })
    if (this.music && this.music.isPlaying) this.music.pause()
  }

  resumeAll() {
    this.soundPools.forEach(pool => {
      pool.forEach(sound => {
        if (sound.context.state === 'suspended') sound.context.resume()
      })
    })
    if (this.music) this.music.play()
  }

  setMasterVolume(volume) {
    this.masterVolume = Math.max(0, Math.min(1, volume))
    this.updateAllVolumes()
  }

  setSfxVolume(volume) {
    this.sfxVolume = Math.max(0, Math.min(1, volume))
    this.updateAllVolumes()
  }

  setMusicVolume(volume) {
    this.musicVolume = Math.max(0, Math.min(1, volume))
    if (this.music) this.music.setVolume(this.musicVolume * this.masterVolume)
  }

  updateAllVolumes() {
    this.soundPools.forEach(pool => {
      pool.forEach(sound => {
        if (sound.isPlaying) {
          const baseVolume = sound.userData.baseVolume || 1
          sound.setVolume(baseVolume * this.sfxVolume * this.masterVolume)
        }
      })
    })
  }

  update(deltaTime) {
    if (this.game.player.isGrounded && (this.game.player.body.velocity.x !== 0 || this.game.player.body.velocity.z !== 0)) {
      const speed = Math.sqrt(this.game.player.body.velocity.x ** 2 + this.game.player.body.velocity.z ** 2)
      if (speed > 1) {
        this.playFootstep(this.getSurfaceMaterial())
      }
    }
  }

  getSurfaceMaterial() {
    const result = this.game.physics.raycastClosest(
      { x: this.game.player.body.position.x, y: this.game.player.body.position.y, z: this.game.player.body.position.z },
      { x: 0, y: -1, z: 0 },
      2,
      0x10
    )
    if (result.hit && result.body.material) {
      return result.body.material.name || 'default'
    }
    return 'default'
  }

  dispose() {
    this.soundPools.forEach(pool => {
      pool.forEach(sound => sound.disconnect())
    })
    this.soundPools.clear()
    this.sounds.clear()
    if (this.music) this.music.disconnect()
  }
}