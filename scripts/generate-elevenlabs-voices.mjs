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

// Expressive warm male voice ("Adam" / "Charlie" / "George" fallback)
const VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb';
const force = process.argv.includes('--force');

const VOICE_LINES = [
  {
    name: 'voice-order.mp3',
    text: 'Boss! Roti Canai satu!',
    stability: 0.35,
    similarity_boost: 0.75,
    style: 0.75,
  },
  {
    name: 'voice-tarik.mp3',
    text: 'Tarik! Mantap!',
    stability: 0.3,
    similarity_boost: 0.75,
    style: 0.85,
  },
  {
    name: 'voice-amuk.mp3',
    text: 'Aiyo! Chef sudah amuk!',
    stability: 0.25,
    similarity_boost: 0.75,
    style: 0.9,
  },
  {
    name: 'voice-aduh.mp3',
    text: 'Aduh! Panas!',
    stability: 0.25,
    similarity_boost: 0.75,
    style: 0.9,
  },
  {
    name: 'voice-fever.mp3',
    text: 'Wah! Sambal Fever! Sedap!',
    stability: 0.3,
    similarity_boost: 0.75,
    style: 0.85,
  },
];

async function generateVoice(line) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`, {
    method: 'POST',
    headers: {
      'xi-api-key': API_KEY,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: line.text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: line.stability,
        similarity_boost: line.similarity_boost,
        style: line.style,
        use_speaker_boost: true,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status} for ${line.name}: ${errText.slice(0, 300)}`);
  }

  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  for (const line of VOICE_LINES) {
    const outPublic = path.join(publicAudioDir, line.name);
    const outArchive = path.join(archiveAudioDir, line.name);
    if (!force && fs.existsSync(outPublic) && fs.statSync(outPublic).size > 1024) {
      console.log(`SKIP (exists): ${line.name}`);
      continue;
    }

    process.stdout.write(`Generating ${line.name} ("${line.text}")... `);
    const buf = await generateVoice(line);
    fs.writeFileSync(outPublic, buf);
    fs.writeFileSync(outArchive, buf);
    console.log(`OK (${(buf.length / 1024).toFixed(1)} KB)`);
  }
  console.log('\nAll 5 ElevenLabs Malaysian voice callouts ready!');
}

main().catch((err) => {
  console.error('\nFAILED:', err.message);
  process.exit(1);
});
