// Anatomy learning notes. The source index on each lesson points into references.
export const references = [
  {
    name: 'NCI · Organization of the human body',
    url: 'https://training.seer.cancer.gov/anatomy/body/',
  },
  { name: 'NCI · Skeletal system', url: 'https://training.seer.cancer.gov/anatomy/skeletal/' },
  { name: 'NCI · Muscular system', url: 'https://training.seer.cancer.gov/anatomy/muscular/' },
  { name: 'NCI · Nervous system', url: 'https://training.seer.cancer.gov/anatomy/nervous/' },
  {
    name: 'NHLBI · Blood flow through the heart',
    url: 'https://www.nhlbi.nih.gov/health/heart/blood-flow',
  },
  {
    name: 'NHLBI · How breathing works',
    url: 'https://www.nhlbi.nih.gov/health/lungs/breathing-benefits',
  },
  {
    name: 'NIDDK · Digestion',
    url: 'https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works',
  },
  {
    name: 'NIDDK · The urinary tract',
    url: 'https://www.niddk.nih.gov/health-information/urologic-diseases/urinary-tract-how-it-works',
  },
  {
    name: 'NCI · Endocrine glands and hormones',
    url: 'https://training.seer.cancer.gov/anatomy/endocrine/glands/',
  },
  {
    name: 'NCI · Lymphatic system',
    url: 'https://training.seer.cancer.gov/anatomy/lymphatic/components/',
  },
  { name: 'NCI · Reproductive system', url: 'https://training.seer.cancer.gov/anatomy/reproductive/' },
  { name: 'MedlinePlus · Skin layers', url: 'https://medlineplus.gov/ency/imagepages/8912.htm' },
  {
    name: 'NIDDK · How kidneys work',
    url: 'https://www.niddk.nih.gov/health-information/kidney-disease/kidneys-how-they-work',
  },
  {
    name: 'NHLBI · Anatomy of the airways',
    url: 'https://www.nhlbi.nih.gov/health/lungs/respiratory-system',
  },
  {
    name: 'NCI · Peripheral nerves',
    url: 'https://training.seer.cancer.gov/anatomy/nervous/organization/pns.html',
  },
  {
    name: 'NCI · The dermis and epidermis',
    url: 'https://training.seer.cancer.gov/melanoma/anatomy/layers.html',
  },
  {
    name: 'NCI · The uterine tubes and uterus',
    url: 'https://training.seer.cancer.gov/anatomy/reproductive/female/tract.html',
  },
  {
    name: 'NCI · Male reproductive anatomy',
    url: 'https://training.seer.cancer.gov/anatomy/reproductive/male/',
  },
  { name: 'MedlinePlus · Brain anatomy', url: 'https://medlineplus.gov/ency/anatomyvideos/000016.htm' },
  {
    name: 'NCI · Skeletal muscle',
    url: 'https://training.seer.cancer.gov/anatomy/muscular/structure.html',
  },
  {
    name: 'NCI · Endocrine signals',
    url: 'https://training.seer.cancer.gov/anatomy/endocrine/hormones.html',
  },
]

// A trailing * denotes paired meshes. Each lesson can feature a short list
// while every structure remains individually addressable by a model hit.
const parts = Object.create(null)
export const partByKey = Object.create(null)
function add(id, name, description, aliases = [], sex) {
  const paired = id.endsWith('*')
  const base = paired ? id.slice(0, -1) : id
  const keys = paired ? [base + '_l', base + '_r'] : [base]
  const match = [...new Set([name.toLowerCase(), base.replaceAll('_', ' '), ...aliases])]
  const part = { name, description, match, keys }
  if (sex) part.sex = sex
  parts[base] = part
  for (const key of keys) partByKey[key] = part
}

export function describePart(key) {
  return (partByKey[key] || parts[key])?.description || ''
}

const select = (...ids) => ids.map((id) => parts[id])

// Bones and joints
add('skull', 'Skull', 'Interlocking bones form a protective case around the brain and shape the face.', [
  'cranium',
  'frontal bone',
  'parietal bone',
  'occipital bone',
])
add('mandible', 'Mandible', 'This lower jawbone pivots and slides as you chew or speak.', [
  'jaw',
  'lower jaw',
])
add(
  'teeth',
  'Teeth and gums',
  'Teeth cut and grind food. The gums form a protective seal around their bases.',
  ['tooth', 'gingiva'],
)
add(
  'spine_cervical',
  'Cervical spine',
  'Seven neck vertebrae support the head. The upper two let you nod and turn.',
  ['cervical vertebra', 'neck vertebra'],
)
add(
  'spine_thoracic',
  'Thoracic spine',
  'These twelve vertebrae anchor the ribs along the upper and middle back.',
  ['thoracic vertebra'],
)
add(
  'spine_lumbar',
  'Lumbar spine',
  'The broad vertebrae of the lower back bear much of the upper body’s weight.',
  ['lumbar vertebra'],
)
add(
  'clavicle*',
  'Clavicle',
  'The collarbone holds the shoulder away from the chest and carries force from the arm to the trunk.',
  ['collarbone'],
)
add(
  'scapula*',
  'Scapula',
  'The shoulder blade slides over the back of the rib cage as you lift your arm.',
  ['shoulder blade'],
)
add(
  'ribs*',
  'Ribs',
  'Curved ribs shelter the heart and lungs. They swing up and out as the chest expands.',
  ['rib cage', 'costal'],
)
add('sternum', 'Sternum', 'Cartilage links most ribs to this flat bone at the front of the chest.', [
  'breastbone',
])
add(
  'humerus*',
  'Humerus',
  'The upper arm bone forms the ball of the shoulder and meets two forearm bones at the elbow.',
  ['upper arm bone'],
)
add('forearm*', 'Forearm bones', 'The radius turns around the ulna when you rotate your palm down.', [
  'radius',
  'ulna',
])
add(
  'hand*',
  'Hand bones',
  'Small wrist bones, palm bones and finger bones work together to let you grip and pinch.',
  ['carpal', 'metacarpal', 'hand phalanges'],
)
add(
  'pelvis',
  'Pelvis and sacrum',
  'The pelvic ring transfers weight from the spine to the hips and surrounds the bladder.',
  ['pelvic girdle', 'sacrum', 'hip bone', 'ilium'],
)
add('femur*', 'Femur', 'The thigh bone carries weight from the hip to the knee with each step.', [
  'thigh bone',
])
add(
  'patella*',
  'Patella',
  'The kneecap gives the thigh muscles more leverage as they straighten the knee.',
  ['kneecap'],
)
add(
  'lower_leg*',
  'Lower leg bones',
  'The tibia bears most of the load. The slender fibula helps steady the ankle.',
  ['shin bones', 'tibia', 'fibula'],
)
add(
  'foot*',
  'Foot bones',
  'The bones of the foot form arches that distribute loads and provide leverage for push-off.',
  ['tarsal', 'metatarsal', 'calcaneus', 'talus'],
)
add(
  'ankle*',
  'Ankle joint',
  'The shin bones meet the talus here, allowing the foot to point down or tilt up.',
)
add(
  'elbow*',
  'Elbow joint',
  'The elbow bends and straightens the arm. A nearby joint lets the forearm rotate.',
)
add(
  'hip*',
  'Hip joint',
  'The rounded head of the femur fits into a deep pelvic socket that bears weight in many positions.',
)
add(
  'knee*',
  'Knee joint',
  'The thigh and shin bones meet here. The knee bends, straightens and allows a small amount of rotation.',
)
add(
  'shoulder*',
  'Shoulder joint',
  'The upper arm pivots in a shallow socket on the shoulder blade, allowing a wide range of motion.',
)
add(
  'wrist*',
  'Wrist joint',
  'The forearm meets the wrist bones here, allowing your hand to bend and tilt from side to side.',
)

// Skeletal muscles
add(
  'neck_muscles*',
  'Neck muscles',
  'These muscles hold the head upright, turn it and tilt it toward the shoulder.',
  ['sternocleidomastoid'],
)
add(
  'trapezius*',
  'Trapezius',
  'This broad upper back muscle helps you shrug and rotate your shoulder blades during an overhead reach.',
)
add(
  'shoulder_muscles*',
  'Shoulder girdle',
  'These muscles move and steady the shoulder blade against the rib cage.',
  ['shoulder girdle muscles'],
)
add(
  'deltoid*',
  'Deltoid',
  'Wrapping over the shoulder, this muscle lifts your arm out to the side and helps it swing forward and back.',
)
add(
  'rotator_cuff*',
  'Rotator cuff',
  'Four muscles guide the upper arm and hold its rounded head against the shoulder socket.',
  ['supraspinatus', 'infraspinatus', 'subscapularis', 'teres minor'],
)
add(
  'chest_muscles*',
  'Pectoral muscles',
  'The large chest muscle draws the arm across the body when you push a door closed.',
  ['pectoral', 'pectoralis major'],
)
add(
  'upper_arm_muscles*',
  'Upper arm muscles',
  'The biceps helps bend the elbow and turn your palm up. The triceps straightens the elbow.',
  ['biceps brachii', 'triceps brachii', 'brachialis'],
)
add(
  'forearm_muscles*',
  'Forearm muscles',
  'Tendons from these muscles cross the wrist to move the hand and fingers. Other forearm muscles rotate the palm.',
)
add(
  'hand_muscles*',
  'Hand muscles',
  'Small muscles spread the fingers and bring the thumb across the palm for a precise grip.',
  ['thenar', 'hypothenar'],
)
add(
  'back_muscles*',
  'Back muscles',
  'Deep back muscles help straighten and steady the spine when you rise from a forward bend.',
  ['erector spinae', 'latissimus dorsi'],
)
add(
  'intercostals*',
  'Intercostal muscles',
  'These layers between the ribs steady the chest wall. The outer layer helps lift the ribs during inhalation.',
  ['intercostal muscle'],
)
add(
  'diaphragm',
  'Diaphragm',
  'This dome of muscle separates the chest and abdomen. It flattens as you breathe in, making room for the lungs.',
)
add(
  'abdominal_muscles',
  'Abdominal wall',
  'These muscles brace the trunk, help turn the torso and press air out during a cough.',
  ['abdominal wall muscles', 'rectus abdominis', 'oblique muscle'],
)
add(
  'pelvic_floor',
  'Pelvic floor',
  'A sling of muscle supports the pelvic organs and helps control when urine and stool leave the body.',
  ['levator ani'],
)
add(
  'gluteal*',
  'Gluteal muscles',
  'These muscles drive the hip back as you climb stairs and keep your pelvis level while standing on one leg.',
  ['gluteus'],
)
add(
  'iliopsoas*',
  'Iliopsoas',
  'This deep hip flexor draws the thigh toward the trunk when you lift your knee.',
  ['hip flexor', 'psoas major', 'iliacus'],
)
add(
  'adductors*',
  'Thigh adductors',
  'Muscles along the inner thigh draw the leg toward the body’s midline and steady it during walking.',
  ['inner thigh', 'adductor'],
)
add(
  'quadriceps*',
  'Quadriceps',
  'Four muscles along the front of the thigh straighten the knee and control how you lower into a chair.',
  ['front thigh', 'vastus', 'rectus femoris'],
)
add(
  'hamstrings*',
  'Hamstrings',
  'The muscles behind the thigh bend the knee. Most also extend the hip.',
  ['back thigh', 'biceps femoris', 'semitendinosus', 'semimembranosus'],
)
add(
  'calf*',
  'Calf muscles',
  'These muscles pull through the Achilles tendon to lift the heel as you push off the ground.',
  ['gastrocnemius', 'soleus'],
)
add(
  'shin_muscles*',
  'Shin muscles',
  'The muscles at the front of the lower leg lift your toes clear of the ground as the leg swings forward.',
  ['tibialis anterior'],
)
add(
  'foot_muscles*',
  'Foot muscles',
  'Small muscles move the toes and help stabilize the arches as your weight shifts across the foot.',
)

// Nervous system and special senses
add(
  'brain',
  'Brain',
  'Networks in the brain interpret sensations, form memories and plan movements. The cerebrum accounts for most of its volume.',
  ['cerebrum', 'cerebral hemisphere', 'cerebral cortex'],
)
add(
  'cerebellum',
  'Cerebellum',
  'This region behind the brainstem compares a planned movement with feedback from the body and helps correct the motion.',
)
add(
  'brainstem',
  'Brainstem',
  'The brainstem connects the brain with the spinal cord and helps set breathing and heart rhythms.',
  ['brain stem', 'pons', 'medulla oblongata', 'midbrain'],
)
add(
  'spinal_cord',
  'Spinal cord',
  'Nerve pathways carry sensations upward and movement commands downward. Local circuits coordinate reflexes.',
)
add(
  'eye*',
  'Eye',
  'The cornea and lens focus light on the retina. Retinal cells turn light into nerve signals.',
  ['eyeball', 'retina'],
)
add(
  'cranial_nerves',
  'Cranial nerves',
  'These nerves link the brain to structures in the head and beyond. Some carry vision or control eye movements.',
  ['optic nerve', 'oculomotor nerve'],
)
add(
  'cauda_equina',
  'Cauda equina',
  'Below the end of the spinal cord, this bundle of nerve roots carries signals for the legs and pelvic organs.',
)
add(
  'vagus_nerve*',
  'Vagus nerve',
  'This cranial nerve carries information between the brainstem and internal organs. It helps slow the heartbeat and coordinate digestion.',
)
add(
  'intercostal_nerves',
  'Intercostal nerves',
  'These nerves run between the ribs. They carry sensation from the chest wall and drive muscles used in breathing.',
)
add(
  'brachial_plexus*',
  'Brachial plexus',
  'Nerve roots from the neck and upper chest branch and regroup here to supply the shoulder, arm and hand.',
)
add(
  'radial_nerve*',
  'Radial nerve',
  'This nerve activates muscles that straighten the elbow, wrist and fingers. It also carries sensation from part of the hand.',
)
add(
  'median_nerve*',
  'Median nerve',
  'The median nerve passes through the carpal tunnel at the wrist. It helps the thumb reach across the palm.',
)
add(
  'ulnar_nerve*',
  'Ulnar nerve',
  'Passing behind the inner elbow, this nerve helps spread the fingers and carries sensation from the little finger.',
)
add(
  'sciatic_nerve*',
  'Sciatic nerve',
  'This large nerve runs from the pelvis down the back of the thigh. Its branches supply much of the lower leg and foot.',
)
add(
  'femoral_nerve*',
  'Femoral nerve',
  'The femoral nerve activates the quadriceps to straighten the knee and carries sensation from the front of the thigh.',
)
add(
  'tibial_nerve*',
  'Tibial nerve',
  'This branch of the sciatic nerve helps point the foot downward and carries sensation from the sole.',
)
add(
  'fibular_nerve*',
  'Common fibular nerve',
  'This nerve winds around the upper fibula. Its branches help lift the foot and turn its sole outward.',
  ['common peroneal nerve'],
)

// Heart and vessels
add(
  'heart',
  'Heart',
  'The upper chambers receive blood. The lower chambers pump it toward the lungs and body, with valves guiding the flow.',
  ['atrium', 'ventricle', 'myocardium'],
)
add(
  'aorta',
  'Aorta',
  'This large elastic artery receives blood from the left ventricle. Its branches supply the body.',
)
add(
  'coronary_arteries',
  'Coronary arteries',
  'These vessels branch from the base of the aorta and supply oxygen to the heart muscle itself.',
  ['coronary artery'],
)
add(
  'pulmonary_vessels',
  'Pulmonary vessels',
  'Pulmonary arteries carry blood to the lungs. Pulmonary veins bring oxygen-rich blood back to the left atrium.',
  ['pulmonary artery', 'pulmonary vein', 'pulmonary trunk'],
)
add(
  'vena_cava_superior',
  'Superior vena cava',
  'This large vein returns blood from the head, arms and upper chest to the right atrium.',
)
add(
  'vena_cava_inferior',
  'Inferior vena cava',
  'This vein returns blood from below the diaphragm to the right atrium.',
)
add(
  'carotid*',
  'Carotid artery',
  'Each common carotid artery divides in the neck. Its branches supply the brain, face and scalp.',
  ['carotid artery'],
)
add(
  'arteries_head',
  'Head and neck arteries',
  'These arteries branch through the neck and skull to deliver blood to the brain and tissues of the face.',
  ['arteries of head'],
)
add(
  'arteries_thorax',
  'Chest arteries',
  'Branches of the aorta and other large arteries nourish the chest wall and organs within it.',
  ['thoracic arteries'],
)
add(
  'arteries_abdomen',
  'Abdominal arteries',
  'Branches of the abdominal aorta supply organs including the kidneys, stomach and intestines.',
  ['renal artery', 'mesenteric artery'],
)
add(
  'arteries_pelvis',
  'Pelvic arteries',
  'The aorta divides into two common iliac arteries. Their branches supply the pelvis and continue toward the legs.',
  ['iliac artery'],
)
add(
  'arteries_arm*',
  'Arm arteries',
  'The brachial artery divides near the elbow. Its radial and ulnar branches carry blood to the forearm and hand.',
  ['brachial artery', 'ulnar artery', 'radial artery'],
)
add(
  'arteries_leg*',
  'Leg arteries',
  'The femoral artery carries blood down the thigh and continues behind the knee to supply the lower leg and foot.',
  ['femoral artery', 'popliteal artery'],
)
add(
  'veins_thorax',
  'Chest veins',
  'These channels collect blood from the chest wall and return it toward the heart.',
  ['thoracic veins'],
)
add(
  'veins_abdomen',
  'Abdominal veins',
  'Some carry blood straight to the vena cava. Others route blood from the digestive tract through the liver first.',
  ['renal vein', 'portal vein'],
)
add(
  'veins_pelvis',
  'Pelvic veins',
  'The common iliac veins collect blood from the pelvis and legs and join to form the inferior vena cava.',
  ['iliac vein'],
)
add(
  'veins_arm*',
  'Arm veins',
  'Veins near the skin and deeper veins alongside arteries return blood from the hand and arm.',
  ['brachial vein', 'cephalic vein'],
)
add(
  'veins_leg*',
  'Leg veins',
  'Calf muscles squeeze deep veins as you walk. One-way valves help blood move up toward the heart.',
  ['femoral vein', 'saphenous vein'],
)

// Air, food and waste pathways
add(
  'pharynx',
  'Pharynx',
  'This passage behind the nose and mouth conducts air to the larynx and food toward the esophagus.',
  ['throat'],
)
add(
  'larynx',
  'Larynx',
  'Vocal folds vibrate as air passes through this voice box. The larynx also helps close the airway during swallowing.',
  ['voice box'],
)
add(
  'trachea',
  'Trachea',
  'C-shaped cartilage rings hold the windpipe open. Tiny moving hairs sweep mucus and trapped particles toward the throat.',
  ['windpipe'],
)
add(
  'bronchi',
  'Bronchi',
  'The windpipe splits into two main bronchi. Each branches into smaller airways inside a lung.',
  ['bronchus', 'bronchial tree'],
)
add(
  'lung*',
  'Lungs',
  'Air reaches microscopic sacs called alveoli. Oxygen crosses into nearby capillaries as carbon dioxide passes into the air sacs.',
)
add(
  'tongue',
  'Tongue',
  'Muscles reshape the tongue to move food between the teeth and push each mouthful toward the throat.',
)
add(
  'salivary_glands',
  'Salivary glands',
  'Saliva moistens food for swallowing and contains an enzyme that begins breaking down starch.',
  ['parotid', 'submandibular', 'sublingual'],
)
add(
  'esophagus',
  'Esophagus',
  'Coordinated waves of muscle contraction move each swallow from the throat to the stomach.',
  ['oesophagus'],
)
add(
  'stomach',
  'Stomach',
  'The muscular walls mix food with acid and enzymes. A ring of muscle meters the mixture into the small intestine.',
)
add(
  'liver',
  'Liver',
  'The liver processes nutrients arriving from the intestine, stores glucose as glycogen and makes bile to help digest fats.',
)
add(
  'gallbladder',
  'Gallbladder and bile ducts',
  'The gallbladder stores and concentrates bile. After a meal, ducts carry bile into the first part of the small intestine.',
  ['gall bladder', 'bile duct'],
)
add(
  'pancreas',
  'Pancreas',
  'The pancreas sends digestive enzymes into the small intestine and releases hormones such as insulin into the blood.',
  ['pancreatic islets'],
)
add(
  'small_intestine',
  'Small intestine',
  'Enzymes finish breaking food down here. Tiny projections called villi give the lining more area to absorb nutrients.',
  ['duodenum', 'jejunum', 'ileum'],
)
add(
  'colon',
  'Colon',
  'This part of the large intestine absorbs water and salts. Bacteria here break down some fiber left after digestion.',
  ['large intestine'],
)
add(
  'appendix',
  'Appendix',
  'This narrow pouch branches from the start of the large intestine. Its wall contains immune tissue.',
  ['vermiform appendix'],
)
add(
  'kidney*',
  'Kidneys',
  'Microscopic units called nephrons filter blood, then return water and nutrients to the bloodstream. The remaining fluid becomes urine.',
  ['kidney', 'renal'],
)
add(
  'ureter*',
  'Ureters',
  'Waves of muscle contraction move urine from each kidney down a narrow tube to the bladder.',
)
add(
  'bladder',
  'Urinary bladder',
  'The bladder expands as it fills. When you urinate, its muscular wall squeezes while the outlet relaxes.',
)
add(
  'urethra',
  'Urethra',
  'This tube carries urine from the bladder out of the body. Muscles around the outlet help control flow.',
)

// Hormone signaling, immune tissues and fluid return
add(
  'pituitary',
  'Pituitary gland',
  'Below the brain, this small gland releases hormones that influence growth, water balance and the activity of other glands.',
  ['hypophysis'],
)
add(
  'thyroid',
  'Thyroid gland',
  'This gland wraps around the front of the windpipe. Its hormones influence how quickly many cells use energy.',
)
add(
  'adrenal*',
  'Adrenal glands',
  'A gland above each kidney produces hormones including cortisol and adrenaline that help the body respond to stress.',
  ['suprarenal'],
)
add(
  'spleen',
  'Spleen',
  'The spleen filters blood. It removes aging red blood cells and helps immune cells recognize microbes in the bloodstream.',
)
add(
  'thymus',
  'Thymus',
  'This gland behind the breastbone releases signals that help developing T cells mature and tolerate the body’s own tissues.',
)
add(
  'thoracic_duct',
  'Thoracic duct',
  'This long channel carries lymph from both legs, the abdomen and the upper left body to a vein near the left collarbone.',
)
add(
  'right_lymphatic_duct',
  'Right lymphatic duct',
  'This short duct typically returns lymph from the right arm and the right side of the head and chest to the veins.',
)
add(
  'lymph_nodes_cervical',
  'Cervical lymph nodes',
  'Nodes in the neck filter lymph from the head and neck, including the mouth and throat.',
  ['cervical nodes'],
)
add(
  'lymph_nodes_axillary',
  'Axillary lymph nodes',
  'Nodes in the armpit filter lymph from the arm, breast and nearby chest wall.',
  ['axillary nodes'],
)
add(
  'lymph_nodes_abdominal',
  'Abdominal lymph nodes',
  'Groups of nodes near abdominal organs help immune cells sample material from the digestive tract.',
  ['mesenteric nodes'],
)
add(
  'lymph_nodes_inguinal',
  'Inguinal lymph nodes',
  'These nodes in the groin receive lymph from the leg and parts of the lower abdominal wall.',
  ['inguinal nodes'],
)
add(
  'lymphatic_vessels_arms',
  'Arm lymphatic vessels',
  'These vessels collect tissue fluid from the hand and arm and carry it toward nodes in the armpit.',
)
add(
  'lymphatic_vessels_legs',
  'Leg lymphatic vessels',
  'These vessels carry lymph up the leg. Muscle contractions and one-way valves help it travel against gravity.',
)

// Reproductive organs and skin
add(
  'ovary*',
  'Ovaries',
  'Ovarian follicles contain developing egg cells. The ovaries also release hormones including estrogen and progesterone.',
  ['ovary'],
  'female',
)
add(
  'fallopian_tubes',
  'Fallopian tubes',
  'Fingerlike projections guide an egg into a tube. Tiny beating hairs and muscle contractions help move it toward the uterus.',
  ['uterine tube', 'oviduct'],
  'female',
)
add(
  'uterus',
  'Uterus',
  'The uterine lining thickens during the cycle. An embryo can implant in that lining and develop during pregnancy.',
  ['womb', 'endometrium', 'cervix'],
  'female',
)
add(
  'vagina',
  'Vagina',
  'This muscular canal connects the cervix to the outside of the body and provides a passage for menstrual flow.',
  ['vaginal canal'],
  'female',
)
add(
  'breast*',
  'Breast tissue',
  'Milk-producing glands drain into small ducts that lead to the nipple during lactation.',
  ['mammary gland'],
  'female',
)
add(
  'reproductive',
  'Penis',
  'The urethra passes through the penis. It carries urine from the bladder or semen from the reproductive tract at different times.',
  ['penile shaft', 'glans'],
  'male',
)
add(
  'testis*',
  'Testes',
  'The two testes are held in the scrotum. Their tiny seminiferous tubules produce sperm. Other cells make testosterone.',
  ['testis', 'testicle', 'testicles', 'scrotum'],
  'male',
)
add(
  'epididymis*',
  'Epididymides',
  'A tightly coiled tube on each testis stores sperm as they mature. It connects the testis to the vas deferens.',
  ['epididymis'],
  'male',
)
add(
  'vas_deferens*',
  'Vasa deferentia',
  'Each vas deferens carries sperm from the epididymis toward an ejaculatory duct.',
  ['vas deferens', 'sperm duct'],
  'male',
)
add(
  'seminal_vesicle*',
  'Seminal vesicles',
  'These paired glands lie behind the bladder and add nutrient-rich fluid to semen.',
  ['seminal vesicle'],
  'male',
)
add(
  'facial_muscles',
  'Facial muscles',
  'Muscles around the eyes and mouth move the eyelids and lips. Other muscles of the face raise the eyebrows and help move the jaw.',
  ['forehead', 'jaw muscles', 'face'],
)
add(
  'prostate',
  'Prostate',
  'This gland sits below the bladder and surrounds part of the urethra. It contributes fluid to semen.',
  ['prostate gland'],
  'male',
)
add(
  'skin',
  'Skin',
  'The outer epidermis limits water loss. Beneath it, the dermis contains sensory nerves, vessels and glands.',
  ['epidermis', 'dermis', 'integument'],
)

export const lessons = {
  overview: {
    name: 'Whole body',
    source: 0,
    summary:
      'Switch between skin, muscles and internal organs. Play the chest study to see breathing and heartbeat together.',
    how: 'The diaphragm descends and the ribs lift as you breathe in. Oxygen moves from the lungs into blood, which returns to the left side of the heart. Each contraction then sends blood out to the body.',
    fact: 'Some organs belong to several systems. The pancreas helps digest food and regulate blood sugar.',
    parts: select('brain', 'heart', 'lung', 'liver', 'stomach', 'kidney', 'pelvis', 'femur'),
  },
  skeletal: {
    name: 'Skeletal',
    source: 1,
    summary: 'Bones bear weight, shelter organs and give muscles leverage.',
    how: 'At a movable joint, muscles pull on bones through tendons. Cartilage helps the joint surfaces glide, while ligaments guide movement and limit excessive motion.',
    fact: 'A typical adult skeleton has 206 bones. The hands and wrists alone account for 54.',
    parts: select(
      'skull',
      'mandible',
      'spine_cervical',
      'ribs',
      'sternum',
      'scapula',
      'humerus',
      'pelvis',
      'femur',
      'patella',
    ),
  },
  muscular: {
    name: 'Muscular',
    source: 2,
    summary: 'Skeletal muscles generate force for movement, balance and posture.',
    how: 'To lift a cup, motor nerves activate muscles at the front of your upper arm. Protein strands slide past each other inside each muscle fiber, generating a pull that bends the elbow.',
    fact: 'Muscles can produce force while lengthening, as your thighs do when you walk downstairs.',
    parts: select(
      'facial_muscles',
      'deltoid',
      'trapezius',
      'chest_muscles',
      'upper_arm_muscles',
      'abdominal_muscles',
      'gluteal',
      'quadriceps',
      'hamstrings',
      'calf',
    ),
  },
  nervous: {
    name: 'Nervous',
    source: 3,
    summary: 'The brain, spinal cord and nerves connect sensation with action.',
    how: 'Sensory nerves report changes such as heat or pressure. The brain and spinal cord process those signals, and motor nerves carry instructions back to muscles.',
    fact: 'A spinal reflex can start pulling your hand away from heat before you consciously feel pain.',
    parts: select(
      'brain',
      'cerebellum',
      'brainstem',
      'cranial_nerves',
      'spinal_cord',
      'vagus_nerve',
      'brachial_plexus',
      'median_nerve',
      'sciatic_nerve',
      'femoral_nerve',
    ),
  },
  circulatory: {
    name: 'Circulatory',
    source: 4,
    summary: 'The heart drives blood through two connected circuits.',
    how: 'The right side pumps blood to the lungs to release carbon dioxide and pick up oxygen. The left side pumps it through the aorta to the body. Veins return blood to the heart.',
    fact: 'Arteries carry blood away from the heart. The pulmonary arteries carry oxygen-poor blood to the lungs.',
    parts: select(
      'heart',
      'aorta',
      'coronary_arteries',
      'pulmonary_vessels',
      'vena_cava_superior',
      'vena_cava_inferior',
      'carotid',
      'arteries_arm',
      'arteries_leg',
      'veins_leg',
    ),
  },
  respiratory: {
    name: 'Respiratory',
    source: 5,
    summary: 'Each breath brings in oxygen and carries carbon dioxide away.',
    how: 'The diaphragm moves down, expanding the chest and drawing air into the lungs. Gases cross thin walls between air sacs and blood vessels. As the diaphragm relaxes, the lungs recoil and air flows out.',
    fact: 'The right lung has three lobes. The left has two and leaves room for the heart.',
    parts: select('pharynx', 'larynx', 'trachea', 'bronchi', 'lung', 'diaphragm', 'intercostals'),
  },
  digestive: {
    name: 'Digestive',
    source: 6,
    summary: 'The digestive tract breaks food into nutrients the body can absorb.',
    how: 'Chewing and stomach contractions break food into smaller pieces. In the small intestine, bile disperses fats and enzymes break nutrients down further. The colon recovers water from what remains.',
    fact: 'Waves of muscle contraction move food down the esophagus, even when you are lying flat.',
    parts: select(
      'tongue',
      'salivary_glands',
      'esophagus',
      'stomach',
      'liver',
      'gallbladder',
      'pancreas',
      'small_intestine',
      'colon',
      'appendix',
    ),
  },
  urinary: {
    name: 'Urinary',
    source: 7,
    summary: 'The kidneys remove waste and balance water and salts in the blood.',
    how: 'Kidneys return most of the filtered water to the blood. The rest carries waste through the ureters to the bladder as urine. When the bladder empties, urine leaves through the urethra.',
    fact: 'Each kidney contains roughly a million filtering units called nephrons.',
    parts: select('kidney', 'ureter', 'bladder', 'urethra'),
  },
  endocrine: {
    name: 'Endocrine',
    source: 8,
    summary: 'Glands send hormones through the blood to cells with matching receptors.',
    how: 'After a meal, rising blood sugar prompts the pancreas to release insulin. Insulin helps muscle and fat cells take up glucose. As blood sugar falls, the pancreas releases less insulin.',
    fact: 'The pituitary gland is about the size of a pea, yet it helps regulate several other glands.',
    parts: select('pituitary', 'thyroid', 'thymus', 'adrenal', 'pancreas', 'ovary'),
  },
  lymphatic: {
    name: 'Lymphatic',
    source: 9,
    summary: 'Lymph vessels return excess fluid to the blood and help immune cells detect threats.',
    how: 'Fluid that enters tiny lymph vessels becomes lymph. It passes through nodes where immune cells check for signs of infection. Larger ducts empty into veins near the collarbones.',
    fact: 'Breathing and walking help move lymph. Valves inside the vessels limit backward flow.',
    parts: select(
      'thymus',
      'spleen',
      'thoracic_duct',
      'right_lymphatic_duct',
      'lymph_nodes_cervical',
      'lymph_nodes_axillary',
      'lymph_nodes_abdominal',
      'lymph_nodes_inguinal',
      'lymphatic_vessels_arms',
      'lymphatic_vessels_legs',
    ),
  },
  reproductive: {
    name: 'Reproductive',
    source: 10,
    summary: 'Hormones coordinate egg development, ovulation and sperm production.',
    how: 'The testes produce sperm, and the ovaries release egg cells during ovulation. If a sperm fertilizes an egg, the resulting embryo can travel to the uterus and implant in its lining.',
    fact: 'Fertilization usually occurs in a fallopian tube. Implantation typically occurs in the uterus.',
    parts: select(
      'ovary',
      'fallopian_tubes',
      'uterus',
      'vagina',
      'breast',
      'testis',
      'epididymis',
      'vas_deferens',
      'seminal_vesicle',
      'prostate',
      'reproductive',
    ),
  },
  integumentary: {
    name: 'Integumentary',
    source: 11,
    summary: 'Skin, hair, nails and glands protect the body and help regulate temperature.',
    how: 'The epidermis forms a barrier against microbes and water loss. When you get warm, vessels in the dermis widen and sweat reaches the surface. As the sweat evaporates, it draws heat from the skin.',
    fact: 'The epidermis has no blood vessels. Nutrients reach it from the dermis underneath.',
    parts: select('skin'),
  },
}
