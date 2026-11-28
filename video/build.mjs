// Joins frames + narration into the demo video: each frame gets a slow zoom and soft fades,
// timed to its voice clip. Usage: node video/build.mjs   (needs ffmpeg/ffprobe)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

// winget installs ffmpeg here; the PATH update only applies to new shells.
const WINGET = join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin');
const bin = (n) => (existsSync(join(WINGET, `${n}.exe`)) ? join(WINGET, `${n}.exe`) : n);
const FFMPEG = bin('ffmpeg');
const FFPROBE = bin('ffprobe');

const LEAD = 0.35; // silence before each line
const TAIL = 0.55; // silence after each line
const FPS = 30;

const scenes = JSON.parse(readFileSync('video/narration.json', 'utf8'));
mkdirSync('video/clips', { recursive: true });

const dur = (f) => Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

const list = [];
for (const s of scenes) {
  const audio = `video/audio/${s.id}.mp3`;
  const total = +(dur(audio) + LEAD + TAIL).toFixed(2);
  const frames = Math.round(total * FPS);
  const out = `video/clips/${s.id}.mp4`;
  const v =
    `scale=3840:-1,zoompan=z='1+0.035*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1920x1080:fps=${FPS},` +
    `fade=t=in:st=0:d=0.3,fade=t=out:st=${(total - 0.3).toFixed(2)}:d=0.3,format=yuv420p`;
  const a = `adelay=${LEAD * 1000}|${LEAD * 1000},apad,atrim=0:${total},aresample=48000`;
  execFileSync(FFMPEG, [
    '-y', '-v', 'error', '-loop', '1', '-i', `video/frames/${s.id}.png`, '-i', audio,
    '-filter_complex', `[0:v]${v}[v];[1:a]${a}[a]`, '-map', '[v]', '-map', '[a]',
    '-t', String(total), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-ac', '2', out,
  ]);
  list.push(`file '${s.id}.mp4'`);
  console.log(`${s.id}: ${total}s`);
}

writeFileSync('video/clips/list.txt', list.join('\n') + '\n');
execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', 'video/clips/list.txt', '-c', 'copy', '-movflags', '+faststart', 'video/headline-lab-demo.mp4']);
console.log(`\nvideo/headline-lab-demo.mp4: ${dur('video/headline-lab-demo.mp4').toFixed(1)}s`);
