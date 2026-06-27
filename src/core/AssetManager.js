import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export class AssetManager {
  constructor(renderer) {
    this.renderer = renderer
    this.cache = new Map()
    this.loadingPromises = new Map()
    this.gltfLoader = null
    this.textureLoader = new THREE.TextureLoader()
    this.audioListener = null
    this.audioLoader = null
    this.initLoaders()
  }

  initLoaders() {
    this.gltfLoader = new GLTFLoader()
    
    const dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/')
    dracoLoader.setDecoderConfig({ type: 'js' })
    this.gltfLoader.setDRACOLoader(dracoLoader)
    
    const ktx2Loader = new KTX2Loader()
    ktx2Loader.setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.185.0/examples/jsm/libs/basis/')
    ktx2Loader.detectSupport(this.renderer)
    this.gltfLoader.setKTX2Loader(ktx2Loader)
    
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder)
    
    this.audioListener = new THREE.AudioListener()
    this.audioLoader = new THREE.AudioLoader()
  }

  async loadGLTF(url, options = {}) {
    if (this.cache.has(url)) {
      return this.cache.get(url).clone()
    }
    
    if (this.loadingPromises.has(url)) {
      const cached = await this.loadingPromises.get(url)
      return cached.clone()
    }
    
    const promise = new Promise((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          const processed = this.processGLTF(gltf, options)
          this.cache.set(url, processed)
          this.loadingPromises.delete(url)
          resolve(processed)
        },
        (progress) => {
          if (options.onProgress) options.onProgress(progress)
        },
        (error) => {
          this.loadingPromises.delete(url)
          reject(error)
        }
      )
    })
    
    this.loadingPromises.set(url, promise)
    return promise
  }

  processGLTF(gltf, options) {
    const scene = gltf.scene || gltf.scenes[0]
    
    scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = options.castShadow !== false
        child.receiveShadow = options.receiveShadow !== false
        
        if (child.material) {
          const materials = Array.isArray(child.material) ? child.material : [child.material]
          materials.forEach(mat => {
            if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
              mat.envMapIntensity = options.envMapIntensity ?? 1
            }
          })
        }
        
        if (options.computeBounds) {
          child.geometry.computeBoundingBox()
          child.geometry.computeBoundingSphere()
        }
      }
    })
    
    if (options.center) {
      const box = new THREE.Box3().setFromObject(scene)
      const center = box.getCenter(new THREE.Vector3())
      scene.position.sub(center)
    }
    
    if (options.scale) {
      scene.scale.setScalar(options.scale)
    }
    
    return { scene, animations: gltf.animations, asset: gltf.asset, parser: gltf.parser }
  }

  async loadTexture(url, options = {}) {
    if (this.cache.has(url)) {
      return this.cache.get(url).clone()
    }
    
    return new Promise((resolve, reject) => {
      this.textureLoader.load(
        url,
        (texture) => {
          texture.colorSpace = options.colorSpace || THREE.SRGBColorSpace
          texture.wrapS = options.wrapS || THREE.RepeatWrapping
          texture.wrapT = options.wrapT || THREE.RepeatWrapping
          texture.magFilter = options.magFilter || THREE.LinearFilter
          texture.minFilter = options.minFilter || THREE.LinearMipmapLinearFilter
          texture.generateMipmaps = options.generateMipmaps !== false
          texture.anisotropy = options.anisotropy || this.renderer.capabilities.getMaxAnisotropy()
          
          if (options.flipY !== undefined) texture.flipY = options.flipY
          
          this.cache.set(url, texture)
          resolve(texture)
        },
        undefined,
        reject
      )
    })
  }

  async loadAudio(url, options = {}) {
    if (this.cache.has(url)) {
      return this.cache.get(url)
    }
    
    return new Promise((resolve, reject) => {
      this.audioLoader.load(
        url,
        (buffer) => {
          this.cache.set(url, buffer)
          resolve(buffer)
        },
        undefined,
        reject
      )
    })
  }

  async loadAudioBuffer(url) {
    return this.loadAudio(url)
  }

  getCached(url) {
    return this.cache.get(url)
  }

  hasCached(url) {
    return this.cache.has(url)
  }

  clearCache() {
    this.cache.forEach((asset) => {
      if (asset.isTexture) asset.dispose()
      else if (asset.isBufferGeometry) asset.dispose()
      else if (asset.isMaterial) asset.dispose()
      else if (asset.scene) asset.scene.traverse(c => {
        if (c.geometry) c.geometry.dispose()
        if (c.material) {
          const mats = Array.isArray(c.material) ? c.material : [c.material]
          mats.forEach(m => m.dispose())
        }
      })
    })
    this.cache.clear()
  }

  preload(urls, onProgress) {
    const promises = urls.map((url, i) => {
      if (url.endsWith('.glb') || url.endsWith('.gltf')) return this.loadGLTF(url)
      if (url.match(/\.(png|jpg|jpeg|webp|ktx2)$/i)) return this.loadTexture(url)
      if (url.match(/\.(mp3|ogg|wav)$/i)) return this.loadAudio(url)
      return Promise.resolve()
    })
    
    return Promise.all(promises.map((p, i) => p.then(r => {
      if (onProgress) onProgress((i + 1) / promises.length)
      return r
    })))
  }

  getAudioListener() {
    return this.audioListener
  }

  createPositionalAudio(buffer, options = {}) {
    const audio = new THREE.PositionalAudio(this.audioListener)
    audio.setBuffer(buffer)
    audio.setRefDistance(options.refDistance || 1)
    audio.setMaxDistance(options.maxDistance || 50)
    audio.setRolloffFactor(options.rolloffFactor || 1)
    audio.setVolume(options.volume || 1)
    audio.setLoop(options.loop || false)
    return audio
  }
}