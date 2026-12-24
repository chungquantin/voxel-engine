import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { readWav, type Told } from './voice.ts';
import { wav } from './mix.ts';
import { RATE } from './make.ts';

/** What is wrong with a take, or null. */
export function takeIssue(s: { rate: number; data: Float32Array }): 'short' | 'quiet' | 'loud' | null { let top = 0, hot = 0; for (const v of s.data) { const a = Math.abs(v); top = Math.max(top, a); if (a > 0.985) hot++; } return s.data.length < s.rate * 0.5 ? 'short' : top < 0.03 ? 'quiet' : hot > s.rate * 0.002 ? 'loud' : null; }
/** Cuts the silence and key clicks off both ends of a take, takes out rumble, and leaves a breath of room. */
export function trim(s: { rate: number; data: Float32Array }): Float32Array {
  const x = Float32Array.from(s.data), k = Math.exp((-2 * Math.PI * 70) / s.rate); let px = 0, py = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; py = k * (py + v - px); px = v; x[i] = py; }
  const hop = Math.round(s.rate * 0.01), e: number[] = []; for (let i = 0; i + hop <= x.length; i += hop) { let p = 0; for (let j = i; j < i + hop; j++) p += x[j] ** 2; e.push(Math.sqrt(p / hop)); }
  const top = Math.max(...e), room = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.1)] ?? 0, floor = Math.max(top * 0.04, Math.min(room * 2.5, top * 0.12)), on = (i: number) => { for (let j = i; j < i + 6; j++) if (!(e[j] > floor)) return false; return true; };
  let a = 0, z = e.length - 1; while (a < e.length && !on(a)) a++; while (z > a && !on(z - 5)) z--; if (a >= e.length) return x; const from = Math.max(0, (a - 5) * hop), to = Math.min(x.length, (z + 9) * hop), out = x.slice(from, to), soft = Math.min(out.length / 2, Math.round(s.rate * 0.012)); for (let i = 0; i < soft; i++) { out[i] *= i / soft; out[out.length - 1 - i] *= i / soft; } return out;
}

const PAGE = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Phòng thu</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;grid-template-rows:auto 1fr auto;background:#14182b;color:#f3f1ea;font:16px/1.5 ui-rounded,system-ui,sans-serif}header,footer{padding:18px 28px;display:flex;gap:16px;align-items:center;justify-content:space-between;color:#a9afc6}
main{display:grid;place-content:center;justify-items:center;gap:26px;padding:0 24px;text-align:center}#line{max-width:22em;font-size:clamp(26px,4.2vw,44px);line-height:1.35;font-weight:700;text-wrap:balance}#say{min-height:3em;color:#a9afc6;max-width:34em;white-space:pre-line}#say.bad{color:#ffb35c}
button{font:inherit;font-weight:700;border:0;border-radius:14px;padding:13px 22px;background:#2a3150;color:inherit;cursor:pointer}button:disabled{opacity:.35;cursor:default}button:focus-visible{outline:3px solid #ffcc3d;outline-offset:3px}#rec{background:#e0533f;min-width:9em}#rec.on{background:#fff;color:#14182b}.row{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
#meter{width:min(360px,70vw);height:10px;border-radius:5px;background:#2a3150;overflow:hidden}#meter i{display:block;height:100%;width:0;background:#74cf8c}#dots{display:flex;gap:7px;flex-wrap:wrap}#dots button{width:26px;height:26px;padding:0;border-radius:8px;font-size:12px;color:#a9afc6}#dots .done{background:#3d8a57;color:#fff}#dots .here{box-shadow:0 0 0 2px #ffcc3d}kbd{background:#2a3150;border-radius:6px;padding:1px 8px}
</style><header><b>Phòng thu</b><span id="count"></span></header><main><div id="line"></div><div id="meter"><i></i></div><div class="row"><button id="back">Câu trước</button><button id="rec">Thu</button><button id="play">Nghe lại</button><button id="next">Câu sau</button></div><div id="say" role="status"></div></main>
<footer><div id="dots"></div><span><kbd>Cách</kbd> thu / dừng &nbsp; <kbd>N</kbd> nghe &nbsp; <kbd>←</kbd> <kbd>→</kbd> đổi câu</span></footer><script>
const $=(i)=>document.getElementById(i);let L=[],at=0,ctx,node,on=false,busy=false,parts=[],size=0,player=new Audio();
const tell=(t,bad)=>{$('say').textContent=t;$('say').className=bad?'bad':''};
function show(t,bad){const l=L[at];$('line').textContent=l.text;$('play').disabled=!l.done||on;$('back').disabled=at==0||on;$('next').disabled=at==L.length-1||on;$('rec').textContent=on?'Dừng':l.done?'Thu lại':'Thu';$('rec').className=on?'on':'';const n=L.filter(x=>x.done).length;$('count').textContent=n+' / '+L.length+' câu đã thu';
 $('dots').replaceChildren(...L.map((x,i)=>{const b=document.createElement('button');b.textContent=i+1;b.className=(x.done?'done ':'')+(i==at?'here':'');b.disabled=on;b.onclick=()=>go(i);b.setAttribute('aria-label','Câu '+(i+1)+(x.done?', đã thu':''));return b}));
 tell(t??(n==L.length?'Đủ cả rồi! Quay lại Claude và nhắn "xong".':l.done?'Câu này đã thu. Nghe lại, hoặc sang câu sau.':'Bấm Thu, đợi một nhịp rồi nói như đang kể cho bạn nghe.'),bad)}
function go(i,t){if(on||busy)return;player.pause();at=Math.max(0,Math.min(L.length-1,i));show(t)}
async function mic(){if(ctx){await ctx.resume();return}const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:true,channelCount:1}});ctx=new AudioContext();
 const code='registerProcessor("tape",class extends AudioWorkletProcessor{process(i){if(i[0][0])this.port.postMessage(i[0][0].slice());return true}})';await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));node=new AudioWorkletNode(ctx,'tape');node.port.onmessage=({data})=>{let m=0;for(const v of data)m=Math.max(m,Math.abs(v));const b=$('meter').firstChild,w=Math.max(m*100,(parseFloat(b.style.width)||0)*.93);b.style.width=Math.min(100,w)+'%';b.style.background=w>97?'#e0533f':'#74cf8c';if(on){parts.push(data);size+=data.length;if(size>ctx.sampleRate*60)stop()}};ctx.createMediaStreamSource(s).connect(node);const mute=ctx.createGain();mute.gain.value=0;node.connect(mute).connect(ctx.destination)}
async function start(){busy=true;player.pause();try{await mic()}catch(e){busy=false;show('Trình duyệt chưa cho dùng micro. Bấm biểu tượng micro trên thanh địa chỉ, chọn Cho phép, rồi thử lại.',true);return}parts=[];size=0;on=true;busy=false;show('Đang thu…')}
async function stop(){if(!on)return;on=false;busy=true;const pcm=new Float32Array(size);let k=0;for(const p of parts){pcm.set(p,k);k+=p.length}show('Đang lưu…');
 try{const r=await fetch('/take/'+L[at].name,{method:'POST',headers:{'content-type':'application/octet-stream','x-rate':ctx.sampleRate},body:pcm.buffer}),d=await r.json();busy=false;if(d.issue){show({short:'Ngắn quá, chưa kịp nghe gì. Thu lại nhé.',quiet:'Nhỏ quá. Lại gần micro hơn rồi thu lại.',loud:'To quá nên bị rè. Lùi ra một chút rồi thu lại.'}[d.issue]||'Chưa lưu được. Thu lại nhé.',true);return}L[at].done=true;const left=L.findIndex(x=>!x.done);show(left<0?undefined:'Đã lưu, dài '+d.seconds.toFixed(1)+' giây. Nghe lại, hoặc sang câu sau.')}catch{busy=false;show('Không lưu được, trang thu đã tắt. Nhắn Claude mở lại.',true)}}
const play=()=>{if(L[at].done&&!on&&!busy){player.src='/take/'+L[at].name+'?'+Date.now();player.play()}},flip=()=>{if(!busy)on?stop():start()};
$('rec').onclick=flip;$('play').onclick=play;$('back').onclick=()=>go(at-1);$('next').onclick=()=>go(at+1);
addEventListener('keydown',(e)=>{if(e.repeat||e.metaKey||e.ctrlKey)return;const f={' ':flip,n:play,N:play,ArrowLeft:()=>go(at-1),ArrowRight:()=>go(at+1)}[e.key];if(f){e.preventDefault();f()}});
fetch('/lines').then(r=>r.json()).then(d=>{L=d;at=Math.max(0,L.findIndex(x=>!x.done));show()});
</script></html>`;

/** A page for recording the lines of a film, one .wav each into `dir`. It answers this computer only. */
export function booth(lines: Told[], dir: string, port = 5196): Server {
  const file = (n: string) => join(dir, `${n}.wav`), plain = (t: string) => t.replace(/\{[^}]*\}/g, ''), hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
  return createServer((q, r) => {
    const send = (code: number, type: string, body: string | Uint8Array) => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); r.end(body); }, json = (v: unknown, code = 200) => send(code, 'application/json', JSON.stringify(v)), path = (q.url ?? '/').split('?')[0], name = path.startsWith('/take/') ? path.slice(6) : null;
    // Other web pages must not be able to write here.
    if (!hosts.includes(q.headers.host ?? '') || (q.headers.origin && !hosts.includes(q.headers.origin.replace('http://', '')))) return json({ issue: 'refused' }, 403);
    if (path === '/') return send(200, 'text/html; charset=utf-8', PAGE); if (path === '/lines') return json(lines.map((l) => ({ name: l.name, text: plain(l.text), done: existsSync(file(l.name)) }))); if (name === null || !lines.some((l) => l.name === name)) return json({ issue: 'unknown' }, 404);
    if (q.method === 'GET') return existsSync(file(name)) ? send(200, 'audio/wav', readFileSync(file(name))) : json({ issue: 'unknown' }, 404); if (q.method !== 'POST') return json({ issue: 'refused' }, 405);
    const rate = Number(q.headers['x-rate']), got: Buffer[] = []; let size = 0; q.on('data', (b: Buffer) => { size += b.length; if (size > 60e6) q.destroy(); else got.push(b); }); q.on('end', () => {
      if (!(rate >= 8000 && rate <= 192000) || size % 4) return json({ issue: 'broken' }, 400); const b = Buffer.concat(got), raw = { rate, data: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }, issue = takeIssue(raw); if (issue) return json({ issue });
      const cut = trim(raw), n = Math.floor((cut.length / rate) * RATE), out = new Float32Array(n); for (let i = 0; i < n; i++) { const u = (i * rate) / RATE, k = Math.floor(u); out[i] = cut[k] + ((cut[k + 1] ?? 0) - cut[k]) * (u - k); }
      // Written beside the old take first, so a failure never costs a good one.
      mkdirSync(dir, { recursive: true }); const tmp = `${file(name)}.new`; writeFileSync(tmp, wav([out, out])); try { readWav(tmp); renameSync(tmp, file(name)); } catch { rmSync(tmp, { force: true }); return json({ issue: 'broken' }, 500); } json({ seconds: n / RATE });
    });
  }).listen(port, '127.0.0.1');
}
