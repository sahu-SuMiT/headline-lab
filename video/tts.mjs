// Generates one narration clip per scene with ElevenLabs (key read from .env, never printed).
// Usage: node video/tts.mjs [sceneId ...]   (no ids = all scenes; existing clips are skipped)
import 'dotenv/config';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const KEY = process.env.ELEVENLABS_API_KEY;
const VOICE = process.env.ELEVENLABS_VOICE || 'cjVigY5qzO86Huf0OWal'; // Eric: smooth, trustworthy
if (!KEY) throw new Error('ELEVENLABS_API_KEY missing in .env');

const scenes = JSON.parse(readFileSync('video/narration.json', 'utf8'));
const only = process.argv.slice(2);
mkdirSync('video/audio', { recursive: true });

for (const [i, s] of scenes.entries()) {
  const out = `video/audio/${s.id}.mp3`;
  if (only.length ? !only.includes(s.id) : existsSync(out)) continue;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      text: s.text,
      model_id: 'eleven_multilingual_v2',
      previous_text: scenes[i - 1]?.text, // keeps tone consistent across clips
      next_text: scenes[i + 1]?.text,
      voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.15, use_speaker_boost: true },
    }),
  });
  if (!r.ok) throw new Error(`${s.id}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  console.log(`${s.id}: ok (${s.text.length} chars)`);
}
