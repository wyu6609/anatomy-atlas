import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Mesh, SphereGeometry, Vector3 } from 'three'
import { createCardiac } from '../src/cardiac.js'

// Probe a few landmarks without a GL context. Duplicate the probe geometry
// to check that a branch at the same position moves with the heart surface.
for (const [sex, a, b] of [
  ['male', [0.069, 1.264, 0.058], [0.016, 1.313, 0.01]],
  ['female', [0.074, 1.168, 0.03], [0.013, 1.213, 0.003]],
]) {
  test(sex + ' heart twists, shortens toward the apex, refills and resets', () => {
    const apex = new Vector3(...a),
      base = new Vector3(...b)
    const axis = apex.clone().sub(base).normalize()
    const side = axis
      .clone()
      .cross(new Vector3(0, 1, 0))
      .normalize()
    const center = apex.clone().lerp(base, 0.6)
    const probes = [
      apex,
      base,
      apex.clone().lerp(base, 0.25).addScaledVector(side, 0.018),
      base.clone().addScaledVector(side, 0.018),
    ]
    const all = new Map()
    for (const key of ['heart', 'coronary_arteries']) {
      const geo = new SphereGeometry(0.035, 8, 6).translate(...center.toArray())
      probes.forEach((v, i) => geo.attributes.position.setXYZ(i, ...v.toArray()))
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
      all.set(key, { mesh: new Mesh(geo), center })
    }
    const heart = all.get('heart').mesh
    const pulse = createCardiac(sex, all)
    const displacement = (i, mesh = heart) => mesh.getVertexPosition(i, new Vector3()).sub(probes[i])
    assert.equal(pulse(0.3), 1)
    assert.ok(displacement(0).length() < 0.001)
    const motion = displacement(1).dot(axis)
    assert.ok(motion > 0.008 && motion < 0.016)
    const positiveTwist = axis.clone().cross(side)
    assert.ok(displacement(2).dot(positiveTwist) > 0)
    assert.ok(displacement(3).dot(positiveTwist) < 0)
    assert.deepEqual(displacement(2), displacement(2, all.get('coronary_arteries').mesh))
    pulse(0.5)
    assert.equal(heart.morphTargetInfluences[1], 0)
    assert.ok(heart.morphTargetInfluences[0] > 0)
    assert.ok(displacement(1).length() < motion / 2)
    pulse(0, false)
    assert.deepEqual(heart.morphTargetInfluences, [0, 0, 0])
  })
}
