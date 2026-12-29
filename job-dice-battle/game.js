// ジョブ別サイコロバトルのルール本体。画面なしでも動く。状態 g はただのJSON、乱数も g.seed から作る(オンライン同期用)。
const Game=(()=>{
const W=7,N=W*W,X=c=>c%W,Y=c=>c/W|0,at=(x,y)=>x<0||y<0||x>=W||y>=W?-1:y*W+x;
const ROCK=[at(3,1),at(1,3),at(5,3),at(3,5)],MID=at(3,3);
const START={2:[at(0,6),at(6,0)],3:[at(0,6),at(6,0),at(0,0)],4:[at(0,6),at(0,0),at(6,0),at(6,6)]};
const D4=[[0,-1],[1,0],[0,1],[-1,0]],DX=[[1,-1],[1,1],[-1,1],[-1,-1]],D8=[...D4,...DX];
const RING=[8,12];           // このラウンドから外側1列 / 2列がマグマになる
const SECOND=2;              // 後の番の人のHPボーナス(2人戦は+2、4人戦は順に0,+1,+2,+1)
// kind: near=まわり8マス  line=まっすぐ(岩で止まる)  circle=円形  slash=ななめ  dash=突進  snipe=8方向どこまでも  warp=ワープ+まわり  poison=毒
// many: 3〜4人戦のHP補正。cd: 使ったあと待つ番の数
const JOBS={
 knight:{name:'ナイト',dice:[2,4,6],hp:23,many:1,atk:{n:'ぶんまわし',kind:'near',dmg:6},skl:{n:'とっしん',kind:'dash',len:3,dmg:3,cd:2}},
 archer:{name:'アーチャー',dice:[1,2,3,4],hp:24,many:4,atk:{n:'十字うち',kind:'line',len:4,dmg:5},skl:{n:'つらぬき矢',kind:'snipe',dmg:6,cd:2}},
 mage:{name:'まほうつかい',dice:[1,2,3],hp:24,many:-4,atk:{n:'まるい爆発',kind:'circle',dmg:6},skl:{n:'いんせき',kind:'meteor',len:5,dmg:6,cd:3}},
 ninja:{name:'ニンジャ',dice:[1,3,5],hp:26,many:6,atk:{n:'ななめ斬り',kind:'slash',len:2,dmg:5},skl:{n:'かげとび',kind:'warp',dmg:6,cd:3}},
 poison:{name:'どくつかい',dice:[2,3,4],hp:20,many:1,atk:{n:'毒ビン',kind:'poison',len:3,size:0,dmg:5,turns:2},skl:{n:'毒のきり',kind:'poison',len:4,size:1,dmg:3,turns:3,cd:3}},
 gambler:{name:'ギャンブラー',dice:[1,6],hp:27,many:-2,atk:{n:'コインなげ',kind:'line',len:2,dmg:[2,4,6,8]},skl:{n:'大あたり!',kind:'heal',heal:6,cd:3}}
};
const TICK=3,HEART=4,WALL=2;  // 毒・マグマのダメージ、ハートの回復、突進で壁にぶつけた追加ダメージ
const PATCH={
 hp:{n:'HP +2',f:p=>p.hpUp+=2},
 cd:{n:'スキルの待ち時間 -1',f:p=>p.cdDown++,ok:p=>p.cdDown<1},
 low:{n:'サイコロの一番小さい目 +1',f:p=>p.low++,ok:p=>p.low<1},
 heart:{n:'ハートの回復 +3',f:p=>p.heart+=3,ok:p=>p.heart<3},
 ward:{n:'毒とマグマを2回むこうにする',f:p=>p.ward+=2,ok:p=>p.ward<2}
};
const noPatch=()=>({hpUp:0,cdDown:0,low:0,heart:0,ward:0,log:[]});
const rnd=(g,n)=>{let t=g.seed=(g.seed+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)%n};
function dice(job,patch){const d=[...JOBS[job].dice];if(patch&&patch.low)d[0]++;return d}
// seats:[{job,patch}]、first=最初に動く席
function create(seats,seed,first=0){
 const n=seats.length,g={n,seed:seed|0,round:1,turn:first,first,phase:'roll',die:0,heart:false,tiles:[],over:false,win:null,
  p:seats.map((s,i)=>{const patch=s.patch||noPatch(),late=(i-first+n)%n,hp=JOBS[s.job].hp+(n>2?JOBS[s.job].many||0:0)+patch.hpUp+(n===2?late*SECOND:[0,1,2,1][late]);
   return {job:s.job,patch,at:START[n][i],hp,max:hp,cd:0,ward:patch.ward,moved:0,out:0}})};
 return g;
}
const alive=g=>g.p.map((_,i)=>i).filter(i=>g.p[i].hp>0);
const who=(g,c)=>g.p.findIndex(p=>p.hp>0&&p.at===c);
const lava=(c,r)=>{const e=Math.min(X(c),Y(c),W-1-X(c),W-1-Y(c));return r>=RING[1]?e<2:r>=RING[0]?e<1:false};
const poisoned=(g,c,s)=>g.tiles.some(t=>t.c===c&&t.by!==s);
function roll(g){const p=g.p[g.turn],d=dice(p.job,p.patch);g.die=d[rnd(g,d.length)];g.phase='move';g.from=p.at;return g.die}
// 歩けるマス → {マス:道のり}
function reach(g,s,d,from=g.p[s].at){
 const R={[from]:[from]};let q=[from];
 for(let k=0;k<d;k++){const nx=[];for(const c of q)for(const [dx,dy] of D4){const e=at(X(c)+dx,Y(c)+dy);if(e<0||R[e]||ROCK.includes(e))continue;const w=who(g,e);if(w>=0&&w!==s)continue;R[e]=[...R[c],e];nx.push(e)}q=nx}
 return R;
}
const AREA={},area=(c,size)=>AREA[c+N*size]||=(size?[[0,0],...D8]:[[0,0],...D4]).map(([dx,dy])=>at(X(c)+dx,Y(c)+dy)).filter(e=>e>=0&&!ROCK.includes(e));
// c にいる席 s が a を使うときの選びかた: [{t:タップするマス, cells:当たるマス, to:移動先}]
const FIX={};             // 相手の位置で変わらない攻撃範囲は一度だけ計算する
function aims(g,s,a,c=g.p[s].at){
 if(['near','circle','snipe','meteor','poison'].includes(a.kind))return FIX[[a.kind,a.len,a.size,c]]||=aims0(g,s,a,c);
 return aims0(g,s,a,c);
}
function aims0(g,s,a,c){
 const o=[],foe=e=>{const w=who(g,e);return w>=0&&w!==s};
 if(a.kind==='near')o.push({t:c,cells:area(c,1).filter(e=>e!==c)});
 if(a.kind==='circle'){const cells=[];for(let e=0;e<N;e++){const d=(X(e)-X(c))**2+(Y(e)-Y(c))**2;if(d>0&&d<=4&&!ROCK.includes(e))cells.push(e)}o.push({t:c,cells})}
 if(a.kind==='heal')o.push({t:c,cells:[c],self:1});
 const ray=(dirs,len,pierce)=>dirs.forEach(([dx,dy])=>{const cells=[];for(let k=1;k<=len;k++){const e=at(X(c)+dx*k,Y(c)+dy*k);if(e<0)break;if(ROCK.includes(e)){if(pierce)continue;break}cells.push(e);if(foe(e)&&!pierce)break}if(cells.length)o.push({t:cells[cells.length-1],cells})});
 if(a.kind==='line')ray(D4,a.len);if(a.kind==='slash')ray(DX,a.len);if(a.kind==='snipe')ray(D8,W,1);
 if(a.kind==='dash')D4.forEach(([dx,dy],i)=>{let to=c;for(let k=1;k<=a.len+1;k++){const e=at(X(c)+dx*k,Y(c)+dy*k);if(e<0||ROCK.includes(e))break;if(foe(e)){o.push({t:e,cells:[e],to,push:i});break}if(k>a.len)break;to=e}});
 if(a.kind==='meteor'||a.kind==='poison')for(let e=0;e<N;e++)if(!ROCK.includes(e)&&Math.abs(X(e)-X(c))+Math.abs(Y(e)-Y(c))<=a.len)o.push({t:e,cells:area(e,a.kind==='meteor'?0:a.size)});
 if(a.kind==='warp')for(let e=0;e<N;e++)if(!ROCK.includes(e)&&who(g,e)<0&&!lava(e,g.round))o.push({t:e,cells:area(e,1).filter(x=>x!==e),to:e});
 return o;
}
const hits=(g,s,o)=>o.self?[]:g.p.map((_,i)=>i).filter(i=>i!==s&&g.p[i].hp>0&&o.cells.includes(g.p[i].at));
function move(g,c){g.p[g.turn].at=c;g.phase='act'}
function back(g){g.p[g.turn].at=g.from;g.phase='move'}
const spec=(g,s,w)=>JOBS[g.p[s].job][w];
const ready=(g,s)=>g.p[s].cd===0;
function hurt(g,i,n,ev,why){const p=g.p[i];p.hp=Math.max(0,p.hp-n);ev.push({t:'hurt',i,n,why});if(!p.hp){p.out=g.round;ev.push({t:'out',i})}}
// w: 'atk' | 'skl' | null(なにもしない)、o: aims の1つ
function act(g,w,o){
 const s=g.turn,p=g.p[s],ev=[];
 if(w){const a=spec(g,s,w);if(w==='skl')p.cd=a.cd-Math.min(p.patch.cdDown,1)+1;
  const H=hits(g,s,o);
  if(o.to!=null){ev.push({t:'go',s,from:p.at,to:o.to,kind:a.kind});p.at=o.to}
  let dmg=a.dmg;if(Array.isArray(dmg)){dmg=dmg[rnd(g,dmg.length)];ev.push({t:'coin',n:dmg})}
  ev.push({t:'fx',s,kind:a.kind,cells:o.cells,at:o.t});
  if(a.heal){const h=Math.min(a.heal,p.max-p.hp);p.hp+=h;ev.push({t:'heal',i:s,n:h});}
  if(a.kind==='poison'){g.tiles=g.tiles.filter(t=>!o.cells.includes(t.c));o.cells.forEach(c=>g.tiles.push({c,by:s,left:a.turns}));ev.push({t:'tiles'})}
  H.forEach(i=>hurt(g,i,dmg,ev,'hit'));
  if(o.push!=null&&H.length&&g.p[H[0]].hp>0){const q=g.p[H[0]],[dx,dy]=D4[o.push],e=at(X(q.at)+dx,Y(q.at)+dy);if(e>=0&&!ROCK.includes(e)&&who(g,e)<0){ev.push({t:'go',s:H[0],from:q.at,to:e,kind:'push'});q.at=e}else hurt(g,H[0],WALL,ev,'wall')}
 }
 // 番の終わり: ハート、毒、マグマ
 if(p.hp>0){
  if(g.heart&&p.at===MID){const h=Math.min(HEART+p.patch.heart,p.max-p.hp);p.hp+=h;g.heart=false;ev.push({t:'heal',i:s,n:h,heart:1})}
  const bad=poisoned(g,p.at,s)?'poison':lava(p.at,g.round)?'lava':null;
  if(bad){if(p.ward){p.ward--;ev.push({t:'ward',i:s})}else hurt(g,s,TICK,ev,bad)}
 }
 if(p.cd)p.cd--;
 g.tiles.forEach(t=>{if(t.by===s&&!(w&&spec(g,s,w).kind==='poison'&&o.cells.includes(t.c)))t.left--});
 const k=g.tiles.length;g.tiles=g.tiles.filter(t=>t.left>0);if(k!==g.tiles.length)ev.push({t:'tiles'});
 const A=alive(g);
 if(A.length<=1){g.over=true;g.win=A.length?A[0]:s;g.phase='end';ev.push({t:'over',i:g.win});return ev}
 do{g.turn=(g.turn+1)%g.n;if(g.turn===g.first){g.round++;if(g.round%3===0&&!g.heart){g.heart=true;ev.push({t:'heart'})}if(RING.includes(g.round))ev.push({t:'lava'})}}while(g.p[g.turn].hp<=0);
 g.phase='roll';return ev;
}
// ---- コンピューター ----
const avg=d=>Array.isArray(d)?d.reduce((a,b)=>a+b)/d.length:d||0;
// 席 e が次の番に各マスへ出せるダメージの期待値
function threat(g,e){
 const T=Array(N).fill(0),p=g.p[e],J=JOBS[p.job],D=dice(p.job,p.patch);
 for(const d of D){const best=Array(N).fill(0);
  for(const c of Object.keys(reach(g,e,d)))for(const w of ['atk','skl']){if(w==='skl'&&p.cd)continue;const a=J[w];if(!a.dmg)continue;const v=avg(a.dmg)+(a.kind==='poison'?1.4:0);
   const cells=a.kind==='dash'?D4.flatMap(([dx,dy])=>{const r=[];for(let k=1;k<=a.len+1;k++){const x=at(X(+c)+dx*k,Y(+c)+dy*k);if(x<0||ROCK.includes(x))break;r.push(x)}return r}):aims(g,e,a,+c).flatMap(o=>o.cells);
   for(const x of cells)if(v>best[x])best[x]=v}
  best.forEach((v,i)=>T[i]+=v/D.length)}
 return T;
}
// level 0..1: 低いほどうっかりする
function think(g,level=1){
 const s=g.turn,p=g.p[s],J=JOBS[p.job],foes=alive(g).filter(i=>i!==s),T=Array(N).fill(0);
 foes.forEach(e=>threat(g,e).forEach((v,i)=>T[i]+=v/Math.sqrt(foes.length)));
 const dmgV=(i,n)=>Math.min(n,g.p[i].hp)/2*(1+4/(g.p[i].hp+4))+(n>=g.p[i].hp?20:0);
 const pos=(c,hp,used)=>{let v=-Math.min(T[c],hp)/2*(.75+4/(hp+4))-(T[c]>=hp?4:0);
  if(poisoned(g,c,s)||lava(c,g.round))v-=p.ward?1:TICK>=hp?50:TICK*.65;
  if(g.heart&&c===MID)v+=Math.min(HEART+p.patch.heart,p.max-hp)*.65;
  if(lava(c,g.round+1))v-=.8;
  const near=Math.min(...foes.map(i=>Math.abs(X(c)-X(g.p[i].at))+Math.abs(Y(c)-Y(g.p[i].at))));
  return v-near*.45-(Math.abs(X(c)-3)+Math.abs(Y(c)-3))*.08};
 let best=null,bv=-1e9;const home=p.at;
 for(const cs of Object.keys(reach(g,s,g.die))){const c=+cs;p.at=c;
  const see=(v,w,o)=>{v+=rnd(g,1000)/1e3*(level>=1?.2:7*(1-level));if(v>bv){bv=v;best={to:c,w,o}}};
  see(pos(c,p.hp),null,null);
  for(const w of ['atk','skl']){if(w==='skl'&&p.cd)continue;const a=J[w];if(a.kind==='warp'&&c!==home)continue;
   for(const o of aims(g,s,a,c)){const H=hits(g,s,o);if(!H.length&&!['poison','warp','heal'].includes(a.kind))continue;
    let v=w==='skl'?-.5:0;H.forEach(i=>v+=dmgV(i,avg(a.dmg)));
    if(a.kind==='poison')foes.forEach(i=>{const d=Math.abs(X(o.t)-X(g.p[i].at))+Math.abs(Y(o.t)-Y(g.p[i].at));if(H.includes(i))v+=.8+a.size*.4;else if(d<4)v+=.3});
    if(a.heal){const h=Math.min(a.heal,p.max-p.hp);if(!h)continue;v+=h*.55;see(v+pos(c,p.hp+h),w,o);continue}
    if(a.kind==='warp'&&!H.length)v-=1;
    see(v+pos(o.to??c,p.hp),w,o)}}}
 p.at=home;return best;
}
return {W,N,X,Y,ROCK,MID,JOBS,PATCH,RING,TICK,HEART,SECOND,START,noPatch,dice,create,roll,reach,threat,aims,hits,move,back,act,ready,spec,lava,poisoned,who,alive,think,rnd};
})();
if(typeof module!=='undefined')module.exports=Game;
