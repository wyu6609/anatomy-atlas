import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { loadBody, overviewPart, spread, v } from './geometry.js'
import { landmarks, shortName, phaseOrder } from './data.js'
import { partByKey } from './lessons.js'

const $ = (id) => document.getElementById(id)
const clamp = T.MathUtils.clamp,
  ease = (x) => x * x * (3 - 2 * x)
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const smallDevice = () => matchMedia('(pointer: coarse), (max-width: 960px)').matches
const clamp01 = (x) => clamp(x, 0, 1)
const accent = new T.Color()
const amber = new T.Color(0xff9b32)
const blue = new T.Color(0x00bba9)
function lighting(scene) {
  const day = new T.HemisphereLight(0xfffbf7, 0xc3ccd9, 1.18)
  const sun = new T.DirectionalLight(0xfff8f2, 2.3)
  const edge = new T.DirectionalLight(0xf2fbff, 2.05)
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
  preview = createPreview(renderer)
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
  // Keep the posterior rib cage continuous. The front window retracts when separated.
  const windowPlanes = {
    ribs_r: new T.Plane(v(-0.84, 0, -1).normalize(), 0),
    ribs_l: new T.Plane(v(0.84, 0, -1).normalize(), 0),
    chest_muscles_l: new T.Plane(v(1, 0, 0), 0),
    chest_muscles_r: new T.Plane(v(-1, 0, 0), 0),
    abdominal_muscles: new T.Plane(v(-1, 0, 0), 0),
    skull: slice,
  }
  const skinFirst = () =>
    state.sys === 'overview' && state.surface === 'skin' && !state.keys.length && !active
  const abdomenEdge = new T.Plane(v(1, 0, 0), 0)
  let firstBreath = 4.8
  let lastRestFrame = 0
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
    if (callbacks.contextLost) callbacks.contextLost(true)
    else callbacks.issue('Graphics paused. Waiting for your browser to reconnect.')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    if (callbacks.contextLost) callbacks.contextLost(false)
    else callbacks.issue('')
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
      if (overview && e.key === 'skin') visible = true
      const contextBone =
        state.sys === 'muscular' &&
        state.layers.size === 1 &&
        e.category === 'skeleton' &&
        !state.keys.length
      if (contextBone) visible = true
      const isTarget = state.keys.includes(e.key)
      const partner =
        (state.keys.includes('heart') && e.key === 'coronary_arteries') ||
        (state.keys.includes('coronary_arteries') && e.key === 'heart')
      if (isTarget || partner) visible = true
      if (state.isolate) visible = isTarget || partner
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
      e.onStage = visible
      e.mesh.visible = visible
      if (!visible) continue
      e.offset = overview && e.key === 'skin' ? v() : spread(e, state.sys)
      e.focus = isTarget
      const faded = state.keys.length && !isTarget && !partner
      e.glass = e.key === 'skin' && state.layers.size > 1 && !isTarget
      const muscleVeil =
        (state.sys === 'respiratory' && e.key.startsWith('intercostals') && !isTarget) ||
        (overview && ['diaphragm', 'sternum'].includes(e.key) && !isTarget)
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
      if (contextBone) m.opacity = 0.78
      if (overview && e.key === 'skin') m.opacity = 1
      m.transparent = m.opacity < 1
      m.depthWrite = !m.transparent
      m.side = m.transparent ? T.FrontSide : T.DoubleSide
      m.clippingPlanes = overview && windowPlanes[e.key] && !e.focus ? [windowPlanes[e.key]] : []
      m.clipIntersection = !!(overview && e.key === 'abdominal_muscles' && !e.focus)
      if (m.clipIntersection) m.clippingPlanes.push(abdomenEdge)
      m.color.copy(e.color)
      if (e.context || e.glass) m.color.set(0x5a919a)
      m.needsUpdate = true
      e.mesh.renderOrder = e.airways ? 1 : m.transparent ? 2 : 0
      if (overview && e.key === 'skin') e.mesh.renderOrder = 4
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
    let subset = selected.length ? selected : parts
    if (state.sys === 'reproductive' && state.layers.size === 1 && !selected.length) {
      subset = parts.filter((e) => !e.key.startsWith('breast_'))
      return zoomBox(subset, at, 1.68)
    }
    if (!subset.length) return { center: v(0, 0.86, 0), width: 1, height: 1.9 }
    const b = zoomBox(subset, at, selected.length ? 1.56 : 1.095)
    if (selected.length) {
      b.height = Math.max(b.height, state.isolate ? 0.1 : 0.41)
      b.width = Math.max(b.width, state.isolate ? 0.1 : 0.32)
      if (!state.isolate) b.height = Math.min(2, b.height)
    }
    if (active && !selected.length && state.sys === 'overview') {
      return { center: v(0, body.all.get('heart').center.y - 0.033, 0), width: 0.51, height: 0.57 }
    }
    if (active && !selected.length && state.sys === 'circulatory') {
      return { center: body.all.get('heart').center.clone(), width: 0.4, height: 0.47 }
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
    const compact = smallDevice()
    const budget = compact ? 1050000 : 2400000
    const ratioLimit = Math.min(devicePixelRatio, compact ? 1.5 : 2, Math.sqrt(budget / (w * h)))
    if (renderer.getPixelRatio() !== ratioLimit) renderer.setPixelRatio(ratioLimit)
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
    // Keep the previous body usable until the replacement has decoded successfully.
    const release = body && next !== body && smallDevice()
    for (const e of items) {
      scene.remove(e.mesh)
      if (release) {
        e.mesh.traverse((node) => {
          node.geometry?.dispose()
          node.material?.dispose()
        })
      }
    }
    if (release) {
      cache.delete(body.sex)
      renderer.renderLists.dispose()
    }
    body = next
    items = [...body.all.values()]
    for (const e of items) scene.add(e.mesh)
    current = body
    firstBreath = skinFirst() && !reduced() ? 0 : 4.8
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
  // Anchor callouts to real vertices, including each moving morph target.
  function anchorIndex(e) {
    const frac = {
      ribs_l: [0.89, 0.68, 0.72],
      lung_r: [0.64, 0.6, 0.78],
      lung_l: [0.56, 0.55, 0.81],
      diaphragm: [0.305, 0.96, 0.66],
      heart: [0.58, 0.46, 0.94],
      aorta: [0.5, 0.93, 0.6],
      vas_deferens_l: [0.91, 0.87, 0.65],
      epididymis_l: [0.55, 0.95, 0.7],
      fallopian_tubes: [0.22, 0.9, 0.64],
      vagina: [0.5, 0.36, 0.8],
      reproductive: [0.5, 0.28, 0.98],
      testis_r: [0.19, 0.39, 0.64],
      seminal_vesicle_r: [0.26, 0.76, 0.45],
      upper_arm_muscles_l: [0.53, 0.49, 0.83],
      forearm_muscles_l: [0.54, 0.38, 0.74],
      forearm_l: [0.5, 0.56, 0.68],
    }
    if (!frac[e.key]) return null
    const target = v(...frac[e.key])
      .multiply(e.size)
      .add(e.box.min)
    const attr = e.mesh.geometry.attributes.position,
      p = v()
    let nearest = Infinity,
      index = 0
    for (let i = 0; i < attr.count; i++) {
      const dist = p.fromBufferAttribute(attr, i).distanceToSquared(target)
      if (dist < nearest) {
        nearest = dist
        index = i
      }
    }
    return index
  }
  let labelSkin = false,
    labelSpread = false
  function makeLabels() {
    labelSkin = skinFirst() && ratio < 0.18
    labelSpread = ratio > 0.18
    legend.replaceChildren()
    lines.replaceChildren()
    labels = []
    if (!state.labels || !body || state.isolate) return
    let defs = landmarks[state.sys]
    if (labelSkin)
      defs = [
        ['deltoid_r', 'Shoulder', -1],
        ['chest_muscles_l', 'Chest', 1],
        ['abdominal_muscles', 'Abdomen', -1],
        ['quadriceps_l', 'Thigh', 1],
        ['calf_r', 'Calf', -1],
      ]
    if (state.sys === 'integumentary') defs = [['skin', 'Skin', -1]]
    if (state.sys === 'overview' && !labelSkin && !active)
      defs = [
        ['lung_r', 'Lung', -1],
        ['heart', 'Heart', 1],
        ['liver', 'Liver', -1],
        ['small_intestine', 'Small intestine', 1],
        ['quadriceps_l', 'Quadriceps', 1],
        ['calf_r', 'Calf muscles', -1],
      ]
    if (state.sys === 'overview' && ratio > 0.18) defs = landmarks.overview
    if (active && state.sys === 'overview')
      defs = [
        ['lung_r', 'Right lung', -1],
        ['heart', 'Heart', 1],
        ['ribs_l', 'Ribs', 1],
        ['diaphragm', 'Diaphragm', -1],
      ]
    if (active && state.sys === 'circulatory')
      defs = [
        ['heart', 'Heart', 1],
        ['aorta', 'Aorta', -1],
        ['vena_cava_superior', 'Vena cava', -1],
      ]
    if (state.keys.length) defs = state.keys.map((k) => [k, body.all.get(k)?.label])
    if (active && !state.keys.length && ['muscular', 'skeletal'].includes(state.sys))
      defs =
        state.sys === 'muscular'
          ? ['upper_arm_muscles_l', 'forearm_muscles_l']
          : ['humerus_l', 'forearm_l']
    for (const [i, def] of defs.entries()) {
      const [key, title, side] = Array.isArray(def) ? def : [def]
      const e = body.all.get(key)
      if (!e?.onStage || e.context) continue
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
      labels.push({ e, anchor: anchorIndex(e), side: side || (i % 2 ? 1 : -1), button, path, dot })
    }
  }
  function drawLabels() {
    const gap = w < 520 ? 29 : 35
    const topTools = matchMedia('(max-width: 600px) and (min-height: 556px)').matches
    const visible = []
    for (const l of labels) {
      const pos =
        l.anchor === null ? pivot(l.e) : l.e.mesh.getVertexPosition(l.anchor, v()).add(l.e.mesh.position)
      if (l.e.key === 'skin') pos.set(-0.14, body.tall * 0.77, 0.016)
      pos.project(cam)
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
        if (
          topTools &&
          !labelSkin &&
          state.sys === 'overview' &&
          !state.keys.length &&
          l.e.key === 'calf_r'
        ) {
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
    const surface = skinFirst()
    if (labelSkin !== (surface && ratio < 0.18) || labelSpread !== ratio > 0.18) makeLabels()
    const elbow = !state.keys.length && ['skeletal', 'muscular'].includes(sys)
    angle = body.flex(t, active && elbow ? 1 : 0)
    const cardiac = state.keys.length
      ? state.keys.some((k) => ['heart', 'coronary_arteries', 'aorta'].includes(k))
      : ['circulatory', 'overview'].includes(sys)
    const breathing = state.keys.length
      ? state.keys.some((k) => /^lung_|^ribs_|^diaphragm|^bronchi|^sternum/.test(k))
      : ['respiratory', 'overview'].includes(sys)
    body.cardiac(t, active && cardiac)
    const resting = surface && ratio === 0 && firstBreath < 4.8
    const breath = body.breathe(
      resting ? firstBreath : t,
      resting || (active && (breathing || sys === 'integumentary')),
    )
    body.flow(t, active && sys === 'circulatory' && !state.keys.length)
    const beat = (t * 1.2) % 1
    const currentStep = story.length ? story[Math.floor(t / 1.65) % story.length] : null
    const highlighted = (k) => currentStep && (k === currentStep || k.startsWith(currentStep + '_'))
    for (const e of items) {
      if (!e.onStage) continue
      const { mesh: m, key: k } = e
      if (sys === 'overview') {
        if (k === 'skin' && !e.focus) {
          m.visible = surface && ratio < 0.29
          const fading = ratio > 0
          if (m.material.transparent !== fading) {
            m.material.transparent = fading
            m.material.depthWrite = !fading
            m.material.side = fading ? T.FrontSide : T.DoubleSide
            m.material.needsUpdate = true
          }
          m.material.opacity = 1 - ease(clamp01(ratio / 0.29))
        } else {
          m.visible = (!surface || ratio > 0) && !(k === 'facial_muscles' && !e.focus && ratio < 0.38)
        }
      }
      if (!m.visible) continue
      m.position.copy(e.offset).multiplyScalar(e.context ? 0 : ratio)
      m.scale.setScalar(1)
      if (e.context) {
        m.material.opacity = active && elbow ? 0 : 0.085 * (1 - ratio)
        continue
      }
      if (k === 'skull') slice.constant = body.tall - 0.082 + m.position.y + ratio * 0.094
      if (sys === 'overview' && !e.focus) {
        if (k.startsWith('ribs_')) windowPlanes[k].constant = -0.015 + ratio * 0.3
        if (k.startsWith('chest_muscles_') || k === 'abdominal_muscles') {
          const edge = active && k !== 'abdominal_muscles' ? 0.116 : 0.08
          windowPlanes[k].constant = -edge + ratio * 0.3 - windowPlanes[k].normal.dot(m.position)
          if (k === 'abdominal_muscles') abdomenEdge.constant = -edge + ratio * 0.3 - m.position.x
        }
        if (!state.keys.length && (k === 'sternum' || k === 'diaphragm'))
          m.material.opacity = (k === 'diaphragm' ? 0.44 : 0.125) * (1 - ratio) + ratio
      }
      if (sys === 'respiratory' && k.startsWith('intercostals') && !state.keys.length)
        m.material.opacity = 0.085 + 0.915 * ratio
      m.material.emissive.setHex(0x000000)
      if (active && highlighted(k)) {
        m.material.emissive
          .copy(amber)
          .multiplyScalar(0.24 + 0.35 * Math.sin((Math.PI * (t % 1.65)) / 1.65))
      }
      if (hover === k) m.material.emissive.add(accent.copy(blue).multiplyScalar(0.34))
      if (e.focus) m.material.emissive.add(accent.copy(e.color).multiplyScalar(0.1))
    }
    if (active) {
      let msg = elbow
        ? 'Elbow flexion · ' + Math.round(angle) + '°'
        : cardiac && !breathing
          ? beat < 0.35
            ? 'Contraction'
            : 'Filling'
          : sys === 'integumentary'
            ? 'Surface rotation'
            : breath.phase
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
    if (playing) elapsed += dt * state.speed
    if (!anim && (spin || (playing && state.sys === 'integumentary'))) turn(0.32 * dt)
    if (firstBreath < 4.8 && skinFirst() && ratio === 0) {
      firstBreath = Math.min(4.8, firstBreath + dt)
      if (now - lastRestFrame > 34 || firstBreath === 4.8) {
        lastRestFrame = now
        dirty = true
      }
    } else firstBreath = 4.8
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
      parts
        .filter((e) => e.mesh.visible && !e.glass && (e.mesh.material.opacity > 0.135 || e.focus))
        .map((e) => e.mesh),
      false,
    )
    const pick = hits.find(
      (x) => !x.object.material.clippingPlanes?.some((plane) => plane.distanceToPoint(x.point) < 0),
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
        if (
          !state.keys.length &&
          ['muscular', 'skeletal', 'overview', 'circulatory'].includes(state.sys)
        )
          pose(0, true, 850)
      }
      wake()
    },
    stop() {
      active = false
      playing = false
      elapsed = 0
      phase = ''
      if (body) {
        body.flex(0, 0)
        body.cardiac(0, false)
        body.breathe(0, false)
        body.flow(0, false)
      }
      wake()
    },
  }
}

// Use the same WebGL context and vertex buffers for the atlas and its icons.
// A second context can exhaust a phone's graphics memory during model switches.
let preview
const thumbs = new Map()
function createPreview(renderer) {
  const side = 160
  const target = new T.WebGLRenderTarget(side, side, { colorSpace: T.SRGBColorSpace })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const ctx = canvas.getContext('2d')
  const pixels = new Uint8Array(side * side * 4)
  const image = ctx?.createImageData(side, side)
  return (scene, camera) => {
    if (!ctx || renderer.getContext().isContextLost()) return ''
    const previous = renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.readRenderTargetPixels(target, 0, 0, side, side, pixels)
      // WebGL returns the bottom row first. ImageData starts at the top.
      const stride = side * 4
      for (let row = 0; row < side; ++row) {
        const source = (side - 1 - row) * stride
        image.data.set(pixels.subarray(source, source + stride), row * stride)
      }
      ctx.putImageData(image, 0, 0)
      return canvas.toDataURL('image/webp', 0.9)
    } finally {
      renderer.setRenderTarget(previous)
    }
  }
}
export function thumbnail(body, keys) {
  if (!preview || !body || !keys.length) return ''
  const id = body.sex + keys.join(':')
  if (thumbs.has(id)) return thumbs.get(id)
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
  try {
    const url = preview(sc, cam)
    if (url) thumbs.set(id, url)
    return url
  } catch {
    // Keep the atlas interactive even when the browser denies canvas readback.
    return ''
  } finally {
    sc.traverse((o) => o.material?.dispose())
  }
}
