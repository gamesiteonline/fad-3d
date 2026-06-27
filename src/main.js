import * as THREE from 'three'
import { Game } from './core/Game.js'

const canvas = document.createElement('canvas')
canvas.id = 'game-canvas'
document.getElementById('app').appendChild(canvas)

const game = new Game(canvas)
window.game = game

game.start().catch(console.error)

window.addEventListener('beforeunload', () => {
  game.dispose()
})