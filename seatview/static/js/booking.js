const $=id=>document.getElementById(id);
const CATS=Object.fromEntries(Object.entries(window.SEATVIEW_CATALOG).map(([key,value])=>[
 key,{n:value.name,ev:value.events,v:value.venue}
]));
const STANDS=['North','North-East','East','South-East','South','South-West','West','North-West'];
const COL={free:0x3ddc84,sel:0xffb703,locked:0xb06cff,booked:0x5a6072};
let cat='movie',deck='Lower',stand=null,sel=[],seats=[],seatView=null,use2d=false;
const me=Math.random().toString(36).slice(2),mem={};
const load=k=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):mem[k]}catch(e){return mem[k]}};
const save=(k,v)=>{mem[k]=v;try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const clientId=(()=>{let id=load('sv_client_id');if(!id){id=crypto.randomUUID?crypto.randomUUID():'demo-'+Math.random().toString(36).slice(2)+Date.now().toString(36);save('sv_client_id',id)}return id})();
let occupiedSeats=new Set();
async function api(url,options){const response=await fetch(url,options),data=await response.json();if(!response.ok)throw new Error(data.error||'The request could not be completed.');return data}
const showKey=()=>[cat,$('ev').value,$('date').value,$('time').value].join('|');
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const locks=()=>{const l=load('sv_locks')||{},now=Date.now();for(const k in l)if(l[k].exp<now)delete l[k];return l};
function status(id){const k=showKey();
 if(occupiedSeats.has(k+'#'+id)||hash(k+id)%100<20)return 'booked';
 const l=locks()[k+'#'+id];if(l&&l.owner!==me)return 'locked';
 return sel.some(s=>s.id===id)?'sel':'free'}

/* ---------- 3D ---------- */
let renderer,scene,camera,group,orbit={t:new THREE.Vector3(),th:0,ph:1,r:20},look={yaw:0,pitch:0},anim=null;
try{renderer=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2))}catch(e){use2d=true}
scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(60,1,.1,500);
scene.add(new THREE.HemisphereLight(0xffffff,0x333355,1));const dl=new THREE.DirectionalLight(0xffffff,.4);dl.position.set(5,10,7);scene.add(dl);
const BOX=new THREE.BoxGeometry(1,1,1);
const mat=c=>new THREE.MeshLambertMaterial({color:c});
function box(w,h,d,c,x,y,z,ry){const m=new THREE.Mesh(BOX,mat(c));m.scale.set(w,h,d);m.position.set(x,y,z);m.rotation.y=ry||0;group.add(m);return m}
function label(text,x,y,z,s){const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');g.font='bold 34px sans-serif';g.textAlign='center';g.fillStyle='#fff';g.fillText(text,128,44);
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false}));sp.position.set(x,y,z);sp.scale.set(s*4,s,1);group.add(sp)}
function addSeat(id,x,y,z,price,type,target,ry,row){const s={id,x,y,z,price,type,target,row};seats.push(s);
 const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry||0;const m=mat(COL.free);
 const a=new THREE.Mesh(BOX,m);a.scale.set(.7,.18,.65);a.position.y=.35;const b=new THREE.Mesh(BOX,m);b.scale.set(.7,.6,.14);b.position.set(0,.7,.3);
 a.userData.seat=b.userData.seat=s;g.add(a,b);group.add(g);s.mat=m;s.obj=g}
function frame(th,ph,r,x,y,z){seatView=null;anim=null;orbit={t:new THREE.Vector3(x,y,z),th,ph,r};camera.fov=60;camera.updateProjectionMatrix()}
const L='ABCDEFGHIJ';
const BUILD={
 movie(){box(12,5,.2,0xdfe8ff,0,3.5,-7);label('SCREEN',0,6.7,-7,1);
  for(let r=0;r<10;r++){const y=r*.3,z=-2+r*1.2;box(12.6,.15,1.2,0x222a45,0,y,z);
   for(let c=0;c<10;c++)addSeat(L[r]+(c+1),(c-4.5)*1.05+(c>4?.6:-.6),y,z,r<3?150:r<7?220:320,r<3?'Front':r<7?'Classic':'Premium',[0,3.3,-7],0,L[r])}
  frame(0,.85,17,0,1,2)},
 bus(){const up=deck==='Upper',p=$('ev').selectedIndex?650:420;box(6,.2,15,0x2a3252,0,-.1,0);
  for(const x of[-3,3]){box(.15,1,15,0x44507c,x,.5,0);for(let z=-7;z<=7;z+=2.8)box(.15,2,.15,0x44507c,x,1.5,z)}
  box(6,1,.2,0x44507c,0,.5,-7.5);if(!up){box(1,.8,.8,0x111111,-1.7,.4,-6.4);label('DRIVER',-1.7,2,-6.4,.6)}label('FRONT',0,3,-7.5,.8);box(8,.1,60,0x151a26,0,-1,-20);
  for(let r=0;r<9;r++)[-2.1,-1.2,1.2,2.1].forEach((x,c)=>addSeat((up?'U':'L')+(r+1)+'ABCD'[c],x,0,-4.5+r*1.35,(c===0||c===3?p+40:p)+(up?60:0),c===0||c===3?'Window':'Aisle',[x*.3,1,-20],0,String(r+1)));
  frame(0,.65,14,0,0,.5)},
 train(){const p=$('ev').selectedIndex?850:720;box(6,.2,16,0x2a3252,0,-.1,0);
  for(const x of[-3,3]){box(.15,2.2,16,0x44507c,x,1.1,0);for(let z=-6;z<=6;z+=3)box(.08,.8,1.8,0x6485ad,x*.97,1.7,z)}
  box(6,.25,.2,0x64718f,0,2.3,-8);box(6,.25,.2,0x64718f,0,2.3,8);label('INTERCITY',0,3,-7.7,.7);
  for(let r=0;r<8;r++){const z=-5.5+r*1.55;box(5.4,.15,1,0x252b48,0,0,z);
   for(let c=0;c<4;c++){const x=[-2.1,-1.2,1.2,2.1][c];addSeat('C'+(r+1)+'ABCD'[c],x,0,z,c===0||c===3?p+80:p,c===0||c===3?'Window':'Aisle',[0,1,-7],0,'C'+(r+1))}}
  frame(0,.68,15,0,0,.5)},
 concert(){box(14,1.2,4,0x7b2ff7,0,.6,-9);box(14,5,.3,0x161033,0,3.5,-11);label('STAGE',0,6.7,-11,1.2);
  for(const x of[-6,6])box(1,2.4,1,0x111111,x,2.4,-9);box(.5,1.6,.5,0xffb703,0,2,-8.5);box(12,.2,.2,0xff4d8d,0,1.3,-6.9);
  for(let r=0;r<10;r++){const vip=r<3,y=r<6?r*.14:.7+(r-5)*.45,z=-4+r*1.3+(r>=6?.8:0);if(y)box(13,y,1.3,0x252b48,0,y/2,z);
   for(let c=0;c<12;c++)addSeat(L[r]+(c+1),(c-5.5)*1.02,y,z,vip?2500:r<6?1500:900,vip?'VIP':r<6?'Floor':'Balcony',[0,2,-9],0,L[r])}
  frame(0,.85,20,0,1,0)},
 stadium(){const g=new THREE.Mesh(new THREE.CircleGeometry(16,64),mat(0x2e8b47));g.rotation.x=-Math.PI/2;g.scale.y=.85;group.add(g);
  box(1.6,.06,6,0xd8c08a,0,.04,0);for(const z of[-2.7,2.7])for(let i=-1;i<2;i++)box(.08,.8,.08,0xffffff,i*.18,.4,z);
  for(let i=0;i<60;i++){const a=i/60*Math.PI*2;box(.25,.2,.25,0xffffff,Math.cos(a)*15,.1,Math.sin(a)*13)}
  for(const x of[-22,22])for(const z of[-19,19]){box(.3,10,.3,0x8890a8,x,5,z);box(2.4,1,.4,0xfff6c2,x,10,z)}
  STANDS.forEach((n,i)=>{const a=i/8*Math.PI*2,dx=Math.sin(a),dz=-Math.cos(a),ry=Math.atan2(dx,dz),px=Math.cos(a),pz=Math.sin(a);
   if(stand===null){[0x3b82f6,0x8b5cf6,0xec4899].forEach((c,l)=>{const d=18+l*2,m=box(10-0*l+l*1.6,1+l*.9,2,c,dx*d,(1+l*.9)/2,dz*d*.9,-ry);m.userData.stand=i});label(n,dx*21,5.5,dz*19,2)}
   else if(stand===i){let num=0;[['Lower',1200,4,10],['Middle',800,3,11],['Upper',500,3,11]].forEach(([lv,price,rows,per],li)=>{
     for(let r=0;r<rows;r++){const k=[0,4,7][li]+r,d=17.5+k*1.15+li*.8,y=.2+k*.5+li*.6;box(per*.95+.6,.2,1.15,[0x1e3a6e,0x3d2a6e,0x6e2a50][li],dx*d,y-.1,dz*d,-ry);
      for(let c=0;c<per;c++){const off=(c-(per-1)/2)*.9;addSeat(n.replace(/[a-z]/g,'').replace('-','')+'-'+lv[0]+(r+1)+'-'+(c+1),dx*d-dz*off,y,dz*d+dx*off,price,lv,[0,0,0],Math.atan2(dx,dz),lv[0]+(r+1))}}})}
   else{const m=box(11,1.5,4,0x2b3350,dx*20,.75,dz*18,-ry);m.userData.stand=i}});
  if(stand===null)frame(0,.8,46,0,0,0);else{const a=stand/8*Math.PI*2;frame(Math.atan2(Math.sin(a),-Math.cos(a)),.85,19,Math.sin(a)*23,3,-Math.cos(a)*23)}}};
function build(){if(group){scene.remove(group);group.traverse(o=>{if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}})}
 group=new THREE.Group();scene.add(group);seats=[];BUILD[cat]();paint();tools()}
function seeFrom(s){if(use2d||!renderer)return;seats.forEach(o=>o.obj.visible=o!==s);seatView=s;
 const eye=new THREE.Vector3(s.x,s.y+1.5,s.z),d=new THREE.Vector3(...s.target).sub(eye);
 look={yaw:Math.atan2(-d.x,-d.z),pitch:Math.atan2(d.y,Math.hypot(d.x,d.z))};camera.fov=70;camera.updateProjectionMatrix();
 anim={from:camera.position.clone(),to:eye,t:performance.now()};tools()}
function render(now){requestAnimationFrame(render);if(!renderer||use2d)return;
 const c=$('gl'),w=c.clientWidth,h=c.clientHeight;if(!w)return;if(c.width!==Math.floor(w*renderer.getPixelRatio())){renderer.setSize(w,h,false)}
 camera.aspect=w/h;camera.updateProjectionMatrix();
 if(seatView){const p=anim?Math.min(1,(now-anim.t)/900):1,e=p*p*(3-2*p);if(anim)camera.position.lerpVectors(anim.from,anim.to,e);camera.rotation.set(look.pitch,look.yaw,0,'YXZ')}
 else{const {t,th,ph,r}=orbit,k=Math.max(1,1.25/camera.aspect);camera.position.set(t.x+r*k*Math.sin(ph)*Math.sin(th),t.y+r*k*Math.cos(ph),t.z+r*k*Math.sin(ph)*Math.cos(th));camera.lookAt(t)}
 renderer.render(scene,camera)}
const pts=new Map();let moved=0,pinch=0;const cv=$('gl');
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===1)moved=0;pinch=0};
cv.onpointermove=e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];pts.set(e.pointerId,[e.clientX,e.clientY]);moved+=Math.abs(dx)+Math.abs(dy);
 if(pts.size===2){const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(pinch/d);pinch=d;moved=99;return}
 if(seatView){look.yaw+=dx*.004;look.pitch=Math.max(-1,Math.min(1,look.pitch+dy*.004))}else{orbit.th-=dx*.006;orbit.ph=Math.max(.15,Math.min(1.45,orbit.ph-dy*.006))}};
cv.onpointercancel=e=>pts.delete(e.pointerId);
cv.onpointerup=e=>{pts.delete(e.pointerId);if(moved>6||seatView)return;const b=cv.getBoundingClientRect(),ray=new THREE.Raycaster();
 ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:-(e.clientY-b.top)/b.height*2+1},camera);
 const hit=ray.intersectObjects(group.children,true).find(h=>h.object.isMesh);if(!hit)return;const u=hit.object.userData;
 if(u.seat)toggle(u.seat);else if(u.stand!==undefined){stand=u.stand;build()}};
function zoom(f){if(!seatView)orbit.r=Math.max(6,Math.min(70,orbit.r*f))}
cv.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.1:.9)},{passive:false});

/* ---------- UI ---------- */
function btn(t,fn,cls){const b=document.createElement('button');b.textContent=t;b.onclick=fn;if(cls)b.className=cls;return b}
function tip(t){$('tip').textContent=t}
function toggle(s){const st=status(s.id);if(st==='booked'||st==='locked')return tip('Seat '+s.id+' is '+st+'. Choose another.');
 const i=sel.findIndex(x=>x.id===s.id);if(i>=0)sel.splice(i,1);else{if(sel.length>=6)return tip('Maximum 6 seats per booking.');sel.push(s)}
 tip('Seat '+s.id+' · '+s.type+' · ₹'+s.price);paint();tools()}
function paint(){seats.forEach(s=>s.mat.color.setHex(COL[status(s.id)]));
 const total=sel.reduce((a,s)=>a+s.price,0),c=$('cart');c.textContent='';
 if(!sel.length)c.innerHTML='<p class="mute">No seats selected yet.</p>';
 sel.forEach(s=>{const d=document.createElement('div');d.className='row';d.innerHTML=`<span>${s.id} · ${s.type}</span><b>₹${s.price}</b>`;c.append(d)});
 if(sel.length)c.insertAdjacentHTML('beforeend',`<div class="row"><b>Total</b><b>₹${total}</b></div>`);
 $('book').disabled=!sel.length;$('clear').disabled=!sel.length;$('venue').textContent=CATS[cat].v+(cat==='stadium'&&stand!==null?' · '+STANDS[stand]:'');
 $('when').textContent=$('ev').value+' · '+$('date').value+', '+$('time').value;if(use2d)map2d()}
function map2d(){const m=$('map2d');m.textContent='';if(cat==='stadium'&&stand===null){STANDS.forEach((n,i)=>{const d=document.createElement('div'),b=btn(n+' stand',()=>{stand=i;build()});b.style.width='170px';d.append(b);m.append(d)});return}
 let row,d;seats.forEach(s=>{if(s.row!==row){row=s.row;d=document.createElement('div');m.append(d)}const b=btn(s.id.split('-').slice(1).join('-')||s.id,()=>toggle(s)),st=status(s.id);b.style.background='#'+COL[st].toString(16).padStart(6,'0');b.style.color='#000';b.setAttribute('aria-label',s.id+' '+st);d.append(b)})}
function tools(){const t=$('tools');t.textContent='';$('gl').hidden=use2d;$('map2d').hidden=!use2d;
 if(cat==='bus')['Lower','Upper'].forEach(d=>t.append(btn(d+' deck',()=>{deck=d;build()},deck===d?'on':'')));
 if(cat==='stadium'&&stand!==null)t.append(btn('← Stadium',()=>{stand=null;build()}));
 if(seatView)t.append(btn('Back to seat map',()=>build(),'on'));
 else if(!use2d&&sel.length){const s=sel[sel.length-1];if(seats.some(x=>x.id===s.id))t.append(btn('View from '+s.id,()=>seeFrom(seats.find(x=>x.id===s.id)),'on'))}
 if(renderer)t.append(btn(use2d?'3D view':'2D map',()=>{use2d=!use2d;build()}));
 if(seatView)tip('Drag to look around from seat '+seatView.id+'.');else if(cat==='stadium'&&stand===null)tip('Tap a stand to see its seats.');else if(!sel.length)tip('Drag to rotate, scroll or pinch to zoom, tap a green seat.')}
async function refreshOccupied(){const key=showKey();try{const data=await api('/api/bookings?show_key='+encodeURIComponent(key));if(key!==showKey())return;
 occupiedSeats=new Set(data.occupied_seats.map(id=>key+'#'+id));sel=sel.filter(s=>status(s.id)==='sel');paint();tools()
 }catch(error){tip('Could not refresh seat availability: '+error.message)}}
function reset(){sel=[];stand=null;deck='Lower';build();refreshOccupied()}
function setCat(c){cat=c;$('ev').innerHTML=CATS[c].ev.map(e=>`<option>${e}</option>`).join('');[...$('cats').children].forEach(b=>b.className=b.dataset.c===c?'on':'');reset()}
const days=[1,2,3].map(n=>new Date(Date.now()+n*864e5).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'}));
$('date').innerHTML=days.map(d=>`<option>${d}</option>`).join('');$('time').innerHTML=['11:00 AM','4:30 PM','8:00 PM'].map(d=>`<option>${d}</option>`).join('');
['ev','date','time'].forEach(i=>$(i).onchange=reset);
for(const c in CATS){const b=btn(CATS[c].n,()=>setCat(c));b.dataset.c=c;$('cats').append(b)}
$('legend').innerHTML=[['free','Available'],['sel','Selected'],['locked','Locked'],['booked','Booked']].map(([k,n])=>`<span><i style="background:#${COL[k].toString(16).padStart(6,'0')}"></i>${n}</span>`).join('');

/* ---------- booking ---------- */
let timer=null;
function release(){const l=locks();for(const k in l)if(l[k].owner===me)delete l[k];save('sv_locks',l)}
function close(){clearInterval(timer);$('modal').hidden=true;release();paint()}
function open(html,acts){$('box').innerHTML=html;const title=$('box').querySelector('h3');if(title){title.id='modal-title';$('modal').setAttribute('aria-labelledby','modal-title')}const d=document.createElement('div');d.className='acts';acts.forEach(a=>d.append(btn(...a)));$('box').append(d);$('modal').hidden=false;const first=d.querySelector('button');if(first)first.focus()}
$('book').onclick=()=>{const k=showKey();if(sel.some(s=>status(s.id)!=='sel')){sel=sel.filter(s=>status(s.id)==='sel');paint();return tip('Some seats were just taken. Check your selection.')}
 const l=locks(),exp=Date.now()+3e5;sel.forEach(s=>l[k+'#'+s.id]={owner:me,exp});save('sv_locks',l);
 const total=sel.reduce((a,s)=>a+s.price,0);
 open(`<h3>Payment (test)</h3><p>Seats: <b>${sel.map(s=>s.id).join(', ')}</b><br>Total: <b>₹${total}</b></p><p class="mute">Seats locked for <b id="left">5:00</b>. No card details needed.</p>`,
  [['Pay ₹'+total+' (success)',()=>pay(k,total),'pri'],['Simulate failure',()=>{close();tip('Payment failed. No booking made, seats released.')}],['Cancel',close]]);
 clearInterval(timer);timer=setInterval(()=>{const s=Math.max(0,Math.round((exp-Date.now())/1000));if($('left'))$('left').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(!s){close();tip('Lock expired. Please try again.')}},500)};
async function pay(k,total){if(sel.some(s=>status(s.id)!=='sel')){close();return tip('Those seats are no longer free. Nothing was charged.')}
 const payButton=$('box').querySelector('.acts button');if(payButton)payButton.disabled=true;
 try{const data=await api('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
  client_id:clientId,category:cat,event:$('ev').value,date:$('date').value,time:$('time').value,
  seats:sel.map(s=>({id:s.id,type:s.type,price:s.price}))
 })});const b=data.booking;b.when=b.date+', '+b.time;occupiedSeats=new Set([...occupiedSeats,...b.seats.map(id=>k+'#'+id)]);
 sel=[];close();open(`<h3>Booking confirmed</h3>${ticket(b)}`,[['Done',close,'pri']]);qr(b);tools()
 }catch(error){close();await refreshOccupied();tip(error.message)}}
const ticket=b=>`<div class="tk"><b>${escapeHtml(b.event)}</b><br>${escapeHtml(b.venue)} · ${escapeHtml(b.when||b.date+', '+b.time)}<br>Seats ${b.seats.map(escapeHtml).join(', ')} · ₹${escapeHtml(b.total)}<br><span class="mute">Ref ${escapeHtml(b.ref)}</span><div class="qr" id="q${escapeHtml(b.ref)}"></div></div>`;
function qr(b){const el=$('q'+b.ref);try{new QRCode(el,{text:b.ref+'|'+b.seats.join(','),width:120,height:120})}catch(e){el.remove()}}
async function mine(){try{const all=(await api('/api/bookings?client_id='+encodeURIComponent(clientId))).bookings;
 open('<h3>My tickets</h3>'+(all.length?all.map(ticket).join(''):'<p class="mute">No bookings yet.</p>'),[['Close',close,'pri']]);
 all.forEach(b=>{qr(b);$('q'+b.ref)?.parentNode.append(btn('Cancel ticket',async function(){if(this.textContent!=='Tap again to cancel'){this.textContent='Tap again to cancel';return}
  this.disabled=true;try{const response=await fetch('/api/bookings/'+encodeURIComponent(b.ref)+'?client_id='+encodeURIComponent(clientId),{method:'DELETE'});if(!response.ok)throw new Error('Could not cancel this ticket.');
   occupiedSeats.delete(b.key+'#'+b.seats[0]);await refreshOccupied();mine()
  }catch(error){this.disabled=false;tip(error.message)}}))})
 }catch(error){tip('Could not load tickets: '+error.message)}}
$('mineBtn').onclick=mine;
$('clear').onclick=()=>{sel=[];paint();tools()};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').hidden)close()});
addEventListener('storage',()=>{sel=sel.filter(s=>status(s.id)==='sel');paint();tools()});
setInterval(()=>{if($('modal').hidden)paint()},4000);
setCat('movie');requestAnimationFrame(render);
