// 유튜브 새 영상과 photos 폴더 목록을 data/ 에 저장합니다. GitHub Actions 가 자동으로 실행합니다.
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';

const FEED = 'https://www.youtube.com/feeds/videos.xml?channel_id=UCTaWWRsglw9GVdKMoa81hWg';
const KEEP = 60;
const VIDEOS = 'data/videos.json';
const unescape = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

await mkdir('data', { recursive: true });

const old = JSON.parse(await readFile(VIDEOS, 'utf8').catch(() => '[]'));
try {
  const res = await fetch(FEED);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const fresh = [...(await res.text()).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: e.match(/<yt:videoId>(.*?)</)[1],
    title: unescape(e.match(/<title>(.*?)</)[1]),
    published: e.match(/<published>(.*?)</)[1],
  }));
  if (!fresh.length) throw new Error('영상 목록이 비어 있음');
  const byId = new Map([...old, ...fresh].map(v => [v.id, v]));
  const all = [...byId.values()].sort((a, b) => b.published.localeCompare(a.published)).slice(0, KEEP);
  await writeFile(VIDEOS, JSON.stringify(all, null, 1) + '\n');
  console.log('영상', all.length, '개');
} catch (e) {
  // 유튜브가 잠시 응답하지 않아도 기존 목록으로 사이트는 그대로 유지
  console.warn('유튜브 목록을 새로 받지 못해 기존 목록을 씁니다:', e.message);
}

const photos = (await readdir('photos')).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort().reverse();
await writeFile('data/photos.json', JSON.stringify(photos, null, 1) + '\n');
console.log('사진', photos.length, '장');
