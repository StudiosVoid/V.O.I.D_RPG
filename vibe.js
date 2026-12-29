/* Vibe: módulo independente. A fila vive no Supabase (vibe.sql); cada aparelho toca pelo player oficial, sincronizado. */
(()=>{if(typeof VZ==='undefined'||typeof MZ==='undefined')return;
const R=document.getElementById('vibe'),$v=i=>document.getElementById(i),txt=t=>esc(String(t??''));
let st=null,off=0,sala=null,ch=null,pl=null,plId=null,erro='',aberto=false,parou=0,metaId='',meu=Number(localStorage.getItem('vibe_vol')??80);
const msg=t=>{$v('vbmsg').textContent=t;if(t)toast(t)};
async function cmd(c,a={}){if(!VZ.sala)return msg('Entre na chamada primeiro.');const s=VZ.sala,t=Date.now(),{data,error}=await MZ.s.rpc('vibe_cmd',{p_mesa:String(VZ.mesa),p_sala:String(s),p_cmd:c,p_arg:a});
 if(s!==VZ.sala)return;if(error){erro=/vibe_cmd|schema cache/.test(error.message)?'Falta rodar o arquivo vibe.sql no Supabase.':error.message;if(c!=='estado')msg(erro);return draw()}
 erro='';st=data;off=data.agora-(t+Date.now())/2;sync();draw();return true}
/* ---- provedores ---- */
const libs={},lib=u=>libs[u]||(libs[u]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{delete libs[u];no()};document.head.append(s)}));
const apiYT=async()=>{if(window.YT?.Player)return;await lib('https://www.youtube.com/iframe_api');await espera(()=>window.YT?.Player,15000)};
function tipo(u){let x;try{x=new URL(u)}catch(e){return}const h=x.hostname.replace(/^(www|m|music)\./,'');
 if(h==='youtu.be'||h==='youtube.com'){const id=h==='youtu.be'?x.pathname.slice(1):x.searchParams.get('v')||x.pathname.match(/\/(shorts|live|embed)\/([\w-]{11})/)?.[2];return /^[\w-]{11}$/.test(id||'')?'yt':undefined}
 if(h==='soundcloud.com'||h==='on.soundcloud.com')return'sc';if(h==='open.spotify.com')return'spotify';if(/\.(mp3|ogg|oga|wav|m4a|aac|opus|flac)$/i.test(x.pathname))return'arq'}
const ytId=u=>{const x=new URL(u);return x.searchParams.get('v')||x.pathname.split('/').pop()};
const P={
 async arq(it,h){const a=new Audio(it.url);a.preload='auto';a.onended=h.fim;a.onerror=h.erro;return{play:()=>a.play().catch(()=>0),pause:()=>a.pause(),seek:t=>a.currentTime=t,time:()=>a.currentTime,dur:()=>a.duration||0,vol:v=>a.volume=v/100,on:()=>!a.paused,meta:()=>({titulo:it.titulo,artista:'Arquivo de áudio'}),fim(){a.pause();a.removeAttribute('src');a.load()}}},
 async yt(it,h){await apiYT();
  const d=document.createElement('div');$v('vbp').append(d);let y;await new Promise(ok=>y=new YT.Player(d,{width:'100%',height:200,videoId:ytId(it.url),playerVars:{playsinline:1,rel:0},events:{onReady:ok,onStateChange:e=>e.data===0&&h.fim(),onError:h.erro}}));
  return{play:()=>y.playVideo(),pause:()=>y.pauseVideo(),seek:t=>y.seekTo(t,true),time:()=>y.getCurrentTime()||0,dur:()=>y.getDuration()||0,vol:v=>{y.unMute();y.setVolume(v)},on:()=>[1,3].includes(y.getPlayerState()),meta:()=>{const m=y.getVideoData();return{titulo:m.title,artista:m.author,capa:`https://i.ytimg.com/vi/${m.video_id}/hqdefault.jpg`}},fim(){y.destroy()}}},
 async sc(it,h){await lib('https://w.soundcloud.com/player/api.js');const f=document.createElement('iframe');f.allow='autoplay';f.src='https://w.soundcloud.com/player/?visual=true&url='+encodeURIComponent(it.url);$v('vbp').append(f);
  const w=SC.Widget(f),E=SC.Widget.Events;let t=0,d=0,on=false,m={};await new Promise((ok,no)=>{w.bind(E.READY,ok);setTimeout(no,12000)});
  w.getDuration(x=>d=x/1000);w.getCurrentSound(s=>s&&(m={titulo:s.title,artista:s.user?.username,capa:s.artwork_url}));
  w.bind(E.PLAY_PROGRESS,e=>t=e.currentPosition/1000);w.bind(E.PLAY,()=>on=true);w.bind(E.PAUSE,()=>on=false);w.bind(E.FINISH,h.fim);w.bind(E.ERROR,h.erro);
  return{play:()=>w.play(),pause:()=>w.pause(),seek:x=>w.seekTo(x*1000),time:()=>t,dur:()=>d,vol:v=>w.setVolume(v),on:()=>on,meta:()=>m,fim(){f.remove()}}}};
/* ---- sincronização ---- */
const solta=()=>{try{pl?.fim()}catch(e){}pl=null;plId=null;$v('vbp').textContent='';$v('vbtoque').hidden=true};
async function sync(){const it=st?.atual;if(!VZ.sala||!it)return solta();
 if(plId!==it.id){solta();const id=plId=it.id;try{const p=await P[it.tipo](it,{fim:()=>cmd('fim',{id}),erro:()=>msg('Este item não pode ser tocado aqui (bloqueado pela plataforma ou indisponível). Use Skip.')});
   if(plId!==id)return p.fim();pl=p;parou=Date.now()}catch(e){if(plId===id){plId=null;msg('Não foi possível carregar o player. Tentando de novo.')}}return}
 if(!pl)return;const alvo=(st.pausado?st.pos:Date.now()+off-st.t0)/1000;pl.vol(VZ.deaf?0:Math.round(meu*st.vol/100));
 if(st.pausado){if(pl.on())pl.pause();$v('vbtoque').hidden=true}else if(alvo>=0){const d=pl.dur();if(d&&alvo>d+2)return cmd('fim',{id:it.id});
  if(!pl.on()){pl.seek(alvo);pl.play()}else{parou=Date.now();if(Math.abs(pl.time()-alvo)>2)pl.seek(alvo)}$v('vbtoque').hidden=Date.now()-parou<3000}
 const m=pl.meta();if(metaId!==it.id&&!it.dur&&m.titulo&&pl.dur()){metaId=it.id;cmd('meta',{...m,id:it.id,dur:pl.dur()})}}
/* ---- playlists ---- */
function lista(u){let x;try{x=new URL(u)}catch(e){return}const h=x.hostname.replace(/^(www|m|music)\./,'');
 if(h==='youtube.com'||h==='youtu.be'){const l=x.searchParams.get('list');return /^[\w-]{2,}$/.test(l||'')?{k:'yt',l,video:tipo(u)==='yt'}:undefined}
 if(h==='soundcloud.com'&&/^\/[^/]+\/sets\//.test(x.pathname))return{k:'sc'}}
const espera=(f,ms=10000)=>new Promise((ok,no)=>{const t=Date.now(),i=setInterval(()=>{const r=f();if(r){clearInterval(i);ok(r)}else if(Date.now()-t>ms){clearInterval(i);no(Error('tempo'))}},250)});
async function idsYT(cx,list){await apiYT();
 for(let t=0;t<2;t++){const d=document.createElement('div');cx.append(d);let y;
  try{await new Promise((ok,no)=>{y=new YT.Player(d,{width:320,height:200,playerVars:{listType:'playlist',list,playsinline:1},events:{onReady:ok}});setTimeout(()=>no(Error('tempo')),15000)});
   y.cuePlaylist({listType:'playlist',list});return await espera(()=>{const l=y.getPlaylist();return l?.length&&l},15000)
  }catch(e){if(t)throw e}finally{try{y?.destroy()}catch(e){}}}}
/* Chave da YouTube Data API v3. Sem ela, o player do YouTube só entrega até 200 vídeos por playlist. */
const YT_KEY='';
async function apiLista(list,key){const out=[];let pag='';
 do{const r=await fetch('https://www.googleapis.com/youtube/v3/playlistItems?'+new URLSearchParams({part:'snippet',maxResults:50,playlistId:list,key,pageToken:pag})),j=await r.json();
  if(!r.ok)throw Error(j.error?.message||'erro '+r.status);
  for(const{snippet:n}of j.items)if(!/^(Private|Deleted) video$/.test(n.title))out.push({url:'https://www.youtube.com/watch?v='+n.resourceId.videoId,tipo:'yt',titulo:n.title.slice(0,120)});
  pag=j.nextPageToken||'';msg(`Lendo a playlist… ${out.length} faixas`)}while(pag);
 return out}
async function faixas(u,L){if(L.k==='yt'&&YT_KEY)return apiLista(L.l,YT_KEY);
 const cx=document.createElement('div');cx.style.cssText='position:fixed;right:0;bottom:0;width:320px;height:200px;opacity:.01;pointer-events:none;z-index:-1';document.body.append(cx);
 try{if(L.k==='yt')return(await idsYT(cx,L.l)).map((id,i)=>({url:'https://www.youtube.com/watch?v='+id,tipo:'yt',titulo:'Faixa '+(i+1)+' da playlist'}));
  await lib('https://w.soundcloud.com/player/api.js');const f=document.createElement('iframe');f.src='https://w.soundcloud.com/player/?url='+encodeURIComponent(u);cx.append(f);const w=SC.Widget(f);
  await new Promise((ok,no)=>{w.bind(SC.Widget.Events.READY,ok);setTimeout(no,12000)});
  const l=await new Promise(ok=>w.getSounds(ok));
  return l.map((t,i)=>({url:t.permalink_url||'https://api.soundcloud.com/tracks/'+t.id,tipo:'sc',titulo:t.title||'Faixa '+(i+1)+' da playlist'}))
 }finally{cx.remove()}}
async function varios(l){const s=VZ.sala;let n=0;
 for(let i=0;i<l.length;i+=200){const lote=l.slice(i,i+200);if(s!==VZ.sala||!await cmd('play',{itens:lote,nome:VZ.nm()}))break;
  const a=st.add??0;n+=a;$v('vbmsg').textContent=`Adicionando ${n} de ${l.length}…`;if(a<lote.length)break}
 if(n)msg(n<l.length?`${n} de ${l.length} faixas adicionadas.`:`${n} faixas adicionadas.`)}
async function playlist(u,L){msg('Lendo a playlist…');let l;try{l=await faixas(u,L)}catch(e){}
 if(!l?.length)return msg('Não consegui ler a playlist. Confira se ela é pública ou não listada. Mixes automáticos podem não abrir.');await varios(l)}
/* ---- pedidos e comandos ---- */
const arruma=u=>u.replace(/^<|>$/g,'').replace(/^http:\/\//i,'https://').replace(/^(?=((www|m|music)\.)?(youtube\.com|youtu\.be|soundcloud\.com)\/)/i,'https://');
async function pedir(t){const us=t.split(/\s+|(?=https:\/\/)/).filter(Boolean).map(arruma);
 for(const u of us){const L=lista(u);
  if(L?.video&&us.length===1){modal(`<h2>Este link faz parte de uma playlist</h2><p><button class="b" id="vbtoda">Adicionar a playlist toda</button> <button class="b o" id="vbuma">Só este vídeo</button></p>`);
   document.getElementById('vbtoda').onclick=()=>{closeM();playlist(u,L)};document.getElementById('vbuma').onclick=()=>{closeM();um(u)};return}
  if(L)await playlist(u,L);else await um(u)}}
async function um(u){const k=tipo(u);
 if(k==='spotify'){let n='';try{n=(await(await fetch('https://open.spotify.com/oembed?url='+encodeURIComponent(u))).json()).title}catch(e){}
  return modal(`<h2>Spotify não permite transmitir</h2><p>As regras da plataforma impedem tocar a faixa para um grupo. Procure ${n?'“'+txt(n)+'”':'a música'} no YouTube ou SoundCloud e envie o link ao Vibe.</p><p><a class="b" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(n)}">Procurar no YouTube</a> <button class="b o" onclick="closeM()">Fechar</button></p>`)}
 if(!k||!u.startsWith('https://'))return msg('Link não compatível. Use YouTube, SoundCloud ou um arquivo de áudio em https.');
 if(await cmd('play',{url:u,tipo:k,titulo:decodeURIComponent(u.split('/').pop()).slice(0,120),nome:VZ.nm()}))msg('Adicionado à fila.')}
const pref=()=>st?.prefixo||'v!';
function texto(t){t=t.trim();if(!t.toLowerCase().startsWith(pref().toLowerCase()))return false;const[c,...r]=t.slice(pref().length).split(/\s+/),a=r.join(' '),k=(c||'').toLowerCase();
 if(k==='play'){a?pedir(a):cmd('resume')}else if(['stop','pause','resume','skip','clear'].includes(k))cmd(k);else if(k==='queue'){abrir(true);cmd('estado')}else msg('Comando desconhecido.');return true}
const ins=MZ.ins;MZ.ins=function(o){if(VZ.sala&&o?.texto&&texto(o.texto))return Promise.resolve();return ins.apply(this,arguments)};
/* ---- interface ---- */
const mmss=s=>`${s/60|0}:${String(s%60|0).padStart(2,'0')}`;
const item=(x,rm)=>`<div class="l"><div>${txt(x.titulo)}<br><small>pedido por ${txt(x.nome)}</small></div>${rm&&(MZ.gm()||x.por===MZ.u.id)?`<button data-v="remove" data-id="${txt(x.id)}" aria-label="Remover">✕</button>`:''}</div>`;
const put=(e,h)=>{if(e._h!==h)e.innerHTML=e._h=h};
function draw(){const it=st?.atual,gm=!!(VZ.sala&&MZ.gm());R.hidden=!VZ.sala||(!aberto&&!it);R.classList.toggle('mini',!aberto);
 $v('vbst').textContent=!st||erro||!st.ligado?'Desconectado'+(erro?': '+erro:''):it&&!st.pausado?'Tocando':'Online';
 $v('vbt').textContent=it?it.titulo:'Nada tocando';$v('vba').textContent=it?[it.artista,'pedido por '+it.nome].filter(Boolean).join(' · '):'';
 $v('vbcapa').style.backgroundImage=/^https:[^"'()\s]+$/.test(it?.capa||'')?`url("${it.capa}")`:'';
 const d=it?.dur||pl?.dur()||0,t=it?Math.max(0,(st.pausado?st.pos:Date.now()+off-st.t0)/1000):0;$v('vbpr').value=d?Math.min(1,t/d):0;$v('vbtm').textContent=it?mmss(t)+' / '+(d?mmss(d):'--:--'):'';
 $v('vbgm').hidden=!gm;if(st){put($v('vbq'),st.fila.map(x=>item(x,1)).join('')+(st.na_fila>st.fila.length?`<small>e mais ${st.na_fila-st.fila.length} faixas na fila</small>`:'')||'<small>A fila está vazia.</small>');put($v('vbh'),st.hist.map(x=>item(x)).join('')||'<small>Sem histórico.</small>');
  $v('vblig').textContent=st.ligado?'Desativar':'Ativar';if(document.activeElement!==$v('vbpre'))$v('vbpre').value=st.prefixo;if(document.activeElement!==$v('vbgeral'))$v('vbgeral').value=st.vol;$v('vbin').placeholder=`Link, playlist ou ${st.prefixo}play …`}}
function abrir(v){aberto=v;draw()}
const enviar=()=>{const i=$v('vbin'),t=i.value.trim();if(!t)return;i.value='';texto(t)||pedir(t)};
$v('vbin').onkeydown=e=>{if(e.key==='Enter')enviar()};
$v('vbvol').value=meu;$v('vbvol').oninput=e=>{meu=+e.target.value;localStorage.setItem('vibe_vol',meu);sync()};
$v('vbgeral').onchange=e=>cmd('vol',{v:+e.target.value});
function arquivo(){const i=document.createElement('input');i.type='file';i.accept='audio/*';i.multiple=true;i.onchange=async()=>{const s=VZ.sala,l=[];for(const f of[...i.files].slice(0,1000)){if(f.size>15e6){msg(f.name+': acima de 15 MB.');continue}
 msg('Enviando '+f.name+'…');const p=`${VZ.mesa}/vibe-${Date.now()}-${f.name.replace(/[^\w.]/g,'_')}`,b=MZ.s.storage.from('mesas'),{error}=await b.upload(p,f);if(error){msg('Envio recusado: '+error.message);continue}
 l.push({url:b.getPublicUrl(p).data.publicUrl,tipo:'arq',titulo:f.name.slice(0,120)})}if(s===VZ.sala&&l.length)await varios(l)};i.click()}
R.onclick=e=>{const b=e.target.closest('button[data-v]');if(!b)return;const v=b.dataset.v;
 if(v==='abrir'||v==='fechar')abrir(v==='abrir');else if(v==='ouvir'){pl?.play();parou=Date.now()}else if(v==='enviar')enviar();else if(v==='arquivo')arquivo();
 else if(v==='remove')cmd(v,{id:b.dataset.id});else if(v==='prefixo')cmd(v,{v:$v('vbpre').value});else if(v==='ligado')cmd(v,{v:!st?.ligado});else cmd(v)};
function fora(){solta();if(ch)MZ.s.removeChannel(ch);ch=null;sala=null;st=null;aberto=false;erro='';draw()}
const leave=VZ.leave;VZ.leave=(...a)=>{const r=leave(...a);fora();return r};
let n=0;setInterval(()=>{const bar=document.getElementById('vcbar');
 if(bar&&VZ.sala&&!bar.querySelector('.vbtab')){const b=document.createElement('button');b.type='button';b.className='chip vbtab';b.textContent='🎵 Música';b.onclick=()=>{abrir(true);cmd('estado')};bar.prepend(b)}
 if(!VZ.sala){if(sala)fora();return}
 if(sala!==VZ.sala){fora();sala=VZ.sala;ch=MZ.s.channel('vibe-'+sala).on('postgres_changes',{event:'*',schema:'public',table:'vibe',filter:'sala=eq.'+sala},()=>cmd('estado')).subscribe();n=0}
 if(n++%4===0)cmd('estado');else{sync();draw()}},1000);
addEventListener('online',()=>VZ.sala&&cmd('estado'));
})();
