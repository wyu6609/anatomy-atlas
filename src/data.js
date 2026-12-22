import catalog from 'open-anatomy-3d/catalog.json'

export const index = Object.fromEntries(catalog.map((d) => [d.key, d]))
export const systems = {
  overview: ['Whole body', '#118277', 'person'],
  skeletal: ['Skeletal', '#b68f58', 'skull'],
  muscular: ['Muscular', '#c55647', 'upper_arm_muscles_l'],
  nervous: ['Nervous', '#b88012', 'brain'],
  circulatory: ['Circulatory', '#c63842', 'heart'],
  respiratory: ['Respiratory', '#ce7682', 'lung_l lung_r bronchi trachea'],
  digestive: ['Digestive', '#b96835', 'stomach'],
  urinary: ['Urinary', '#93494e', 'kidney_l kidney_r'],
  endocrine: ['Endocrine', '#9b70be', 'thyroid'],
  lymphatic: ['Lymphatic', '#208b77', 'spleen'],
  reproductive: ['Reproductive', '#c06584', 'uterus fallopian_tubes ovary_l ovary_r'],
  integumentary: ['Integumentary', '#598599', 'skin'],
}
const additional = {
  nervous: 'brain brainstem cerebellum spinal_cord eye_l eye_r cranial_nerves',
  circulatory: 'heart',
  respiratory: 'lung_l lung_r bronchi diaphragm larynx pharynx trachea intercostals_r intercostals_l',
  digestive:
    'tongue salivary_glands esophagus stomach liver pancreas gallbladder small_intestine colon appendix pharynx teeth',
  endocrine: 'pituitary adrenal_l adrenal_r pancreas thyroid ovary_l ovary_r thymus',
  urinary: 'kidney_l kidney_r ureter_l ureter_r bladder urethra',
  lymphatic: 'spleen thymus',
  reproductive: 'uterus ovary_l ovary_r breast_l breast_r vagina fallopian_tubes reproductive prostate',
  integumentary: 'skin',
  muscular: 'diaphragm',
  skeletal: 'teeth',
}
export function memberships(key, original) {
  const primary = {
    muscles: 'muscular',
    nerves: 'nervous',
    vessels: 'circulatory',
    skeleton: 'skeletal',
    skin: 'integumentary',
  }[original]
  const list = Object.keys(additional).filter((id) => additional[id].split(' ').includes(key))
  if (primary) list.unshift(primary)
  if (original in systems) list.unshift(original)
  if (key.startsWith('ovary')) list.unshift('reproductive')
  if (key === 'thymus') list.unshift('lymphatic')
  if (key === 'pharynx') list.unshift('respiratory')
  return [...new Set(list)]
}
export function shortName(str) {
  return str
    .replace(/ \([LR]\)$/, '')
    .replace(/ \(.+?\)/g, '')
    .replace(/ — /g, ' · ')
}
export function sidedName(str) {
  return str.replace(/ — /g, ' · ').replace(' (L)', ' (left)').replace(' (R)', ' (right)')
}
export const landmarks = {
  overview: [
    ['brain', 'Brain', -1],
    ['lung_r', 'Lung', -1],
    ['heart', 'Heart', 1],
    ['liver', 'Liver', -1],
    ['small_intestine', 'Small intestine', 1],
    ['femur_l', 'Femur', 1],
    ['calf_r', 'Calf muscles', -1],
  ],
  skeletal: ['skull', 'clavicle_l', 'humerus_r', 'ribs_l', 'pelvis', 'femur_l', 'patella_r', 'foot_l'],
  muscular: [
    ['deltoid_r', 'Deltoid', -1],
    'chest_muscles_l',
    ['upper_arm_muscles_r', 'Upper arm', -1],
    'abdominal_muscles',
    ['hand_muscles_r', 'Hand', -1],
    'quadriceps_l',
    'shin_muscles_r',
  ],
  circulatory: [
    'carotid_r',
    'heart',
    'aorta',
    'arteries_arm_l',
    'veins_arm_r',
    'arteries_leg_r',
    'veins_leg_l',
  ],
  respiratory: [
    'pharynx',
    'trachea',
    'bronchi',
    ['lung_r', 'Right lung', -1],
    ['lung_l', 'Left lung', 1],
    'diaphragm',
  ],
  digestive: ['tongue', 'esophagus', 'liver', 'stomach', 'small_intestine', 'colon', 'appendix'],
  endocrine: ['pituitary', 'thyroid', 'thymus', 'adrenal_r', 'pancreas', 'ovary_l'],
  urinary: ['kidney_r', 'kidney_l', 'ureter_l', 'bladder', 'urethra'],
  nervous: ['brain', 'cerebellum', 'spinal_cord', 'radial_nerve_l', 'median_nerve_r', 'sciatic_nerve_l'],
  reproductive: [
    ['fallopian_tubes', 'Uterine tube', -1],
    ['ovary_l', 'Ovary', 1],
    ['uterus', 'Uterus', -1],
    ['vagina', 'Vagina', 1],
    ['vas_deferens_l', 'Vas deferens', 1],
    ['prostate', 'Prostate', -1],
    ['seminal_vesicle_r', 'Seminal vesicle', -1],
    ['testis_r', 'Testis', -1],
    ['epididymis_l', 'Epididymis', 1],
    ['reproductive', 'Penis', 1],
  ],
  lymphatic: ['thymus', 'thoracic_duct', 'spleen'],
  integumentary: ['skin'],
}
export const motionNames = {
  overview: 'Breathing & heartbeat',
  skeletal: 'Elbow flexion',
  muscular: 'Muscle contraction',
  nervous: 'Nerve signaling',
  circulatory: 'Heartbeat & circulation',
  respiratory: 'Breathing',
  digestive: 'Food pathway',
  urinary: 'Urine pathway',
  endocrine: 'Hormone sources',
  lymphatic: 'Lymph drainage',
  reproductive: 'Reproductive structures',
  integumentary: 'Skin surface',
}
export const phaseOrder = {
  nervous: ['brain', 'brainstem', 'spinal_cord', 'brachial_plexus', 'median_nerve'],
  digestive: ['tongue', 'pharynx', 'esophagus', 'stomach', 'small_intestine', 'colon'],
  urinary: ['kidney', 'ureter', 'bladder', 'urethra'],
  endocrine: ['pituitary', 'thyroid', 'adrenal', 'pancreas', 'ovary'],
  lymphatic: [
    'lymphatic_vessels_legs',
    'lymph_nodes_inguinal',
    'lymph_nodes_abdominal',
    'thoracic_duct',
  ],
  reproductive: [
    'ovary',
    'fallopian',
    'uterus',
    'vagina',
    'testis',
    'epididymis',
    'vas_deferens',
    'seminal_vesicle',
    'prostate',
    'reproductive',
  ],
}
export const sequence = ['nervous', 'digestive', 'urinary', 'endocrine', 'lymphatic', 'reproductive']
