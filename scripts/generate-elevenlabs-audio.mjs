import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

function loadElevenLabsKey() {
  if (process.env.ELEVENLABS_API_KEY) {
    return process.env.ELEVENLABS_API_KEY.trim();
  }
  const candidates = [
    path.join(process.cwd(), '.env'),
    path.join(os.homedir(), '.media-gen', '.env'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const m = line.match(/^ELEVENLABS_API_KEY\s*=\s*(.+)$/);
      if (m) {
        return m[1].trim().replace(/^['"]|['"]$/g, '');
      }
    }
  }
  return null;
}

const API_KEY = loadElevenLabsKey();
if (!API_KEY) {
  console.error('ERROR: ELEVENLABS_API_KEY not found in env or ~/.media-gen/.env');
  process.exit(1);
}

const publicAudioDir = path.join(process.cwd(), 'public', 'assets', 'audio');
const archiveAudioDir = path.join(process.cwd(), 'assets', 'audio');
fs.mkdirSync(publicAudioDir, { recursive: true });
fs.mkdirSync(archiveAudioDir, { recursive: true });

const force = process.argv.includes('--force');

const SOUND_SPECS = [
  {
    name: 'bgm-mamak.mp3',
    kind: 'bgm',
    prompt:
      'Upbeat cheerful cozy 16-bit retro SNES arcade game background music loop, Stardew Valley style warm playful chiptune melody with bouncy marimba, light hand percussion, happy bustling Malaysian street food stall energy, purely instrumental, seamless loop',
    duration_seconds: 22,
    loop: true,
    prompt_influence: 0.45,
  },
  {
    name: 'bgm-pasar-malam.mp3',
    kind: 'bgm',
    prompt:
      'Lively colourful 16-bit retro arcade game background music loop for a festive Southeast Asian night market, energetic pentatonic chiptune synth melody, upbeat bouncy bassline and festive percussion, fun chaotic arcade energy, purely instrumental, seamless loop',
    duration_seconds: 22,
    loop: true,
    prompt_influence: 0.45,
  },
  {
    name: 'sfx-catch.mp3',
    kind: 'sfx',
    prompt: 'Crisp cheerful 16-bit retro video game item pickup pop with bright wooden chime and soft tray catch',
    duration_seconds: 0.5,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-teh-tarik.mp3',
    kind: 'sfx',
    prompt: 'Playful frothy liquid splash combined with a sparkling golden 16-bit retro video game bonus powerup chime arpeggio',
    duration_seconds: 1.2,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-dash.mp3',
    kind: 'sfx',
    prompt: 'Snappy cartoon 16-bit arcade quick dash whoosh and fast slide zip sound effect',
    duration_seconds: 0.5,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-miss.mp3',
    kind: 'sfx',
    prompt: 'Comedic soft food splat on floor with a short downward retro cartoon bloop sound effect',
    duration_seconds: 0.6,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-bomb.mp3',
    kind: 'sfx',
    prompt: 'Punchy cartoon 16-bit arcade bomb explosion boom with sizzling sparks',
    duration_seconds: 0.9,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-boss-warning.mp3',
    kind: 'sfx',
    prompt: 'Urgent playful 16-bit arcade boss incoming alarm fanfare with dramatic wok sizzle flare',
    duration_seconds: 1.5,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-button.mp3',
    kind: 'sfx',
    prompt: 'Cozy Stardew Valley style carved wooden UI button click tap with crisp pleasant pop',
    duration_seconds: 0.5,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-locked.mp3',
    kind: 'sfx',
    prompt: 'Short wooden knock thud and low retro video game locked error buzz',
    duration_seconds: 0.5,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-unlock.mp3',
    kind: 'sfx',
    prompt: 'Joyful 16-bit retro video game achievement unlocked celebratory fanfare chime with golden sparkles',
    duration_seconds: 1.6,
    loop: false,
    prompt_influence: 0.5,
  },
  {
    name: 'sfx-gameover.mp3',
    kind: 'sfx',
    prompt: 'Playful comedic 16-bit retro arcade game over descending jingle',
    duration_seconds: 1.6,
    loop: false,
    prompt_influence: 0.5,
  },
];

async function generateSoundEffect(spec) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: {
      'xi-api-key': API_KEY,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: spec.prompt,
      duration_seconds: spec.duration_seconds,
      loop: spec.loop,
      prompt_influence: spec.prompt_influence,
      model_id: 'eleven_text_to_sound_v2',
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status} for ${spec.name}: ${errText.slice(0, 300)}`);
  }

  return Buffer.from(await res.arrayBuffer());
}

async function generateMusic(spec) {
  // Try ElevenLabs Music endpoint first for richer BGM; fall back to looping sound-generation if unavailable on plan.
  try {
    const res = await fetch('https://api.elevenlabs.io/v1/music', {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        prompt: spec.prompt,
        music_length_ms: 25000,
        force_instrumental: true,
      }),
    });
    if (res.ok) {
      return { buf: Buffer.from(await res.arrayBuffer()), engine: 'music' };
    }
    const errText = await res.text();
    console.warn(`  [/v1/music unavailable for ${spec.name} (${res.status}): ${errText.slice(0, 120)} -> falling back to sound-generation loop]`);
  } catch (err) {
    console.warn(`  [/v1/music error for ${spec.name}: ${err.message} -> falling back to sound-generation loop]`);
  }

  const buf = await generateSoundEffect(spec);
  return { buf, engine: 'sound-generation-loop' };
}

async function main() {
  const results = [];
  for (const spec of SOUND_SPECS) {
    const outPublic = path.join(publicAudioDir, spec.name);
    const outArchive = path.join(archiveAudioDir, spec.name);
    if (!force && fs.existsSync(outPublic) && fs.statSync(outPublic).size > 1024) {
      console.log(`SKIP (exists): ${spec.name}`);
      results.push({ name: spec.name, status: 'skipped' });
      continue;
    }

    process.stdout.write(`Generating ${spec.name}... `);
    if (spec.kind === 'bgm') {
      const { buf, engine } = await generateMusic(spec);
      fs.writeFileSync(outPublic, buf);
      fs.writeFileSync(outArchive, buf);
      console.log(`OK (${(buf.length / 1024).toFixed(1)} KB via ${engine})`);
      results.push({ name: spec.name, status: 'ok', engine, bytes: buf.length });
    } else {
      const buf = await generateSoundEffect(spec);
      fs.writeFileSync(outPublic, buf);
      fs.writeFileSync(outArchive, buf);
      console.log(`OK (${(buf.length / 1024).toFixed(1)} KB)`);
      results.push({ name: spec.name, status: 'ok', engine: 'sound-generation', bytes: buf.length });
    }
  }

  console.log('\nDone! Generated/verified', results.length, 'audio files in public/assets/audio/.');
}

main().catch((err) => {
  console.error('\nFAILED:', err.message);
  process.exit(1);
});
