import echolot from './assets/echolot.webp'
import echolotPhone from './assets/echolot-phone.webp'
import peek from './assets/peek.webp'
import peekPhone from './assets/peek-phone.webp'
import yappr from './assets/yappr.webp'
import yapprPhone from './assets/yappr-phone.webp'

/** Shown on the page in this order. Pictures are 2560×1440, and 1380×1300 for phones. */
export const projects = [
  {
    name: 'Yappr',
    line: 'Open-source dictation for Linux. Your voice stays on your own computers.',
    links: [{ label: 'Yappr on GitHub', href: 'https://github.com/Vectrumcc/yappr' }],
    picture: yappr,
    phonePicture: yapprPhone,
    alt: 'Yappr listening: a row of dots follows the voice, with earlier dictations listed below.',
  },
  {
    name: 'Peek',
    line: 'Keeps the skills and MCP servers of your coding agents in sync on all your machines.',
    links: [{ label: 'Peek on GitHub', href: 'https://github.com/Vectrumcc/Peek' }],
    picture: peek,
    phonePicture: peekPhone,
    alt: 'A machine in Peek, with switches for what Claude Code, Codex and OpenCode each get on it.',
  },
  {
    name: 'ECHOLOT',
    line: 'A space game in your browser. Follow a signal from the Moon to Triton, alone or with friends.',
    links: [
      { label: 'Play ECHOLOT', href: 'https://echolot.vectrum.cc' },
      { label: 'ECHOLOT on GitHub', href: 'https://github.com/Vectrumcc/ECHOLOT' },
    ],
    picture: echolot,
    phonePicture: echolotPhone,
    alt: 'The title screen of ECHOLOT: the spaceship Kormoran above the Earth at sunrise.',
  },
]
