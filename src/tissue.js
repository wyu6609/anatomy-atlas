// Illustration materials use the resting mesh for crease shading and fiber
// direction. Vertex colors follow the same vertices during deformation.
import { BufferAttribute, MathUtils } from 'three'

const { smoothstep, clamp } = MathUtils
const isVein = (k) => k.startsWith('veins_') || k.startsWith('vena_cava')
const isVessel = (k) => isVein(k) || /^(arteries_|aorta|carotid_|coronary_arteries)/.test(k)

// Estimate close surface occlusion at two distances within each structure.
// A separate grid per object keeps its shading intact in an exploded view.
function proximity(geometry, box) {
  const cell = 0.004
  const a = box.min,
    b = box.max
  const sx = Math.ceil((b.x - a.x) / cell) + 11,
    sy = Math.ceil((b.y - a.y) / cell) + 11
  const sz = Math.ceil((b.z - a.z) / cell) + 11
  const stride = sx * sy
  const grid = new Uint8Array(stride * sz)
  const address = (x, y, z) =>
    Math.floor((x - a.x) / cell + 5) +
    sx * Math.floor((y - a.y) / cell + 5) +
    stride * Math.floor((z - a.z) / cell + 5)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) grid[address(p.getX(i), p.getY(i), p.getZ(i))] = 1
  const fill = (index) =>
    0.34 * grid[index] +
    0.11 *
      (grid[index - 1] +
        grid[index + 1] +
        grid[index - sx] +
        grid[index + sx] +
        grid[index - stride] +
        grid[index + stride])
  return (x, y, z, nx, ny, nz) => {
    const near = fill(address(x + 0.007 * nx, y + 0.007 * ny, z + 0.007 * nz))
    const far = fill(address(x + 0.014 * nx, y + 0.014 * ny, z + 0.014 * nz))
    return 1 - 0.53 * near - 0.31 * far
  }
}

function tint(entry) {
  const { mesh, key, category, box, size, center } = entry
  const { position, normal } = mesh.geometry.attributes
  const colors = new Uint8Array(position.count * 3)
  const ao = proximity(mesh.geometry, box)
  const bone = category === 'skeleton',
    muscle = category === 'muscles' && key !== 'diaphragm'
  const tendon = muscle && /^(upper_arm|forearm|quadriceps|shin|hamstrings|calf|adductors)/.test(key)
  const isLung = key.startsWith('lung_')
  const fiber = muscle ? new Float32Array(position.count * 2) : null
  const horizontal = /^(chest|rotator_cuff|intercostals|back_muscles|trapezius|gluteal)/.test(key)
  const side = key.endsWith('_l') ? 1 : -1
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const u = (x - center.x) / size.x,
      v = (y - center.y) / size.y
    let light = ao(x, y, z, normal.getX(i), normal.getY(i), normal.getZ(i))
    const grain = Math.sin(176 * x + 228 * y + 237 * z) * Math.sin(101 * y - 141 * x + 80 * z)
    light *= 0.954 + 0.044 * grain
    if (isLung) {
      const line = entry.female ? 1.224 : 1.295
      const oblique = Math.abs(y - line + 0.89 * z)
      const horizontal =
        key === 'lung_r' && z > -0.01 ? Math.abs(y - (entry.female ? 1.225 : 1.322)) : 0.08
      light *= 0.69 + 0.31 * smoothstep(Math.min(oblique, horizontal), 0, 0.004)
    }
    let warmth = bone ? 0.085 : 0.145
    if (muscle) {
      const tilt = /arm|deltoid/.test(key) ? 0.18 : 0.045
      const across = horizontal
        ? y - center.y - (0.08 + v * 0.5) * side * (x - center.x)
        : x - center.x + side * tilt * (y - center.y)
      fiber[2 * i] = across + 0.36 * z + 0.004 * Math.sin(6 * (horizontal ? u : v) + 8 * z)
      fiber[2 * i + 1] = horizontal ? x : y
      if (tendon) {
        const cap = smoothstep(Math.abs(v), 0.29, 0.505)
        const amount = cap * (0.85 + 0.14 * grain)
        light = light * (1 - 0.38 * amount)
        warmth -= 0.42 * amount
      }
    }
    const val = clamp(light, 0, 1)
    colors[3 * i] = 255 * val
    colors[3 * i + 1] = 255 * clamp(val - warmth * (1 - val) * 1.6, 0, 1)
    colors[3 * i + 2] = 255 * clamp(val - warmth * (1 - val) * 1.9, 0, 1)
  }
  mesh.geometry.setAttribute('color', new BufferAttribute(colors, 3, true))
  mesh.material.vertexColors = true
  if (fiber) mesh.geometry.setAttribute('fiber', new BufferAttribute(fiber, 2))
  return !!fiber
}

function applyFibers(shader) {
  shader.vertexShader =
    'attribute vec2 fiber; varying vec2 vFiber;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFiber=fiber;')
  shader.fragmentShader =
    'varying vec2 vFiber;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    float bundle=vFiber.x*1290.+.65*sin(vFiber.y*68.+vFiber.x*120.);
    float strand=bundle*3.4+.7*sin(bundle*.48);
    float fascia=pow(.5+.5*cos(bundle),7.)*(1.-smoothstep(1.4,4.,fwidth(bundle)));
    float line=sin(strand)*(1.-smoothstep(1.4,4.,fwidth(strand)));
    diffuseColor.rgb *= .95+.10*line;
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.98,.62,.49),.16*fascia);
  `,
    )
}

// Movement is drawn directly on the vessel geometry. Outbound and return
// paths use opposite signs. This represents direction, not measured velocity.
function applyPulse(shader, time, height, inward) {
  shader.uniforms.flowTime = time
  shader.uniforms.heartY = { value: height }
  shader.uniforms.flowSign = { value: inward ? -1 : 1 }
  shader.vertexShader =
    'varying float vTravel; uniform float heartY; uniform float flowSign;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vTravel=flowSign*length(vec3(position.x,position.y-heartY,position.z));`,
    )
  shader.fragmentShader =
    'varying float vTravel; uniform float flowTime;\n' +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
    #include <emissivemap_fragment>
    if (flowTime>=0.) {
      float wave=fract(flowTime*1.2-vTravel*2.9);
      float peak=smoothstep(.01,.12,wave)*(1.-smoothstep(.12,.38,wave));
      totalEmissiveRadiance+=peak*(diffuseColor.rgb*.80+vec3(.14,.09,.075));
    }`,
    )
}

export function finishSurfaces(sex, all) {
  const flowTime = { value: -1 }
  const heartY = all.get('heart').center.y
  for (const e of all.values()) {
    if (e.key === 'facial_muscles') continue
    const m = e.mesh.material
    const organ = e.category === 'organs',
      muscle = e.category === 'muscles'
    if (organ || muscle || e.category === 'skeleton') {
      const fiber = tint({ ...e, female: sex === 'female' })
      m.roughness = organ ? 0.485 : muscle ? 0.59 : 0.68
      if (fiber) {
        m.onBeforeCompile = applyFibers
        m.customProgramCacheKey = () => 'skeletal-fibers'
      }
    } else if (isVessel(e.key)) {
      m.roughness = 0.51
      m.onBeforeCompile = (shader) => applyPulse(shader, flowTime, heartY, isVein(e.key))
      m.customProgramCacheKey = () => 'vessel-flow'
    }
  }
  return (seconds, enabled) => {
    flowTime.value = enabled ? seconds : -1
  }
}
