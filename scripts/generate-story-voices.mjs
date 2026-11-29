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

// Distinct voices for Chef vs Hero
const CHEF_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb'; // George — warm lively Mamak Chef
const HERO_VOICE_ID = 'IKne3meq5aSn9XLyUdCD'; // Charlie — energetic upbeat Hero
const force = process.argv.includes('--force');

const STORY_LINES = [
  {
    name: 'voice-story-mamak-1.mp3',
    voiceId: CHEF_VOICE_ID,
    text: 'Welcome to Mamak Mania! Dinner rush is crazy tonight — ready for flying food?!',
    stability: 0.35,
    similarity_boost: 0.78,
    style: 0.78,
  },
  {
    name: 'voice-story-mamak-2.mp3',
    voiceId: HERO_VOICE_ID,
    text: 'Catch dishes on your tray! Grab curved Teh Tarik and build times five Sambal Fever combos!',
    stability: 0.38,
    similarity_boost: 0.78,
    style: 0.75,
  },
  {
    name: 'voice-story-mamak-3.mp3',
    voiceId: CHEF_VOICE_ID,
    text: 'Watch out when Chef goes Amuk! Dodge bombs, monsoon rain, and cheeky cat Oyen!',
    stability: 0.22,
    similarity_boost: 0.78,
    style: 0.92,
  },
  {
    name: 'voice-story-pasar-1.mp3',
    voiceId: CHEF_VOICE_ID,
    text: 'Welcome to Pasar Malam! Bright lights, spicier speed, and night market feasts!',
    stability: 0.34,
    similarity_boost: 0.78,
    style: 0.82,
  },
  {
    name: 'voice-story-pasar-2.mp3',
    voiceId: HERO_VOICE_ID,
    text: 'Watch out for sparking Mercun firecrackers! Ready to feast under the stars?!',
    stability: 0.35,
    similarity_boost: 0.78,
    style: 0.8,
  },
];

async function generateVoice(line) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${line.voiceId}`, {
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
  for (const line of STORY_LINES) {
    const outPublic = path.join(publicAudioDir, line.name);
    const outArchive = path.join(archiveAudioDir, line.name);
    if (!force && fs.existsSync(outPublic) && fs.statSync(outPublic).size > 1024) {
      console.log(`SKIP (exists): ${line.name}`);
      continue;
    }

    process.stdout.write(`Generating ${line.name}... `);
    const buf = await generateVoice(line);
    fs.writeFileSync(outPublic, buf);
    fs.writeFileSync(outArchive, buf);
    console.log(`OK (${(buf.length / 1024).toFixed(1)} KB)`);
  }
  console.log('\nAll 5 ElevenLabs Story Voice-Over clips ready!');
}

main().catch((err) => {
  console.error('\nFAILED:', err.message);
  process.exit(1);
});
