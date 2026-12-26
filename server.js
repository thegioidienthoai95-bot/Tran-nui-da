const http=require('http'),fs=require('fs');
const P=new Map();let n=0,score=[0,0];
const send=(p,m)=>p.res.write('data:'+JSON.stringify(m)+'\n\n');
const all=(m,x)=>P.forEach((p,id)=>id!==x&&send(p,m));
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/join'){
  const id=String(++n)+Math.random().toString(36).slice(2,8);
  const c=[0,0];P.forEach(p=>c[p.team]++);
  const p={res,team:c[0]<=c[1]?0:1,name:(u.searchParams.get('name')||'Lính').slice(0,12),hp:100};
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});
  send(p,{t:'hi',id,team:p.team,score,peers:[...P].map(([i,q])=>({id:i,team:q.team,name:q.name}))});
  P.set(id,p);all({t:'new',id,team:p.team,name:p.name},id);
  req.on('close',()=>{P.delete(id);all({t:'bye',id})});
 }else if(/^\/(soldier|m16|tree|hut)\.glb$/.test(u.pathname)){res.writeHead(200,{'Content-Type':'model/gltf-binary','Cache-Control':'max-age=3600'});fs.createReadStream(__dirname+u.pathname).on('error',()=>res.end()).pipe(res)
 }else if(u.pathname==='/msg'&&req.method==='POST'){
  let b='';req.on('data',d=>{b+=d;if(b.length>50000)req.destroy()});
  req.on('end',()=>{
   try{
    const m=JSON.parse(b),p=P.get(m.id);
    if(p){
     if(m.t==='pos')all({t:'pos',id:m.id,d:m.d},m.id);
     if(m.t==='rtc'&&P.has(m.to))send(P.get(m.to),{t:'rtc',from:m.id,sdp:m.sdp});
     if(m.t==='hit'){
      const q=P.get(m.to);
      if(q&&q.team!==p.team&&q.hp>0&&p.hp>0){
       q.hp-=m.gun===1?100:25;
       if(q.hp<=0){score[p.team]++;all({t:'dead',id:m.to,by:p.name,name:q.name,score});setTimeout(()=>{q.hp=100;all({t:'alive',id:m.to})},4000)}
       else send(q,{t:'hp',hp:q.hp});
      }
     }
    }
   }catch(e){}
   res.end();
  });
 }else if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(__dirname+'/index.html').pipe(res)}
 else{res.writeHead(404);res.end()}
}).listen(process.env.PORT||3000,()=>console.log('OK'));
setInterval(()=>P.forEach(p=>p.res.write(':\n\n')),15000);
