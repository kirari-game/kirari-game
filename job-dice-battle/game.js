// ジョブ別サイコロバトルのルール本体。画面なしでも動く。状態 g はただのJSON、乱数も g.seed から作る(オンライン同期用)。
const Game=(()=>{
const W=7,N=W*W,X=c=>c%W,Y=c=>c/W|0,at=(x,y)=>x<0||y<0||x>=W||y>=W?-1:y*W+x;
const ROCK=[at(3,1),at(1,3),at(5,3),at(3,5)],MID=at(3,3);
const START={2:[at(0,6),at(6,0)],3:[at(0,6),at(6,0),at(0,0)],4:[at(0,6),at(0,0),at(6,0),at(6,6)],team:[at(0,6),at(6,0),at(6,6),at(0,0)]}; // 並びは動く順。チームは下の2すみと上の2すみ
const D4=[[0,-1],[1,0],[0,1],[-1,0]],DX=[[1,-1],[1,1],[-1,1],[-1,-1]],D8=[...D4,...DX];
const RING=[8,12,16];        // このラウンドから外側1列 / 2列 / 全部がマグマになる(必ず決着がつくように)
const SECOND=1;              // 後の番の人のHPボーナス(2人戦は+1、4人戦は順に0,+1,+2,+2)
// kind: near=まわり8マス  line=まっすぐ(岩で止まる)  circle=円形  slash=ななめ  dash=突進  snipe=8方向どこまでも  warp=ワープ+まわり  poison=毒  ring=1マスあけた輪  holy=味方は回復・敵はダメージ
// many: 3〜4人の乱戦、team: 2対2 のときのHP補正。cd: 使ったあと待つ番の数
const JOBS={
 knight:{name:'ナイト',dice:[2,4,6],hp:27,many:0,team:0,atk:{n:'ぶんまわし',kind:'near',dmg:5},skl:{n:'とっしん',kind:'dash',len:2,dmg:3,cd:2}},
 archer:{name:'アーチャー',dice:[1,2,3,4],hp:20,many:0,team:-1,atk:{n:'十字うち',kind:'line',len:4,dmg:5},skl:{n:'つらぬき矢',kind:'snipe',dmg:8,cd:2}},
 mage:{name:'まほうつかい',dice:[1,2,3],hp:23,many:-2,team:4,atk:{n:'まるい爆発',kind:'circle',dmg:6},skl:{n:'いんせき',kind:'meteor',len:5,dmg:5,cd:3}},
 ninja:{name:'ニンジャ',dice:[1,3,5],hp:21,many:3,team:1,atk:{n:'ななめ斬り',kind:'slash',len:2,dmg:6},skl:{n:'かげとび',kind:'warp',dmg:6,cd:3}},
 poison:{name:'どくつかい',dice:[2,3,4],hp:18,many:-2,team:0,atk:{n:'毒ビン',kind:'poison',len:2,size:0,dmg:5,turns:2},skl:{n:'毒のきり',kind:'poison',len:4,size:1,dmg:3,turns:3,cd:3}},
 gambler:{name:'ギャンブラー',dice:[1,6],hp:24,many:-3,team:1,atk:{n:'コインなげ',kind:'line',len:2,dmg:[2,4,6,8]},skl:{n:'大あたり!',kind:'heal',heal:6,cd:3}},
 healer:{name:'ヒーラー',dice:[3,4],hp:23,many:-2,team:-4,atk:{n:'光の輪',kind:'ring',dmg:5},skl:{n:'いやしの光',kind:'holy',len:4,size:1,heal:6,dmg:4,cd:3}}
};
const TICK=3,HEART=4,WALL=2;  // 毒・マグマのダメージ、ハートの回復、突進で壁にぶつけた追加ダメージ
// 特性: いつも効く、ジョブの個性。up = 攻撃とスキルのダメージに足す量
const TRAIT={
 knight:{n:'ど根性',up:2,t:'HPが半分以下になると、ダメージ+{u}'},
 archer:{n:'ねらいうち',up:2,t:'その場から動かずに攻撃すると、ダメージ+{u}'},
 mage:{n:'魔力ため',up:4,t:'攻撃しないで番を終えると、次の攻撃がダメージ+{u}'},
 ninja:{n:'助走',up:3,many:3,t:'3マス以上歩いて攻撃すると、ダメージ+{u}'},
 poison:{n:'毒が大好き',heal:2,t:'毒の上で番を終えると、HPが2回復'},
 gambler:{n:'ラッキー6',up:3,t:'6が出た番は、ダメージ+{u}'},
 healer:{n:'おすそわけ',give:1,t:'「光の輪」が当たると、自分と味方のHPが{u}回復'}
};
// 遊び方ごとの補正の名前。1対1は補正なし
const modeOf=g=>g.team?'team':g.n>2?'many':'';
const hpOf=(job,mode)=>JOBS[job].hp+(JOBS[job][mode]||0);
const power=(job,mode)=>{const t=TRAIT[job],u=t.up||t.give||0;return u&&u+(t[mode]||0)};
const same=(g,a,b)=>a===b||!!g.team&&g.team[a]===g.team[b]; // 自分か味方
// 席 s が今の番に攻撃したときの上のせ。steps=歩いた数、die=出た目
function bonus(g,s,steps,die=g.die){
 const p=g.p[s];if(!TRAIT[p.job].up)return 0;const u=power(p.job,modeOf(g));
 return {knight:p.hp<=p.max/2,archer:steps===0,mage:!!p.charge,ninja:steps>=3,gambler:die===6}[p.job]?u:0;
}
const rnd=(g,n)=>{let t=g.seed=(g.seed+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)%n};
const dice=job=>JOBS[job].dice;
// seats:[{job}]、first=最初に動く席、team=[0,1,0,1] のような組分け(なければ全員敵)。order は動く順で、チームは交互になる
const LATE={2:[0,SECOND],3:[0,1,2],4:[0,1,2,2],team:[0,1,1,1]};
function create(seats,seed,first=0,team=null){
 const n=seats.length;let order=seats.map((_,i)=>(first+i)%n);
 if(team){const mate=order.find(i=>i!==first&&team[i]===team[first]),foe=order.filter(i=>team[i]!==team[first]);order=[first,foe[0],mate,foe[1]]}
 const k=team?'team':n,g={n,seed:seed|0,round:1,turn:first,first,order,team,phase:'roll',die:0,heart:false,tiles:[],over:false,win:null};
 g.p=seats.map((s,i)=>{const o=order.indexOf(i),hp=hpOf(s.job,modeOf(g))+LATE[k][o];return {job:s.job,at:START[k][team?o:i],hp,max:hp,cd:0,charge:0,out:0}});
 return g;
}
const alive=g=>g.p.map((_,i)=>i).filter(i=>g.p[i].hp>0);
const who=(g,c)=>g.p.findIndex(p=>p.hp>0&&p.at===c);
const lava=(c,r)=>{const e=Math.min(X(c),Y(c),W-1-X(c),W-1-Y(c));return r>=RING[2]||(r>=RING[1]?e<2:r>=RING[0]?e<1:false)};
const poisoned=(g,c,s)=>g.tiles.some(t=>t.c===c&&!same(g,t.by,s));
function roll(g){const p=g.p[g.turn],d=dice(p.job);g.die=d[rnd(g,d.length)];g.phase='move';g.from=p.at;return g.die}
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
 if(['near','ring','circle','snipe','meteor','poison','holy'].includes(a.kind))return FIX[[a.kind,a.len,a.size,c]]||=aims0(g,s,a,c);
 return aims0(g,s,a,c);
}
function aims0(g,s,a,c){
 const o=[],foe=e=>{const w=who(g,e);return w>=0&&!same(g,w,s)};
 if(a.kind==='near')o.push({t:c,cells:area(c,1).filter(e=>e!==c)});
 if(a.kind==='ring'){const cells=[];for(let e=0;e<N;e++)if(Math.max(Math.abs(X(e)-X(c)),Math.abs(Y(e)-Y(c)))===2&&!ROCK.includes(e))cells.push(e);o.push({t:c,cells})}
 if(a.kind==='circle'){const cells=[];for(let e=0;e<N;e++){const d=(X(e)-X(c))**2+(Y(e)-Y(c))**2;if(d>0&&d<=4&&!ROCK.includes(e))cells.push(e)}o.push({t:c,cells})}
 if(a.kind==='heal')o.push({t:c,cells:[c],self:1});
 const ray=(dirs,len,pierce)=>dirs.forEach(([dx,dy])=>{const cells=[];for(let k=1;k<=len;k++){const e=at(X(c)+dx*k,Y(c)+dy*k);if(e<0)break;if(ROCK.includes(e)){if(pierce)continue;break}cells.push(e);if(foe(e)&&!pierce)break}if(cells.length)o.push({t:cells[cells.length-1],cells})});
 if(a.kind==='line')ray(D4,a.len);if(a.kind==='slash')ray(DX,a.len);if(a.kind==='snipe')ray(D8,W,1);
 if(a.kind==='dash')D4.forEach(([dx,dy],i)=>{let to=c;for(let k=1;k<=a.len+1;k++){const e=at(X(c)+dx*k,Y(c)+dy*k);if(e<0||ROCK.includes(e))break;if(foe(e)){o.push({t:e,cells:[e],to,push:i});break}if(k>a.len||who(g,e)>=0)break;to=e}});
 if(['meteor','poison','holy'].includes(a.kind))for(let e=0;e<N;e++)if(!ROCK.includes(e)&&Math.abs(X(e)-X(c))+Math.abs(Y(e)-Y(c))<=a.len)o.push({t:e,cells:area(e,a.kind==='meteor'?0:a.size)});
 if(a.kind==='warp')for(let e=0;e<N;e++)if(!ROCK.includes(e)&&who(g,e)<0&&!lava(e,g.round))o.push({t:e,cells:area(e,1).filter(x=>x!==e),to:e});
 return o;
}
const hits=(g,s,o)=>o.self?[]:g.p.map((_,i)=>i).filter(i=>!same(g,i,s)&&g.p[i].hp>0&&o.cells.includes(g.p[i].at));
// 回復スキルで回復できる人(自分と味方で、HPが減っている人)
const heals=(g,s,a,o)=>a.kind!=='holy'?[]:g.p.map((_,i)=>i).filter(i=>same(g,i,s)&&g.p[i].hp>0&&g.p[i].hp<g.p[i].max&&o.cells.includes(g.p[i].at));
function move(g,c){g.steps=(reach(g,g.turn,g.die)[c]||[c]).length-1;g.p[g.turn].at=c;g.phase='act'}
function back(g){g.p[g.turn].at=g.from;g.phase='move'}
const spec=(g,s,w)=>JOBS[g.p[s].job][w];
const ready=(g,s)=>g.p[s].cd===0;
function hurt(g,i,n,ev,why){const p=g.p[i];p.hp=Math.max(0,p.hp-n);ev.push({t:'hurt',i,n,why});if(!p.hp){p.out=g.round;ev.push({t:'out',i})}}
function heal(g,i,n,ev,x){const p=g.p[i],h=Math.min(n,p.max-p.hp);if(h>0){p.hp+=h;ev.push({t:'heal',i,n:h,...x})}}
// w: 'atk' | 'skl' | null(なにもしない)、o: aims の1つ
function act(g,w,o){
 const s=g.turn,p=g.p[s],ev=[];
 if(w){const a=spec(g,s,w);if(w==='skl')p.cd=a.cd+1;
  const H=hits(g,s,o),up=a.dmg?bonus(g,s,g.steps):0;
  if(up)ev.push({t:'trait',i:s,n:up});
  if(o.to!=null){ev.push({t:'go',s,from:p.at,to:o.to,kind:a.kind});p.at=o.to}
  let dmg=a.dmg;if(Array.isArray(dmg)){dmg=dmg[rnd(g,dmg.length)];ev.push({t:'coin',n:dmg})}
  if(dmg)dmg+=up;
  ev.push({t:'fx',s,kind:a.kind,cells:o.cells,at:o.t});
  heals(g,s,a,o).forEach(i=>heal(g,i,a.heal,ev));
  if(a.kind==='heal'){const h=Math.min(a.heal,p.max-p.hp);p.hp+=h;ev.push({t:'heal',i:s,n:h});}
  if(a.kind==='poison'){g.tiles=g.tiles.filter(t=>!o.cells.includes(t.c));o.cells.forEach(c=>g.tiles.push({c,by:s,left:a.turns}));ev.push({t:'tiles'})}
  H.forEach(i=>hurt(g,i,dmg,ev,'hit'));
  if(w==='atk'&&H.length&&TRAIT[p.job].give)g.p.forEach((q,i)=>{if(q.hp>0&&same(g,i,s))heal(g,i,power(p.job,modeOf(g)),ev,{give:1})});
  if(o.push!=null&&H.length&&g.p[H[0]].hp>0){const q=g.p[H[0]],[dx,dy]=D4[o.push],e=at(X(q.at)+dx,Y(q.at)+dy);if(e>=0&&!ROCK.includes(e)&&who(g,e)<0){ev.push({t:'go',s:H[0],from:q.at,to:e,kind:'push'});q.at=e}else hurt(g,H[0],WALL,ev,'wall')}
 }
 const tr=TRAIT[p.job];if(p.job==='mage'){const c=w?0:1;if(c&&!p.charge&&p.hp>0)ev.push({t:'charge',i:s});p.charge=c}
 // 番の終わり: ハート、毒、マグマ
 if(p.hp>0){
  if(g.heart&&p.at===MID){const h=Math.min(HEART,p.max-p.hp);p.hp+=h;g.heart=false;ev.push({t:'heal',i:s,n:h,heart:1})}
  if(tr.heal&&g.tiles.some(t=>t.c===p.at)){const h=Math.min(tr.heal,p.max-p.hp);if(h){p.hp+=h;ev.push({t:'heal',i:s,n:h,trait:1})}}
  const bad=!tr.heal&&poisoned(g,p.at,s)?'poison':lava(p.at,g.round)?'lava':null;
  if(bad)hurt(g,s,TICK,ev,bad)
 }
 if(p.cd)p.cd--;
 g.tiles.forEach(t=>{if(t.by===s&&!(w&&spec(g,s,w).kind==='poison'&&o.cells.includes(t.c)))t.left--});
 const k=g.tiles.length;g.tiles=g.tiles.filter(t=>t.left>0);if(k!==g.tiles.length)ev.push({t:'tiles'});
 const A=alive(g);
 if(A.every(i=>same(g,i,A[0]))){g.over=true;g.win=A.length?A[0]:s;g.phase='end';ev.push({t:'over',i:g.win});return ev}
 do{g.turn=g.order[(g.order.indexOf(g.turn)+1)%g.n];if(g.turn===g.first){g.round++;if(g.round%3===0&&!g.heart){g.heart=true;ev.push({t:'heart'})}if(RING.includes(g.round))ev.push({t:'lava'})}}while(g.p[g.turn].hp<=0);
 g.phase='roll';return ev;
}
// ---- コンピューター ----
const avg=d=>Array.isArray(d)?d.reduce((a,b)=>a+b)/d.length:d||0;
// 席 e が次の番に各マスへ出せるダメージの期待値
function threat(g,e){
 const T=Array(N).fill(0),p=g.p[e],J=JOBS[p.job],D=dice(p.job);
 for(const d of D){const best=Array(N).fill(0);
  for(const [c,path] of Object.entries(reach(g,e,d)))for(const w of ['atk','skl']){if(w==='skl'&&p.cd)continue;const a=J[w];if(!a.dmg)continue;const v=avg(a.dmg)+bonus(g,e,path.length-1,d)+(a.kind==='poison'?1.4:0);
   const cells=a.kind==='dash'?D4.flatMap(([dx,dy])=>{const r=[];for(let k=1;k<=a.len+1;k++){const x=at(X(+c)+dx*k,Y(+c)+dy*k);if(x<0||ROCK.includes(x))break;r.push(x)}return r}):aims(g,e,a,+c).flatMap(o=>o.cells);
   for(const x of cells)if(v>best[x])best[x]=v}
  best.forEach((v,i)=>T[i]+=v/D.length)}
 return T;
}
// level 0..1: 低いほどうっかりする
function think(g,level=1){
 const s=g.turn,p=g.p[s],J=JOBS[p.job],foes=alive(g).filter(i=>!same(g,i,s)),mates=alive(g).filter(i=>i!==s&&same(g,i,s)),T=Array(N).fill(0);
 foes.forEach(e=>threat(g,e).forEach((v,i)=>T[i]+=v/Math.sqrt(foes.length)));
 const dmgV=(i,n)=>Math.min(n,g.p[i].hp)/2*(1+4/(g.p[i].hp+4))+(n>=g.p[i].hp?20:0);
 const pos=(c,hp,used)=>{let v=-Math.min(T[c],hp)/2*(.75+4/(hp+4))-(T[c]>=hp?4:0);
  const heal=TRAIT[p.job].heal;if(!heal&&poisoned(g,c,s)||lava(c,g.round))v-=TICK>=hp?50:TICK*.65;
  if(heal&&(used||g.tiles.some(t=>t.c===c)))v+=Math.min(heal,p.max-hp)*.6;
  if(used===null&&p.job==='mage')v+=1.1;
  if(g.heart&&c===MID)v+=Math.min(HEART,p.max-hp)*.65;
  if(lava(c,g.round+1))v-=.8;
  const near=Math.min(...foes.map(i=>Math.abs(X(c)-X(g.p[i].at))+Math.abs(Y(c)-Y(g.p[i].at))));
  if(J.skl.kind==='holy'&&mates.length)v-=.2*Math.abs(X(c)-X(g.p[mates[0]].at))+.2*Math.abs(Y(c)-Y(g.p[mates[0]].at));
  return v-near*.45-(Math.abs(X(c)-3)+Math.abs(Y(c)-3))*.08};
 let best=null,bv=-1e9;const home=p.at,R0=reach(g,s,g.die);
 for(const cs of Object.keys(R0)){const c=+cs,up=bonus(g,s,R0[c].length-1);p.at=c;
  const see=(v,w,o)=>{v+=rnd(g,1000)/1e3*(level>=1?.2:7*(1-level));if(v>bv){bv=v;best={to:c,w,o}}};
  see(pos(c,p.hp,null),null,null);
  for(const w of ['atk','skl']){if(w==='skl'&&p.cd)continue;const a=J[w];if(a.kind==='warp'&&c!==home)continue;
   for(const o of aims(g,s,a,c)){const H=hits(g,s,o),M=heals(g,s,a,o);if(!H.length&&!M.length&&!['poison','warp','heal'].includes(a.kind))continue;
    let v=w==='skl'?-.5:0;H.forEach(i=>v+=dmgV(i,avg(a.dmg)+up));
    if(a.kind==='poison')foes.forEach(i=>{const d=Math.abs(X(o.t)-X(g.p[i].at))+Math.abs(Y(o.t)-Y(g.p[i].at));if(H.includes(i))v+=.8+a.size*.4;else if(d<4)v+=.3});
    M.forEach(i=>{const q=g.p[i],h=Math.min(a.heal,q.max-q.hp);v+=h*(.5+1.5/(q.hp+3))});
    if(w==='atk'&&H.length&&TRAIT[p.job].give)v+=.5*power(p.job,modeOf(g))*[s,...mates].filter(i=>g.p[i].hp<g.p[i].max).length;
    if(a.kind==='heal'){const h=Math.min(a.heal,p.max-p.hp);if(!h)continue;v+=h*.55;see(v+pos(c,p.hp+h),w,o);continue}
    if(a.kind==='warp'&&!H.length)v-=1;
    see(v+pos(o.to??c,p.hp,a.kind==='poison'&&o.cells.includes(c)),w,o)}}}
 p.at=home;return best;
}
return {W,N,X,Y,ROCK,MID,JOBS,TRAIT,bonus,power,modeOf,hpOf,same,heals,RING,TICK,HEART,SECOND,START,dice,create,roll,reach,threat,aims,hits,move,back,act,ready,spec,lava,poisoned,who,alive,think,rnd};
})();
if(typeof module!=='undefined')module.exports=Game;
