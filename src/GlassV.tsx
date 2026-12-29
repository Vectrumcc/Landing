import { useEffect, useRef } from 'react'
import { fragmentShader, vertexShader } from './glass.frag.ts'

const REVEAL_MS = 2400
const MAX_PIXEL_RATIO = 2
/**
 * What to give up on slow devices, in order. The glass moves slowly, so frames go before sharpness.
 * A level is left for the next when frames take longer than `limit` ms on average.
 */
const LEVELS = [
  { scale: 1, interval: 0, limit: 24 },
  { scale: 1, interval: 30, limit: 42 },
  { scale: 0.75, interval: 30, limit: Infinity },
]
const SAMPLE_MS = 1500

/** How far the lights have turned, as a column-major matrix for the shader. */
function lightRotation(seconds: number, tilt: { x: number; y: number }) {
  const a = 0.45 * Math.sin(seconds * 0.19) + tilt.x * 0.5
  const b = 0.18 * Math.cos(seconds * 0.23) + tilt.y * 0.4
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]
  return [ca, sa * cb, sa * sb, -sa, ca * cb, ca * sb, 0, -sb, cb]
}

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
  console.warn(gl.getProgramInfoLog(program))
  gl.deleteProgram(program)
  return null
}

/** Draws the glass until the returned function is called, or returns null if WebGL is unavailable. */
function startGlass(canvas: HTMLCanvasElement, onLost: () => void) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false })
  const program = gl && createProgram(gl)
  if (!gl || !program) return null
  gl.useProgram(program)

  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const resolution = uniform('resolution')
  const time = uniform('time')
  const reveal = uniform('reveal')
  const lights = uniform('lights')

  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const events = new AbortController()
  const pointer = { x: 0, y: 0 }
  const eased = { x: 0, y: 0 }
  let request = 0
  let elapsed = 0
  let last = 0
  let drawn = 0
  let level = 0
  let frames = 0
  let sampled = 0
  let onScreen = true

  function size() {
    const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO) * LEVELS[level].scale
    return {
      width: Math.max(1, Math.round(canvas.clientWidth * ratio)),
      height: Math.max(1, Math.round(canvas.clientHeight * ratio)),
    }
  }

  function resize() {
    Object.assign(canvas, size())
    gl!.viewport(0, 0, canvas.width, canvas.height)
  }

  function draw() {
    const progress = motion.matches ? Math.min(1, elapsed / REVEAL_MS) : 1
    gl!.uniform2f(resolution, canvas.width, canvas.height)
    const seconds = motion.matches ? elapsed / 1000 : 0
    gl!.uniform1f(time, seconds)
    gl!.uniform1f(reveal, 1 - (1 - progress) ** 2.2)
    gl!.uniformMatrix3fv(lights, false, lightRotation(seconds, eased))
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  function frame(now: number) {
    request = requestAnimationFrame(frame)
    const passed = last ? now - last : 0
    const delta = Math.min(passed, 100)
    last = now
    elapsed += delta

    const follow = 1 - Math.exp(-delta / 380)
    eased.x += (pointer.x - eased.x) * follow
    eased.y += (pointer.y - eased.y) * follow

    // Loading makes the first moments slow everywhere, so judge speed after the reveal.
    if (elapsed > REVEAL_MS) {
      sampled += passed
      frames++
      if (sampled > SAMPLE_MS) {
        if (sampled / frames > LEVELS[level].limit) {
          level++
          resize()
        }
        frames = sampled = 0
      }
    }
    if (now - drawn < LEVELS[level].interval) return
    drawn = now
    draw()
  }

  /** Animates while visible. With reduced motion, draws one still frame instead. */
  function update() {
    cancelAnimationFrame(request)
    last = drawn = level = frames = sampled = 0
    if (document.hidden || !onScreen) return
    resize()
    if (motion.matches) {
      request = requestAnimationFrame(frame)
    } else {
      eased.x = eased.y = 0
      draw()
    }
  }

  const { signal } = events
  window.addEventListener(
    'resize',
    () => {
      // Phones also report this when the address bar slides away, which leaves the glass as it is.
      const { width, height } = size()
      if (canvas.width !== width || canvas.height !== height) update()
    },
    { signal },
  )
  const observer = new IntersectionObserver((entries) => {
    const visible = entries[entries.length - 1].isIntersecting
    if (visible === onScreen) return
    onScreen = visible
    update()
  })
  observer.observe(canvas)
  document.addEventListener('visibilitychange', update, { signal })
  motion.addEventListener('change', update, { signal })
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return
      pointer.x = (event.clientX / innerWidth) * 2 - 1
      pointer.y = (event.clientY / innerHeight) * 2 - 1
    },
    { signal },
  )

  function stop() {
    cancelAnimationFrame(request)
    observer.disconnect()
    events.abort()
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      stop()
      onLost()
    },
    { signal },
  )

  update()
  return () => {
    stop()
    gl.deleteProgram(program)
  }
}

export function GlassV() {
  const wrapper = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const showDrawing = () => {
      if (wrapper.current) wrapper.current.dataset.fallback = ''
    }
    const stop = startGlass(canvas.current!, showDrawing)
    if (!stop) showDrawing()
    return () => stop?.()
  }, [])

  return (
    <div ref={wrapper} className="glass" aria-hidden="true">
      <canvas ref={canvas} />
      <svg viewBox="-119 -114 238 228" fill="none">
        <defs>
          <linearGradient id="rim" x1="-100" y1="0" x2="100" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8fc4b0" stopOpacity="0" />
            <stop offset=".35" stopColor="#8fc4b0" />
            <stop offset=".52" stopColor="#f1f7f4" />
            <stop offset=".7" stopColor="#8a6068" />
            <stop offset="1" stopColor="#8a6068" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g transform="rotate(-11.5)" stroke="url(#rim)">
          <path d="M-120-92C-70-12-28 86 0 86S70-12 120-92" />
          <path d="M-82-92C-50-40-16 76 0 76S50-40 82-92" />
        </g>
      </svg>
    </div>
  )
}
