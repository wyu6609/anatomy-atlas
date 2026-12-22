import './style.css'
import {
  createElement,
  Search,
  CircleHelp,
  Maximize,
  Minimize,
  Layers2,
  Layers3,
  BookOpen,
  Plus,
  Minus,
  Scan,
  RotateCcw,
  Tag,
  Rotate3d,
  PersonStanding,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  X,
  Activity,
  Pause,
  Play,
  Box,
  ScanEye,
  ExternalLink,
  Check,
  Move3d,
  Lightbulb,
  Info,
  ArrowUpRight,
  MousePointer2,
  Focus,
  Layers,
  Undo2,
} from 'lucide'
import { lessons, references, partByKey, describePart } from './lessons.js'
import { systems, motionNames, sequence } from './data.js'
import { createViewer, thumbnail } from './viewer.js'
import { ATTRIBUTION } from 'open-anatomy-3d'
const icons = {
  Search,
  CircleHelp,
  Maximize,
  Minimize,
  Layers2,
  Layers3,
  BookOpen,
  Plus,
  Minus,
  Scan,
  RotateCcw,
  Tag,
  Rotate3d,
  PersonStanding,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  X,
  Activity,
  Pause,
  Play,
  Box,
  ScanEye,
  ExternalLink,
  Check,
  Move3d,
  Lightbulb,
  Info,
  ArrowUpRight,
  MousePointer2,
  Focus,
  Layers,
  Undo2,
}
const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]
const btn = (a) => $('[data-action="' + a + '"]')
function icon(k, size = 18) {
  const i = createElement(icons[k])
  i.setAttribute('width', size)
  i.setAttribute('height', size)
  i.setAttribute('aria-hidden', true)
  return i.outerHTML
}
$$('[data-icon]').forEach((i) => (i.outerHTML = icon(i.dataset.icon)))
const mobile = () => matchMedia('(max-width: 960px)').matches
const q = new URLSearchParams(location.search)
const initial = Object.hasOwn(systems, q.get('system')) ? q.get('system') : 'overview'
const s = {
  sex: q.get('sex') === 'female' ? 'female' : 'male',
  sys: initial,
  keys: [],
  isolate: false,
  labels: true,
  spin: false,
  playing: false,
  amount: q.has('exploded') ? 1 : 0,
  combine: false,
  layers: new Set(initial === 'overview' ? [] : [initial]),
}
let viewer,
  busy = true,
  request = 0,
  lastPhase = '',
  timer,
  allParts = false
const inspector = $('#inspector'),
  status = $('#status'),
  dialog = $('#modal')
const action = (a, inner, cls = '') =>
  '<button data-action="' +
  a +
  '" class="' +
  cls +
  '"' +
  (a === 'closeInfo' ? ' aria-label="Close details"' : '') +
  '>' +
  inner +
  '</button>'
function toast(msg) {
  clearTimeout(timer)
  status.textContent = msg
  status.classList.toggle('shown', !!msg)
  timer = setTimeout(() => status.classList.remove('shown'), 2600)
}
function syncTools() {
  btn('spin').setAttribute('aria-pressed', s.spin)
  btn('labels').setAttribute('aria-pressed', s.labels)
  const explode = btn('explode')
  explode.innerHTML = s.amount > 0 ? icon('RotateCcw') + 'Assemble' : icon('Layers3') + 'Explode'
  explode.setAttribute('aria-pressed', s.amount > 0)
  $('#adjust').hidden = !s.amount
  btn('layer').setAttribute('aria-pressed', s.combine)
  btn('layer').title = s.combine ? 'Use one system at a time' : 'Combine systems'
  $$('[data-sex]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sex === s.sex))
}
function sysButton(id) {
  const [title, color, image] = systems[id]
  const mark = id === 'overview' ? icon('PersonStanding', 24) : '<img data-thumb="' + image + '" alt="">'
  return (
    '<button data-system="' +
    id +
    '" aria-pressed="false"><span class="sysMark" style="--color:' +
    color +
    '">' +
    mark +
    '</span><span>' +
    title +
    '</span><span class="check">' +
    icon('Check', 15) +
    '</span></button>'
  )
}
function paintSystems() {
  $$('#systemList [data-system]').forEach((b) => {
    const id = b.dataset.system
    b.setAttribute('aria-pressed', s.layers.has(id) || id === s.sys)
  })
  $('#systemList').classList.toggle('combining', s.combine)
}
let observing
function renderThumbs() {
  if (!viewer?.body) return
  const body = viewer.body
  const pending = $$('[data-thumb]').filter((img) => img.dataset.loaded !== body.sex)
  const waiting = []
  observing?.disconnect()
  observing = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          observer.unobserve(entry.target)
          waiting.push(entry.target)
        }
      if (waiting.length) requestAnimationFrame(paint)
    },
    { rootMargin: '100px' },
  )
  pending.forEach((img) => observing.observe(img))
  function paint() {
    if (viewer.body !== body) return
    for (let i = 0; i < 4 && waiting.length; i++) {
      const img = waiting.shift()
      if (!img.isConnected) continue
      let key = img.dataset.thumb
      if (key.startsWith('uterus ') && body.sex === 'male') key = 'reproductive prostate'
      const url = thumbnail(body, key.split(' '))
      if (url) {
        img.src = url
        img.dataset.loaded = body.sex
      }
    }
    if (waiting.length) requestAnimationFrame(paint)
  }
}
function clearPlay() {
  s.playing = false
  lastPhase = ''
  viewer.stop()
  $('#model').removeAttribute('data-phase')
}
function rotate(value) {
  s.spin = value
  btn('spin').setAttribute('aria-pressed', value)
}
function separate(value, save) {
  if (save) {
    s.amount = value
    if (!dragging) syncTools()
  }
  const level = Math.round(value * 100)
  $('#apart').value = level
  $('output').textContent = level + '%'
}
function phase(value) {
  lastPhase = value
  if ($('#phase')) $('#phase').textContent = value
  if (s.playing) $('#model').dataset.phase = value
}
function closeInfo() {
  document.body.classList.remove('showDetails')
  $('#shade').hidden = true
}
function showInfo() {
  document.body.classList.add('showDetails')
  $('#shade').hidden = false
  inspector.scrollTop = 0
}
function isListed(part) {
  return part && (!part.sex || part.sex === s.sex) && part.keys.some((k) => viewer.body?.all.has(k))
}
function partsOf(id) {
  const rows = []
  for (const p of lessons[id].parts.filter(isListed)) rows.push(p)
  if (allParts)
    for (const e of viewer.body.all.values()) {
      if (id !== 'overview' && !e.systems.includes(id)) continue
      const p = partByKey[e.key]
      if (p && !rows.includes(p)) rows.push(p)
    }
  return rows
}
function motion() {
  const motion = motionNames[s.sys]
  const caption = sequence.includes(s.sys) ? 'Guided sequence' : 'Motion study'
  return (
    '<button class="motion" data-action="motion" aria-pressed="' +
    s.playing +
    '"><span class="round">' +
    icon(s.playing ? 'Pause' : 'Play', 16) +
    '</span><span><small id="phase">' +
    (s.playing ? lastPhase || caption : caption) +
    '</small><b>' +
    motion +
    '</b></span>' +
    icon('Activity', 21) +
    '</button>'
  )
}
function learn(lesson, open = false) {
  const reference = references[lesson.source]
  return (
    '<details ' +
    (open ? 'open' : '') +
    '><summary>How it works ' +
    icon('ChevronDown', 16) +
    '</summary><p>' +
    lesson.how +
    '</p><p class="fact">' +
    icon('Lightbulb', 16) +
    lesson.fact +
    '</p><a class="reference" href="' +
    reference.url +
    '" target="_blank" rel="noopener">' +
    reference.name +
    ' ' +
    icon('ExternalLink', 13) +
    '</a></details>'
  )
}
function updateInfo() {
  if (!viewer?.body) return
  const body = viewer.body
  const focus = body.all.get(s.keys[0])
  const lesson = lessons[s.sys]
  const title = s.sys === 'overview' ? 'Whole body' : lesson.name + ' system'
  const name = focus
    ? s.keys.length === 1
      ? focus.label
      : partByKey[focus.key]?.name || focus.label
    : title
  const top =
    '<div class="infoHeader">' +
    (focus
      ? action('back', icon('ArrowLeft', 16) + lesson.name, 'back')
      : '<span>' + icon('BookOpen', 16) + ' Overview</span>') +
    action('closeInfo', icon('X'), 'closeInfo') +
    '</div>'
  let content = top
  if (focus) {
    const id = focus.systems.includes(s.sys) ? s.sys : focus.systems[0]
    const partLesson = lessons[id] || lesson
    content +=
      '<div class="partArt"><img alt="" data-thumb="' +
      s.keys.join(' ') +
      '"></div><div class="eyebrow">' +
      partLesson.name +
      ' system</div><h1>' +
      name +
      '</h1>' +
      '<p>' +
      (describePart(focus.key) || focus.description) +
      '</p>' +
      (focus.schematic ? '<small class="note">Schematic representation</small>' : '') +
      '<div class="pair">' +
      action(
        'isolate',
        icon(s.isolate ? 'Undo2' : 'Focus', 17) + (s.isolate ? 'Show in body' : 'Isolate'),
        'primary',
      ) +
      action('related', icon('Layers2', 16) + 'System') +
      '</div>' +
      learn(partLesson, true)
  } else {
    const parts = partsOf(s.sys)
    const entries = parts
      .map(
        (p) =>
          '<button class="partRow" data-part="' +
          p.keys.join(' ') +
          '"><img alt="" data-thumb="' +
          p.keys.join(' ') +
          '"><span>' +
          p.name +
          '</span>' +
          icon('ChevronRight', 15) +
          '</button>',
      )
      .join('')
    content += '<h1>' + title + '</h1><p>' + lesson.summary + '</p>'
    if (s.sys === 'overview') {
      content +=
        '<div class="meta"><span><b>11</b> systems</span><span><b>' +
        body.all.size +
        '</b> structures</span></div>'
    }
    content +=
      motion() +
      learn(lesson) +
      '<div class="listHead"><b>' +
      (allParts ? 'All structures' : 'Key structures') +
      '</b>' +
      action('all', allParts ? 'Show less' : 'View all') +
      '</div><div class="partList">' +
      entries +
      '</div>'
  }
  content +=
    '<div class="disclaimer">Educational model · Illustrative motion</div>' +
    action('credits', 'Sources &amp; credits ' + icon('ArrowUpRight', 14), 'creditLink')
  inspector.innerHTML = content
  inspector.scrollTop = 0
  $('#mobileDetails').innerHTML =
    '<span class="round">' +
    icon('BookOpen', 17) +
    '</span><span><b>' +
    name +
    '</b><small>' +
    (focus ? 'Structure details' : lesson.summary) +
    '</small></span>' +
    icon('ChevronUp', 19)
  renderThumbs()
}
function update(front = true) {
  syncTools()
  paintSystems()
  viewer.refresh(front)
  updateInfo()
}
function chooseSystem(id, solo = false) {
  clearPlay()
  viewer.spin(false)
  if (id === 'overview') {
    s.layers.clear()
    s.sys = 'overview'
  } else if (s.combine && !solo) {
    if (s.layers.has(id)) s.layers.delete(id)
    else s.layers.add(id)
    s.sys = [...s.layers].at(-1) || 'overview'
  } else {
    s.layers = new Set([id])
    s.sys = id
  }
  s.keys = []
  s.isolate = false
  s.amount = 0
  allParts = false
  closeInfo()
  update()
  if (s.combine && s.layers.size > 1) toast(s.layers.size + ' systems visible')
  if (mobile())
    $('#systemList [data-system="' + s.sys + '"]').scrollIntoView({
      inline: 'nearest',
      block: 'nearest',
    })
}
function pick(keys, fromList = false) {
  if (busy) return
  keys = keys.filter((k) => viewer.body.all.has(k))
  const same = s.keys.length === keys.length && keys.every((k) => s.keys.includes(k))
  clearPlay()
  viewer.spin(false)
  s.keys = same ? [] : keys
  s.isolate = false
  if (s.keys.length) {
    s.amount = 0
    if (document.body.classList.contains('wide')) actions.expand()
  }
  update(false)
  if (mobile()) {
    closeInfo()
    if (s.keys.length && fromList) toast('Tap the title below for details')
  }
}
function play() {
  if (!s.playing) {
    viewer.spin(false)
    if (s.amount) {
      s.amount = 0
      viewer.setSeparation(0)
    }
    if (s.layers.size > 1) {
      s.layers = new Set([s.sys])
      update()
    }
    s.playing = true
    viewer.play(true)
    closeInfo()
  } else {
    s.playing = false
    viewer.play(false)
    $('#model').removeAttribute('data-phase')
  }
  syncTools()
  if (btn('motion')) btn('motion').outerHTML = motion()
}
async function setSex(sex) {
  const version = ++request
  const prev = viewer.body
  busy = true
  s.sex = sex
  clearPlay()
  viewer.spin(false)
  closeInfo()
  s.keys = []
  s.isolate = false
  allParts = false
  const loading = $('#loading')
  loading.hidden = false
  loading.innerHTML =
    '<div class="spinning"></div><b>Loading ' + sex + ' anatomy</b><progress max="100"></progress>'
  syncTools()
  try {
    const loaded = await viewer.load(sex)
    if (!loaded || request !== version) return
    busy = false
    loading.hidden = true
    paintSystems()
    updateInfo()
    if (!prev && q.has('part') && viewer.body.all.has(q.get('part'))) {
      const e = viewer.body.all.get(q.get('part'))
      chooseSystem(e.systems[0], true)
      pick([e.key])
    }
  } catch (error) {
    console.error(error)
    if (request !== version) return
    loading.innerHTML = '<b>Could not load the model.</b>' + action('retry', 'Try again', 'primary')
    if (prev) {
      s.sex = prev.sex
      busy = false
      syncTools()
      loading.hidden = true
      updateInfo()
      toast('Could not load the other model. Try again.')
    }
  }
}
function openDialog(title, inner, mode) {
  dialog.className = mode
  dialog.innerHTML =
    '<div class="dialogTitle"><h2>' +
    title +
    '</h2><button data-action="close" aria-label="Close">' +
    icon('X') +
    '</button></div>' +
    inner
  if (!dialog.open) dialog.showModal()
}
function search() {
  openDialog(
    'Find a structure',
    '<div class="inputWrap">' +
      icon('Search') +
      '<input type="search" placeholder="Search organs, bones, muscles…" aria-label="Search anatomy"></div><div id="results"></div>',
    'find',
  )
  const field = $('dialog input')
  field.focus()
  const populate = () => {
    const term = field.value.toLowerCase().trim()
    const rows = []
    for (const [id, [name]] of Object.entries(systems)) {
      if (term && (name + ' system').toLowerCase().includes(term))
        rows.push(
          '<button data-find-system="' +
            id +
            '">' +
            icon('Layers2') +
            '<span>' +
            name +
            '</span><small>System</small></button>',
        )
    }
    const options = [...viewer.body.all.values()]
      .filter((e) => {
        const p = partByKey[e.key]
        return [e.label, e.key, ...(p?.match || [])].join(' ').toLowerCase().includes(term)
      })
      .sort((a, b) => a.label.localeCompare(b.label))
    for (const e of options) {
      const id = e.systems[0]
      rows.push(
        '<button data-find="' +
          e.key +
          '"><i style="background:' +
          systems[id][1] +
          '"></i><span>' +
          e.label +
          '</span><small>' +
          systems[id][0] +
          '</small></button>',
      )
    }
    $('#results').innerHTML =
      rows.join('') || '<p>No match in the ' + s.sex + ' model. Try another term or switch models.</p>'
  }
  field.oninput = populate
  field.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault()
      const row = $('#results button')
      if (e.key === 'Enter') row?.click()
      else row?.focus()
    }
  }
  populate()
}
function credits() {
  const extra = [
    ['Anatomy model and data', 'https://github.com/MervinR07/open-anatomy-3d'],
    [
      'OpenStax · Peripheral nerves',
      'https://openstax.org/books/anatomy-and-physiology/pages/13-4-the-peripheral-nervous-system',
    ],
    [
      'OpenStax · Lymphatics',
      'https://openstax.org/books/anatomy-and-physiology/pages/21-1-anatomy-of-the-lymphatic-and-immune-systems',
    ],
    [
      'OpenStax · The thyroid',
      'https://openstax.org/books/anatomy-and-physiology/pages/17-4-the-thyroid-gland',
    ],
    ['Cleveland Clinic · Urethra', 'https://my.clevelandclinic.org/health/body/23002-urethra'],
  ]
  openDialog(
    'Sources &amp; credits',
    '<div class="reading"><h3>About the models</h3><p>These two adult models use metre-scale coordinates. They represent example bodies, not a specific person. Small vessels, nerves, glands and other tissues are simplified or omitted. Colored pathways and movements illustrate function. This atlas is for education only and cannot be used for diagnosis.</p><p>' +
      ATTRIBUTION.replaceAll(';', '.') +
      '</p><p>Atlas changes include new colors, a cutaway, separated structures, mirrored breast tissue, trimmed source meshes, simplified lung surfaces and schematic nerve, lymphatic, thyroid and urinary geometry. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></p><h3>Further reading</h3>' +
      [...extra, ...references.map((r) => [r.name, r.url])]
        .map(
          ([n, url]) =>
            '<a href="' +
            url +
            '" target="_blank" rel="noopener">' +
            n +
            ' ' +
            icon('ArrowUpRight', 14) +
            '</a>',
        )
        .join('') +
      '</div>',
    'creditsDialog',
  )
}
function guide() {
  openDialog(
    'How to use the atlas',
    '<div class="reading">' +
      [
        [
          'Move3d',
          'Rotate and zoom',
          'Drag the model to turn it. Pinch or scroll to zoom. Use two fingers or the right mouse button to pan.',
        ],
        [
          'Layers2',
          'Compare systems',
          'Choose a body system to study it alone. Use the layers button to combine systems. The whole-body cutaway reveals muscles on one side and bones on the other.',
        ],
        [
          'Layers3',
          'Explode the view',
          'Tap Explode and drag the separation slider to spread parts apart. Assemble brings them back. Positions in this view are for illustration.',
        ],
        [
          'MousePointer2',
          'Inspect a structure',
          'Tap a label or body part. Isolate it for a closer view. Tap the title below the model on mobile to read the details.',
        ],
        [
          'Activity',
          'Explore motion',
          'Play a motion study or a guided sequence from the overview. Sequences highlight selected structures in order and simplify timing.',
        ],
        [
          'Scan',
          'Understand scale',
          'The male model is 171.9 cm tall and the female model is 162.0 cm tall. The scale bar follows your zoom. Model dimensions are life-size in 3D space, while display size depends on your screen.',
        ],
      ]
        .map(
          ([i, t, desc]) =>
            '<div class="guideRow">' +
            icon(i, 22) +
            '<div><h3>' +
            t +
            '</h3><p>' +
            desc +
            '</p></div></div>',
        )
        .join('') +
      action('credits', 'Sources &amp; credits', 'reference') +
      '</div>',
    'help',
  )
}
const actions = {
  fit: () => {
    viewer.spin(false)
    viewer.pose(s.amount, false)
  },
  plus: () => viewer.zoom(1.28),
  minus: () => viewer.zoom(0.78),
  reset: () => {
    clearPlay()
    viewer.spin(false)
    s.amount = 0
    s.isolate = false
    s.keys = []
    update()
    closeInfo()
  },
  labels: () => {
    s.labels = !s.labels
    syncTools()
    viewer.labels()
  },
  explode: () => {
    if (s.isolate) {
      s.isolate = false
      s.keys = []
      update(false)
    }
    clearPlay()
    viewer.spin(false)
    if (btn('motion')) btn('motion').outerHTML = motion()
    if (s.sys === 'integumentary' && s.layers.size === 1) {
      s.layers.add('skeletal')
      s.combine = true
      update(false)
    }
    if (s.keys.length) {
      s.keys = []
      update(false)
    }
    viewer.labels()
    viewer.setSeparation(s.amount > 0 ? 0 : 1)
  },
  spin: () => viewer.spin(!s.spin),
  motion: play,
  search,
  guide,
  credits,
  close: () => dialog.close(),
  info: showInfo,
  closeInfo,
  all: () => {
    allParts = !allParts
    updateInfo()
    $('.listHead').scrollIntoView({ block: 'nearest' })
  },
  back: () => pick([]),
  isolate: () => {
    s.isolate = !s.isolate
    update(false)
    closeInfo()
  },
  related: () => chooseSystem(viewer.body.all.get(s.keys[0]).systems[0], true),
  retry: () => setSex(s.sex),
  layer: () => {
    s.combine = !s.combine
    if (!s.combine) {
      chooseSystem(s.sys, true)
      toast('Single system view')
    } else {
      syncTools()
      paintSystems()
      toast('Select systems to layer them together')
    }
  },
  expand: () => {
    const big = document.body.classList.toggle('wide')
    btn('expand').innerHTML = icon(big ? 'Minimize' : 'Maximize')
    btn('expand').setAttribute('aria-label', big ? 'Restore panels' : 'Expand viewer')
    btn('expand').title = btn('expand').getAttribute('aria-label')
    closeInfo()
  },
}
$('#systemList').innerHTML = Object.keys(systems).map(sysButton).join('')
$('#shade').onclick = closeInfo
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const { action, sex, system, key, find, findSystem, part } = b.dataset
  if (sex && sex !== s.sex && !busy) return setSex(sex)
  if (action && ['guide', 'credits', 'close', 'retry'].includes(action)) return actions[action]()
  if (busy) return
  if (action && actions[action]) actions[action]()
  if (system) chooseSystem(system)
  if (part) pick(part.split(' '), true)
  if (find || findSystem) {
    dialog.close()
    chooseSystem(findSystem || viewer.body.all.get(find).systems[0], true)
    if (find) pick([find], true)
  }
})
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close()
})
let dragging = false
$('#apart').oninput = (e) => {
  dragging = true
  clearPlay()
  viewer.setSeparation(+e.target.value / 100, true)
  dragging = false
}
$('#apart').onchange = () => {
  if (!s.amount) syncTools()
}
document.addEventListener('keydown', (e) => {
  if (dialog.open || busy) return
  if (e.key === 'Escape') {
    if (document.body.classList.contains('showDetails')) closeInfo()
    else if (document.body.classList.contains('wide')) actions.expand()
    else actions.reset()
  }
  if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key === 'k')) {
    e.preventDefault()
    search()
  }
})
paintSystems()
try {
  viewer = createViewer(s, {
    pick,
    spin: rotate,
    separate,
    phase,
    progress: (t) => {
      const p = $('#loading progress')
      if (p) p.value = t * 100
    },
    issue: toast,
  })
  setSex(s.sex)
} catch (error) {
  console.error(error)
  $('#loading').innerHTML =
    '<b>WebGL 2 is required</b><p>Enable hardware acceleration or use another browser.</p>'
}
