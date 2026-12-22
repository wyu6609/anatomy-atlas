import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { loadBody, overviewPart, spread, v } from './geometry.js'
import { landmarks, shortName, phaseOrder } from './data.js'
import { partByKey } from './lessons.js'

const $ = (id) => document.getElementById(id)
const clamp = T.MathUtils.clamp,
  ease = (x) => x * x * (3 - 2 * x)
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp01 = (x) => clamp(x, 0, 1)
const accent = new T.Color()
const amber = new T.Color(0xff9b32)
const blue = new T.Color(0x00bba9)
function lighting(scene) {
  const day = new T.HemisphereLight(0xfffbf7, 0xc8d1df, 1.46)
  const sun = new T.DirectionalLight(0xfff6e9, 2.12)
  const edge = new T.DirectionalLight(0xf2fbff, 1.7)
  sun.position.set(4, 6, 5)
  edge.position.set(-4, 2, -5)
  scene.add(day, sun, edge)
}
const pivot = (e) => e.box.getCenter(v()).multiply(e.mesh.scale).add(e.mesh.position)
const zoomBox = (selected, ratio, margin) => {
  const box = new T.Box3()
  for (const e of selected) box.union(e.box.clone().translate(e.offset.clone().multiplyScalar(ratio)))
  const size = box.getSize(v())
  return {
    center: box.getCenter(v()),
    width: Math.max(size.x, size.z) * margin,
    height: Math.max(0.05, size.y * margin),
  }
}
export function createViewer(state, callbacks) {
  const canvas = $('view'),
    stage = $('model')
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(0x000000, 0)
  renderer.localClippingEnabled = true
  const scene = new T.Scene()
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 25)
  cam.position.set(0, 0.86, 5)
  const controls = new OrbitControls(cam, canvas)
  controls.target.set(0, 0.86, 0)
  controls.minZoom = 0.16
  controls.maxZoom = 135
  controls.zoomSpeed = 1.08
  controls.zoomToCursor = true
  controls.rotateSpeed = 0.7
  controls.minPolarAngle = 0.055
  controls.maxPolarAngle = Math.PI - 0.055
  controls.update()
  lighting(scene)
  let items = [],
    parts = [],
    body = null,
    labels = [],
    w = 0,
    h = 0,
    ratio = 0,
    spin = false,
    playing = false,
    elapsed = 0,
    hover = '',
    active = false
  let dirty = true,
    loadId = 0,
    anim = null,
    phase = '',
    lastClock = 0,
    story = [],
    current = null,
    angle = 0
  const cache = new Map(),
    legend = $('labels'),
    lines = $('leaders')
  const ray = new T.Raycaster(),
    pointer = new T.Vector2()
  const slice = new T.Plane(new T.Vector3(0, -1, 0), 0)
  const wake = () => {
    dirty = true
  }
  const stopSpin = () => {
    spin = false
    callbacks.spin(false)
  }
  controls.addEventListener('change', wake)
  controls.addEventListener('start', () => {
    cancelFit()
    stopSpin()
    $('hover').hidden = true
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    callbacks.issue('Graphics paused. Waiting for your browser to reconnect.')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    callbacks.issue('')
    wake()
  })
  function cancelFit() {
    if (anim) anim.view = false
  }
  function visibleSet() {
    const overview = state.sys === 'overview'
    const hasSkin = state.layers.has('integumentary')
    parts = []
    for (const e of items) {
      let visible = overview ? overviewPart(e) : e.systems.some((s) => state.layers.has(s))
      const isTarget = state.keys.includes(e.key)
      if (isTarget) visible = true
      if (state.isolate) visible = isTarget
      e.context = false
      if (
        !state.isolate &&
        !overview &&
        !hasSkin &&
        !visible &&
        e.key === 'skin' &&
        !state.keys.length
      ) {
        visible = true
        e.context = true
      }
      const m = e.mesh.material
      e.mesh.visible = visible
      if (!visible) continue
      e.offset = spread(e, state.sys)
      e.focus = isTarget
      const faded = state.keys.length && !isTarget
      e.glass = e.key === 'skin' && state.layers.size > 1 && !isTarget
      const muscleVeil = state.sys === 'respiratory' && e.key.startsWith('intercostals') && !isTarget
      m.opacity = e.context
        ? 0.085
        : e.glass
          ? 0.16
          : faded
            ? 0.105
            : muscleVeil
              ? 0.085
              : e.airways
                ? 0.78
                : 1
      if (e.airways) {
        e.airways.visible = !faded
      }
      m.transparent = m.opacity < 1
      m.depthWrite = !m.transparent
      m.side = m.transparent ? T.FrontSide : T.DoubleSide
      m.clippingPlanes = overview && e.key === 'skull' && !e.focus ? [slice] : []
      m.color.copy(e.color)
      if (e.context || e.glass) m.color.set(0x5a919a)
      m.needsUpdate = true
      e.mesh.renderOrder = e.airways ? 1 : m.transparent ? 2 : 0
      if (!e.context) parts.push(e)
    }
    story = (phaseOrder[state.sys] || []).filter((k) =>
      parts.some((e) => e.key === k || e.key.startsWith(k + '_')),
    )
    phase = ''
    makeLabels()
    wake()
  }
  function bounds(at) {
    const selected = parts.filter((e) => e.focus)
    const subset = selected.length ? selected : parts
    if (!subset.length) return { center: v(0, 0.86, 0), width: 1, height: 1.9 }
    const b = zoomBox(subset, at, selected.length ? 1.56 : 1.095)
    if (selected.length) {
      b.height = Math.max(b.height, state.isolate ? 0.1 : 0.41)
      b.width = Math.max(b.width, state.isolate ? 0.1 : 0.32)
      if (!state.isolate) b.height = Math.min(2, b.height)
    }
    const elbow = active && ['skeletal', 'muscular'].includes(state.sys)
    if (elbow) return { center: v(0.12, body.tall * 0.664, 0.1), width: 0.9, height: 1.04 }
    if (!selected.length && b.height < 1.15) {
      b.height = Math.max(0.32, b.height * 1.19)
      b.width = Math.max(0.33, b.width * 1.2)
    }
    return b
  }
  function fitZoom(b) {
    return 2 / Math.max(b.height, (b.width * h) / w)
  }
  function pose(target, front, duration = 600) {
    if (!body) return
    const b = bounds(target)
    const toDirection = front ? v(0, 0, 1) : cam.position.clone().sub(controls.target).normalize()
    if (active && ['skeletal', 'muscular'].includes(state.sys))
      toDirection.set(0.89, 0.12, 0.53).normalize()
    anim = {
      start: performance.now(),
      duration: reduced() ? 0 : duration,
      from: ratio,
      to: target,
      view: true,
      fromCenter: controls.target.clone(),
      toCenter: b.center,
      fromZoom: cam.zoom,
      toZoom: fitZoom(b),
      fromRotation: cam.quaternion.clone(),
      toRotation: new T.Quaternion().setFromRotationMatrix(
        new T.Matrix4().lookAt(toDirection, v(0, 0, 0), v(0, 1, 0)),
      ),
    }
    wake()
  }
  function setSeparation(to, manual = false) {
    if (!body || !parts.length) return
    callbacks.separate(to, true)
    if (manual) {
      anim = null
      ratio = to
      const b = bounds(to)
      const delta = b.center.clone().sub(controls.target)
      cam.position.add(delta)
      controls.target.copy(b.center)
      cam.zoom = fitZoom(b)
      cam.updateProjectionMatrix()
      controls.update()
      wake()
    } else pose(to, false, 1050)
  }
  function resize() {
    w = stage.clientWidth
    h = stage.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2400000 / (w * h))))
    renderer.setSize(w, h, false)
    cam.left = -w / h
    cam.right = w / h
    cam.updateProjectionMatrix()
    if (anim) anim.toZoom = fitZoom(bounds(anim.to))
    else if (body) pose(ratio, false, 0)
    wake()
  }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(stage)
  resize()
  async function load(sex) {
    let token = ++loadId
    const first = !body
    if (!cache.has(sex)) {
      cache.set(
        sex,
        loadBody(sex, (t) => {
          if (token === loadId) callbacks.progress(t)
        }),
      )
    }
    let next
    try {
      next = await cache.get(sex)
    } catch (e) {
      cache.delete(sex)
      throw e
    }
    if (token !== loadId) return false
    for (const e of items) scene.remove(e.mesh)
    body = next
    items = [...body.all.values()]
    for (const e of items) scene.add(e.mesh)
    current = body
    refresh(true, first)
    return true
  }
  function refresh(front = true, instant = false) {
    if (!body) return
    hover = ''
    $('hover').hidden = true
    visibleSet()
    const next = state.isolate ? 0 : state.amount
    pose(next, front, instant ? 0 : 520)
    if (instant) tickPose(performance.now() + 10)
  }
  function tickPose(now) {
    if (!anim) return
    const t = anim.duration ? ease(clamp01((now - anim.start) / anim.duration)) : 1
    ratio = T.MathUtils.lerp(anim.from, anim.to, t)
    callbacks.separate(ratio, false)
    if (anim.view) {
      controls.target.lerpVectors(anim.fromCenter, anim.toCenter, t)
      const q = new T.Quaternion().slerpQuaternions(anim.fromRotation, anim.toRotation, t)
      cam.position.set(0, 0, 5).applyQuaternion(q).add(controls.target)
      cam.zoom = T.MathUtils.lerp(anim.fromZoom, anim.toZoom, t)
      cam.updateProjectionMatrix()
      controls.update()
    }
    if (t >= 1) anim = null
    dirty = true
  }
  function makeLabels() {
    legend.replaceChildren()
    lines.replaceChildren()
    labels = []
    if (!state.labels || !body || state.isolate) return
    let defs = landmarks[state.sys]
    if (state.keys.length) defs = state.keys.map((k) => [k, body.all.get(k)?.label])
    if (active && ['muscular', 'skeletal'].includes(state.sys))
      defs =
        state.sys === 'muscular'
          ? ['upper_arm_muscles_l', 'forearm_muscles_l']
          : ['humerus_l', 'forearm_l']
    for (const [i, def] of defs.entries()) {
      const [key, title, side] = Array.isArray(def) ? def : [def]
      const e = body.all.get(key)
      if (!e?.mesh.visible || e.context) continue
      const button = document.createElement('button')
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      button.textContent = title || partByKey[key]?.name || shortName(e.label)
      button.dataset.key = key
      button.title = e.label
      button.addEventListener('click', () => callbacks.pick([key]))
      dot.setAttribute('r', '3.8')
      legend.append(button)
      lines.append(path, dot)
      labels.push({ e, side: side || (i % 2 ? 1 : -1), button, path, dot })
    }
  }
  function drawLabels() {
    const gap = w < 520 ? 29 : 35
    const topTools = matchMedia('(max-width: 600px) and (min-height: 556px)').matches
    const visible = []
    for (const l of labels) {
      const pos = pivot(l.e).project(cam)
      l.x = ((pos.x + 1) * w) / 2
      l.y = ((1 - pos.y) * h) / 2
      let hide =
        l.y < 2 ||
        l.y > h - 2 ||
        l.x < 0 ||
        l.x > w ||
        (!l.e.focus && w < 445 && l.e.key === 'small_intestine' && state.sys === 'overview')
      l.button.hidden = hide
      l.dot.style.display = l.path.style.display = hide ? 'none' : ''
      if (!hide) visible.push(l)
    }
    for (const side of [-1, 1]) {
      const same = visible.filter((l) => l.side === side).sort((a, b) => a.y - b.y)
      let last = gap / 2 - 1 - gap
      for (const [i, l] of same.entries()) {
        let y = clamp(l.y - 8, last + gap, h - gap / 2 - (same.length - 1 - i) * gap)
        if (topTools && state.sys === 'overview' && !state.keys.length && l.e.key === 'calf_r') {
          l.button.textContent = ratio > 0.25 ? 'Calf' : 'Calf muscles'
        }
        if (topTools && active && side === -1) y = Math.max(y, 39)
        if (!topTools && side === 1 && y > h * 0.5 - 92 && y < h * 0.5 + 92 && w < 640)
          y = Math.max(y, h * 0.5 + 94)
        if (y > h - 8) {
          l.button.hidden = true
          l.dot.style.display = l.path.style.display = 'none'
          continue
        }
        last = y
        const bw = l.button.offsetWidth
        const edge = !topTools && side === 1 && y > h * 0.5 - 94 && y < h * 0.5 + 94 ? 62 : 6
        const reach = Math.min(w * (0.27 + ratio * 0.1), h * (0.37 + ratio * 0.13), 224 + ratio * 64)
        let end =
          side === 1
            ? Math.min(w - bw - edge, Math.max(l.x + 26, w * 0.5 + reach))
            : Math.max(bw + 6, Math.min(l.x - 26, w * 0.5 - reach))
        if (topTools && state.sys === 'overview' && ratio > 0.55 && side < 0) end = bw + 6
        l.button.style.transform =
          'translate(' +
          Math.round(side === 1 ? end : end - bw) +
          'px,' +
          Math.round(y - l.button.offsetHeight / 2) +
          'px)'
        l.path.setAttribute(
          'd',
          'M' +
            l.x.toFixed(1) +
            ' ' +
            l.y.toFixed(1) +
            ' L' +
            (l.x * 0.64 + end * 0.36).toFixed(1) +
            ' ' +
            y.toFixed(1) +
            ' H' +
            end.toFixed(1),
        )
        l.dot.setAttribute('cx', l.x)
        l.dot.setAttribute('cy', l.y)
      }
    }
    const scale = $('scale')
    const units =
      [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1].find((i) => (i * cam.zoom * h) / 2 > 36) ?? 1
    scale.style.width = Math.round((units * cam.zoom * h) / 2) + 'px'
    scale.textContent = units * 100 + ' cm'
  }
  function physiology(t) {
    const sys = state.sys
    const elbow = ['skeletal', 'muscular'].includes(sys)
    angle = body.flex(t, active && elbow ? 1 : 0)
    const resp = (1 - Math.cos((t * 2 * Math.PI) / 4.8)) / 2
    const beat = (t * 1.2) % 1
    const pump = Math.sin(Math.PI * clamp01(beat / 0.41)) ** 1.5
    const currentStep = story.length ? story[Math.floor(t / 1.65) % story.length] : null
    const highlighted = (k) => currentStep && (k === currentStep || k.startsWith(currentStep + '_'))
    for (const e of items) {
      if (!e.mesh.visible) continue
      const { mesh: m, key: k, center: c } = e
      m.position.copy(e.offset).multiplyScalar(e.context ? 0 : ratio)
      m.scale.setScalar(1)
      if (e.context) {
        m.material.opacity = active && elbow ? 0 : 0.085 * (1 - ratio)
        continue
      }
      if (k === 'skull') slice.constant = body.tall - 0.082 + m.position.y
      if (sys === 'respiratory' && k.startsWith('intercostals') && !state.keys.length)
        m.material.opacity = 0.085 + 0.915 * ratio
      m.material.emissive.setHex(0x000000)
      if (active) {
        if (k === 'heart' || k === 'coronary_arteries') {
          m.scale.set(1 - 0.084 * pump, 1 - 0.095 * pump, 1 - 0.072 * pump)
          m.material.emissive.setRGB(0.17 * pump, 0, 0)
        } else if (k.startsWith('lung_')) {
          m.scale.set(1 + 0.038 * resp, 1 + 0.068 * resp, 1 + 0.043 * resp)
          m.position.y -= 0.007 * resp
        } else if (k === 'diaphragm') {
          m.scale.y = 1 - 0.15 * resp
          m.position.y -= 0.016 * resp
        } else if (sys === 'circulatory' && e.category === 'vessels') {
          const p = (beat - Math.abs(c.y - body.tall * 0.76) * 0.55 + 1) % 1
          m.material.emissive.copy(e.color).multiplyScalar(0.8 * Math.sin(Math.PI * clamp01(p / 0.46)))
        } else if (highlighted(k)) {
          m.material.emissive
            .copy(amber)
            .multiplyScalar(0.35 + 0.35 * Math.sin((Math.PI * (t % 1.65)) / 1.65))
        }
        m.position.x += c.x * (1 - m.scale.x)
        m.position.y += c.y * (1 - m.scale.y)
        m.position.z += c.z * (1 - m.scale.z)
      }
      if (hover === k) m.material.emissive.add(accent.copy(blue).multiplyScalar(0.34))
      if (e.focus) m.material.emissive.add(accent.copy(e.color).multiplyScalar(0.1))
    }
    if (active) {
      let msg = elbow
        ? 'Elbow flexion · ' + Math.round(angle) + '°'
        : sys === 'circulatory'
          ? (beat < 0.41 ? 'Contraction' : 'Relaxation') + ' · 72 bpm'
          : sys === 'integumentary'
            ? 'Surface rotation'
            : resp >= 0 && t % 4.8 < 2.4
              ? 'Inhale'
              : 'Exhale'
      if (currentStep) {
        const part = parts.find((e) => highlighted(e.key))
        msg = partByKey[part.key]?.name || part.label
      }
      if (msg !== phase) {
        phase = msg
        callbacks.phase(msg)
      }
    }
  }
  function turn(x, y = 0) {
    const s = new T.Spherical().setFromVector3(cam.position.clone().sub(controls.target))
    s.theta += x
    s.phi = clamp(s.phi + y, 0.06, Math.PI - 0.06)
    cam.position.setFromSpherical(s).add(controls.target)
    controls.update()
    wake()
  }
  function animate(now) {
    const dt = Math.min(0.6, (now - lastClock) / 1000)
    lastClock = now
    if (!current || document.hidden) return
    tickPose(now)
    if (playing) elapsed += dt
    if (!anim && (spin || (playing && state.sys === 'integumentary'))) turn(0.32 * dt)
    if (!dirty && !playing) return
    physiology(elapsed)
    cam.updateMatrixWorld()
    renderer.render(scene, cam)
    drawLabels()
    dirty = false
  }
  renderer.setAnimationLoop(animate)
  function hit(ev) {
    if (!body) return null
    const b = canvas.getBoundingClientRect()
    pointer.set((2 * (ev.clientX - b.left)) / w - 1, 1 - (2 * (ev.clientY - b.top)) / h)
    ray.setFromCamera(pointer, cam)
    const hits = ray.intersectObjects(
      parts.filter((e) => !e.glass && (e.mesh.material.opacity > 0.12 || e.focus)).map((e) => e.mesh),
      false,
    )
    const pick = hits.find(
      (x) => !(x.object.material.clippingPlanes?.length && x.point.y > slice.constant),
    )
    return pick ? body.all.get(pick.object.name) : null
  }
  let click = null,
    hoverTimer = null
  function clearHover() {
    clearTimeout(hoverTimer)
    hover = ''
    $('hover').hidden = true
    canvas.style.cursor = ''
    wake()
  }
  canvas.addEventListener('pointerdown', (ev) => {
    clearHover()
    click = click ? null : [ev.clientX, ev.clientY]
  })
  canvas.addEventListener('pointermove', (ev) => {
    if (click || ev.pointerType === 'touch' || ev.buttons) return
    clearTimeout(hoverTimer)
    hoverTimer = setTimeout(() => {
      const e = hit(ev),
        tip = $('hover')
      hover = e?.key || ''
      tip.hidden = !e
      canvas.style.cursor = e ? 'pointer' : ''
      if (e) {
        tip.textContent = e.label
        const r = $('stage').getBoundingClientRect()
        tip.style.left = clamp(ev.clientX - r.left + 12, 0, r.width - tip.offsetWidth - 3) + 'px'
        tip.style.top = ev.clientY - r.top - 36 + 'px'
      }
      wake()
    }, 60)
  })
  canvas.addEventListener('pointerleave', clearHover)
  canvas.addEventListener('pointercancel', () => (click = null))
  canvas.addEventListener('pointerup', (e) => {
    if (click && Math.hypot(click[0] - e.clientX, click[1] - e.clientY) < 5 && e.button === 0) {
      const pick = hit(e)
      if (pick) callbacks.pick([pick.key])
      else if (state.keys.length) callbacks.pick([])
    }
    click = null
    clearHover()
  })
  function zoom(f) {
    cancelFit()
    cam.zoom = clamp(cam.zoom * f, controls.minZoom, controls.maxZoom)
    cam.updateProjectionMatrix()
    controls.update()
    wake()
  }
  canvas.addEventListener('keydown', (ev) => {
    const fn = {
      ArrowLeft: () => turn(-0.17),
      ArrowRight: () => turn(0.17),
      ArrowUp: () => turn(0, -0.14),
      ArrowDown: () => turn(0, 0.14),
      '+': () => zoom(1.2),
      '=': () => zoom(1.2),
      '-': () => zoom(0.8),
      Home: () => pose(state.amount, true),
    }[ev.key]
    if (fn) {
      ev.preventDefault()
      cancelFit()
      stopSpin()
      fn()
    }
  })
  return {
    load,
    refresh,
    setSeparation,
    zoom,
    pose,
    turn,
    labels() {
      makeLabels()
      wake()
    },
    spin(on) {
      spin = on
      callbacks.spin(on)
    },
    get body() {
      return body
    },
    get parts() {
      return parts
    },
    play(on) {
      playing = on
      if (on && !active) {
        active = true
        makeLabels()
        if (['muscular', 'skeletal'].includes(state.sys)) pose(0, true)
      }
      wake()
    },
    stop() {
      active = false
      playing = false
      elapsed = 0
      phase = ''
      if (body) body.flex(0, 0)
      wake()
    },
  }
}

let mini
const thumbs = new Map()
export function thumbnail(body, keys) {
  if (!body || !keys.length) return ''
  const id = body.sex + keys.join(':')
  if (thumbs.has(id)) return thumbs.get(id)
  if (!mini) {
    mini = new T.WebGLRenderer({ antialias: true, alpha: true })
    mini.setSize(160, 160)
  }
  const sc = new T.Scene()
  lighting(sc)
  const box = new T.Box3()
  for (const k of keys) {
    const e = body.all.get(k)
    if (!e) continue
    const m = new T.Mesh(
      e.mesh.geometry,
      new T.MeshStandardMaterial({ color: e.color, roughness: 0.65, side: T.DoubleSide }),
    )
    sc.add(m)
    box.union(e.box)
  }
  if (box.isEmpty()) return ''
  const c = box.getCenter(v()),
    s = box.getSize(v())
  const r = Math.max(s.x, s.y, s.z) * 0.58
  const cam = new T.OrthographicCamera(-r, r, r, -r, 0.01, 12)
  cam.position.copy(c).add(v(-1, 0.7, 3))
  cam.lookAt(c)
  mini.render(sc, cam)
  const url = mini.domElement.toDataURL('image/webp', 0.9)
  sc.traverse((o) => o.material?.dispose())
  thumbs.set(id, url)
  return url
}
