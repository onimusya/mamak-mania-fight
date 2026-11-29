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
  console.error('ERROR: ELEVENLABS_API_KEY not found');
  process.exit(1);
}

const publicAudioDir = path.join(process.cwd(), 'public', 'assets', 'audio');
const archiveAudioDir = path.join(process.cwd(), 'assets', 'audio');
fs.mkdirSync(publicAudioDir, { recursive: true });
fs.mkdirSync(archiveAudioDir, { recursive: true });

async function saveBoth(name, buf) {
  fs.writeFileSync(path.join(publicAudioDir, name), buf);
  fs.writeFileSync(path.join(archiveAudioDir, name), buf);
  console.log(`OK ${name} (${(buf.length / 1024).toFixed(1)} KB)`);
}

async function main() {
  // 1. Cute Oyen cat meow SFX
  const meowPath = path.join(publicAudioDir, 'sfx-meow.mp3');
  if (!fs.existsSync(meowPath) || fs.statSync(meowPath).size <= 1024) {
    const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: 'Cute playful cartoon orange cat short happy meow sound effect for a cozy video game',
        duration_seconds: 0.7,
        loop: false,
        prompt_influence: 0.5,
        model_id: 'eleven_text_to_sound_v2',
      }),
    });
    if (!res.ok) throw new Error(`Meow HTTP ${res.status}: ${await res.text()}`);
    await saveBoth('sfx-meow.mp3', Buffer.from(await res.arrayBuffer()));
  } else {
    console.log('SKIP sfx-meow.mp3');
  }

  // 2. VIP Order completed Malaysian voice callout
  const tipPath = path.join(publicAudioDir, 'voice-tip.mp3');
  if (!fs.existsSync(tipPath) || fs.statSync(tipPath).size <= 1024) {
    const res = await fetch('https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb', {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: 'Terima kasih! Tip besar!',
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.3,
          similarity_boost: 0.75,
          style: 0.85,
          use_speaker_boost: true,
        },
      }),
    });
    if (!res.ok) throw new Error(`Tip voice HTTP ${res.status}: ${await res.text()}`);
    await saveBoth('voice-tip.mp3', Buffer.from(await res.arrayBuffer()));
  } else {
    console.log('SKIP voice-tip.mp3');
  }
}

main().catch((err) => {
  console.error('FAILED:', err.message);
  process.exit(1);
});
