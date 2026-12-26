const http=require('http'),fs=require('fs');
const P=new Map(),R={};let n=0;
const DMG=[25,100,16,14,80,12],PRICE={hp:200,ammo:150,nade:300,smg:600,shot:900,sniper:1500,ally:500,foe:0};
const send=(p,m)=>p.res&&p.res.write('data:'+JSON.stringify(m)+'\n\n');
const all=(r,m,x)=>P.forEach((p,id)=>id!==x&&p.room===r&&send(p,m));
const newId=()=>String(++n)+Math.random().toString(36).slice(2,8);
const pub=(id,p)=>({id,team:p.team,name:p.name,owner:p.owner});
function add(id,p){P.set(id,p);all(p.room,{t:'new',...pub(id,p)},p.owner?undefined:id)}
function drop(id){const p=P.get(id);if(!p)return;P.delete(id);all(p.room,{t:'bye',id});P.forEach((q,i)=>q.owner===id&&drop(i));if(![...P.values()].some(q=>q.room===p.room))delete R[p.room]}
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/join'){
  const id=newId(),room=(u.searchParams.get('room')||'chung').slice(0,12).toUpperCase();
  const score=(R[room]=R[room]||[0,0]),c=[0,0],mates=[...P].filter(([,q])=>q.room===room);mates.forEach(([,q])=>q.owner||c[q.team]++);
  const p={res,room,team:c[0]<=c[1]?0:1,name:(u.searchParams.get('name')||'Lính').slice(0,12),hp:100,money:800};
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});
  send(p,{t:'hi',id,team:p.team,score,money:p.money,room,peers:mates.map(([i,q])=>pub(i,q))});
  add(id,p);req.on('close',()=>drop(id));
 }else if(u.pathname==='/ice'){
  const e=process.env,l=[{urls:'stun:stun.l.google.com:19302'}];
  if(e.TURN_URL)l.push({urls:e.TURN_URL.split(','),username:e.TURN_USER,credential:e.TURN_PASS});
  res.end(JSON.stringify(l));
 }else if(u.pathname==='/msg'&&req.method==='POST'){
  let b='';req.on('data',d=>{b+=d;if(b.length>50000)req.destroy()});
  req.on('end',()=>{try{
   const m=JSON.parse(b),me=P.get(m.id);if(!me)return res.end();
   const aid=m.as&&P.get(m.as)?.owner===m.id?m.as:m.id,p=P.get(aid);
   if(m.t==='pos')all(me.room,{t:'pos',id:aid,d:m.d},m.id);
   if(m.t==='shot'||m.t==='nade')all(me.room,{t:m.t,d:m.d,g:m.g},m.id);
   if(m.t==='rtc'&&P.get(m.to)?.room===me.room)send(P.get(m.to),{t:'rtc',from:m.id,sdp:m.sdp});
   if(m.t==='buy'&&PRICE[m.item]!==undefined&&me.money>=PRICE[m.item]&&me.hp>0){
    const bot=m.item==='ally'||m.item==='foe';
    if(!bot||[...P.values()].filter(q=>q.owner===m.id).length<6){
     me.money-=PRICE[m.item];if(m.item==='hp')me.hp=100;
     if(bot){const team=m.item==='ally'?me.team:1-me.team;add(newId(),{room:me.room,team,name:'Bot',hp:100,money:0,owner:m.id})}
     send(me,{t:'bought',item:m.item,money:me.money,hp:me.hp});
    }
   }
   if(m.t==='hit'){
    const q=P.get(m.to);
    if(q&&q.room===p.room&&q.team!==p.team&&q.hp>0&&p.hp>0){
     q.hp-=DMG[m.gun]||0;
     if(q.hp<=0){
      const s=R[p.room];s[p.team]++;
      const boss=p.owner?P.get(p.owner):p;
      if(boss&&boss.team===p.team){boss.money+=300;send(boss,{t:'money',money:boss.money})}
      all(p.room,{t:'dead',id:m.to,by:p.name,name:q.name,score:s});
      setTimeout(()=>{q.hp=100;all(q.room,{t:'alive',id:m.to})},4000);
     }else send(q,{t:'hp',hp:q.hp});
    }
   }
  }catch(e){}res.end()});
 }else if(/^\/(soldier|m16|tree|hut)\.glb$/.test(u.pathname)){
  res.writeHead(200,{'Content-Type':'model/gltf-binary','Cache-Control':'max-age=3600'});
  fs.createReadStream(__dirname+u.pathname).on('error',()=>res.end()).pipe(res);
 }else if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});fs.createReadStream(__dirname+'/index.html').pipe(res)}
 else{res.writeHead(404);res.end()}
}).listen(process.env.PORT||3000,()=>console.log('OK'));
setInterval(()=>P.forEach(p=>p.res&&p.res.write(':\n\n')),15000);
