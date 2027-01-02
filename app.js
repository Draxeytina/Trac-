{
/* Words between ~ change with who is using the app: "~our~ money" reads "my money" for one person. */
const ALONE={we:'I',We:'I',our:'my',Our:'My',us:'me',ours:'mine','we are':'I am','our own':'my own'};
const alone=()=>S.people?.length===1,voice=t=>{if(alone())t=t.replace('are ~we~','am I');return t.replace(/~(we are|our own|we|We|our|Our|us|ours)~/g,(_,w)=>alone()?ALONE[w]:w)};
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const MON='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const INCATS=[{id:'work',name:'Work and business'},{id:'side',name:'Side income'},{id:'gift',name:'Gift'},{id:'oneoff',name:'One-off, such as a sale'}];
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),today=()=>iso(new Date());
const S={mv:'bank',set:null,people:null,tx:null,hist:null,bud:null,plans:null,uid:null,tab:'home',late:false,err:'',
  f:{q:'',who:'',bank:'',cat:'',m:'',miss:false,n:80},y:null,ym:'',yw:'',plan:'look',by:null,per:'y',sp:'',nd:'w1',nx:false,pv:'cal',cm:'',cd:'',ct:'',dirty:false,form:null,imps:[],gifts:[],imp:null,dl:null,ref:null,
  talk:[],locks:[],asks:[],days:[],notices:[],chat:[],pockets:[],wants:[]};
let db=null,assets=null,dl=null,known=null,N=null;
const put=(k,v)=>{S[k]=v;N=null};

/* ---------- money ---------- */
const money=c=>{const a=Math.abs(Math.round(c||0)),s=(a%100?(a/100).toFixed(2):String(a/100)).replace(/\B(?=(\d{3})+(?!\d))/g,',');return(c<0&&a?'-':'')+(S.set?.currency||'$')+s};
const cents=v=>{const n=Number(String(v).replace(/[^0-9.\-]/g,''));return isFinite(n)&&String(v).trim()?Math.round(n*100):NaN};
const M=(c,cls='')=>`<span class="num ${cls} ${c<0?'neg':''}">${esc(money(c))}</span>`;
/* A removed bank or category can point ("to") at the one that took over its entries. */
const follow=(l,id)=>{let x=l.find(o=>o.id===id),n=0;while(x&&x.off&&x.to&&n++<9)x=l.find(o=>o.id===x.to);return x};
const banks=()=>S.set.banks.filter(b=>!b.off),mainBank=()=>S.set.banks.find(b=>b.main);
/* `p:` and a place: a place where money is kept, which can be bound to people just like a split bank. */
const isSpot=id=>String(id||'').startsWith('p:'),spot=id=>{const a=place(id.slice(2));return a&&{id:'p:'+a.id,spot:true,name:a.name,who:a.who}};
const bank=id=>isSpot(id)?spot(id):String(id||'').startsWith('k:')?{id,pocket:true,name:pocketName(id.slice(2))}:String(id||'').startsWith('g:')?{id,goal:true,name:'Goal: '+(S.plans.find(p=>'g:'+p.id===id)?.name||'removed')}:follow(S.set.banks,id);
const cat=id=>follow(S.set.cats,id),catTop=id=>{const c=cat(id);return c?.parent?cat(c.parent)||c:c};
const topId=t=>{const c=catTop(t.cat);return c&&!c.off?c.id:'other'};
const byName=(a,b)=>a.name.localeCompare(b.name),tops=()=>S.set.cats.filter(c=>!c.off&&!c.parent),kids=id=>S.set.cats.filter(c=>!c.off&&c.parent===id);
const catList=()=>tops().flatMap(c=>[[c.id,c.name],...kids(c.id).map(k=>[k.id,c.name+': '+k.name])]);
const fullCat=id=>{const c=cat(id),t=catTop(id);return!c?'':t&&t!==c?t.name+': '+c.name:c.name};
const catName=t=>t.kind==='in'?INCATS.find(c=>c.id===t.cat)?.name||'':t.kind==='out'?fullCat(t.cat):'';
/* A pocket is money that a helper or a child holds. It is a split bank `k:<id>` and a place `k_<id>` at once, so giving money moves it and only buying spends it. */
const pocket=id=>S.pockets.find(p=>p.id===id),pocketName=id=>pocket(id)?.name?pocket(id).name+'’s pocket':'Removed pocket',pockets=()=>S.pockets.filter(p=>!p.closed).sort(byName);
const kBal=id=>balances()['k:'+id]||0,inPockets=(B=balances())=>sum(Object.entries(B).filter(x=>x[0].startsWith('k:')),x=>x[1]);
const person=id=>String(id).startsWith('k:')?pocket(id.slice(2))?.name||'Someone':S.people.find(p=>p.id===id)?.name||'Someone',many=()=>S.people.length>1,both=()=>S.people.length===2?S.people.map(p=>p.name).join(' and '):'Everyone',me=()=>S.people?.find(p=>p.uid&&p.uid===S.uid),myId=()=>me()?.id||S.people[0].id;
/* Banks set on "all" take their share of the full amount. Banks set on "rest" share what is left. The main bank keeps the remainder. */
function split(amt,rule){
  const r={},on=rule.filter(b=>!b.off&&!b.main);let used=0;
  for(const b of on.filter(b=>b.of==='all')){r[b.id]=Math.round(amt*b.pct/100);used+=r[b.id]}
  const left=amt-used;
  for(const b of on.filter(b=>b.of!=='all')){r[b.id]=Math.round(left*b.pct/100);used+=r[b.id]}
  r[rule.find(b=>b.main).id]=amt-used;return r}
const rule=()=>banks().map(({id,pct,of,main})=>main?{id,main}:{id,pct,of});
const remap=o=>{const r={};for(const k in o){const b=bank(k)?.id||k;r[b]=(r[b]||0)+o[k]}return r};
const norm=t=>{const o={...t};if(t.bank)o.bank=bank(t.bank)?.id||t.bank;if(t.kind==='out'){if(t.cat)o.cat=cat(t.cat)?.id||t.cat;else if(o.bank===mainBank().id)o.cat='other'}if(t.split)o.split=remap(t.split);if(t.acc)o.acc=place(t.acc)?.id||t.acc;if(t.ch){o.ch={};for(const k in t.ch){const a=place(k)?.id||k;o.ch[a]=(o.ch[a]||0)+t.ch[k]}}if(t.lender)o.lender=bank(t.lender)?.id||t.lender;if(t.loan)o.loan={...t.loan,from:remap(t.loan.from)};return o};
/* The entries that borrowed from another bank. When one is deleted, what an income gave back for it no longer counts. */
let owingN,owingS;const owing=()=>{const k=S.tx,h=S.hist;if(owingN?.[0]!==k||owingN?.[1]!==h){owingN=[k,h];owingS=new Set([...k,...h].filter(t=>t.loan).map(t=>t.id))}return owingS};
/* A transfer charge is stored on its payment and shown as an expense of its own. What an income gave back to another bank (`settle`) is stored on the income and shown as a move of its own, so its shares stay as they were split. */
const withFee=t=>{const n=norm(t),back=(t.settle||[]).filter(s=>owing().has(s.loanOf)).map((s,i)=>norm({id:t.id+'~back'+i,feeOf:t.id,kind:'repay',loanOf:s.loanOf,lender:s.lender,bank:s.bank,date:t.date,at:t.at,who:t.who,by:t.by,amt:s.amt,desc:`${bank(s.bank)?.name} paid back ${bank(s.lender)?.name}`,split:{[s.bank]:-s.amt,[s.lender]:s.amt},rc:[]}));return t.fee?[n,{id:t.id+'~fee',feeOf:t.id,kind:'out',date:t.date,at:t.at,who:t.who,by:t.by,amt:t.fee,desc:'Charge: '+(t.desc||''),bank:bank(t.feeBank)?.id,cat:cat('fees')?.id||'other',split:remap(t.fsplit),acc:n.acc,rc:[]},...back]:[n,...back]};
const all=()=>N??=[...S.tx,...S.hist].flatMap(withFee);
/* Imported rows count in the banks only when they carry a split. */
const ledger=()=>all().filter(t=>t.split);
function balances(ex){const r={};for(const b of banks())r[b.id]=0;for(const t of ledger())if(t.id!==ex&&(!ex||t.feeOf!==ex))for(const k in t.split)r[k]=(r[k]||0)+t.split[k];return r}
/* Money put into an invoiced bank is an invoice. Payments made from that bank settle the oldest first. Lending between banks is neither. */
function invoices(id){
  const s=ledger().sort(byDate),adj=t=>t.kind==='in'||t.kind==='move'?t.split[id]||0:0,up=s.filter(t=>adj(t)>0);
  let paid=s.reduce((a,t)=>a+(t.kind==='out'&&t.bank===id&&!t.feeOf?t.amt:Math.max(0,-adj(t))),0);
  return up.map((t,i)=>{const amt=t.split[id],p=Math.min(amt,paid);paid-=p;return{n:i+1,t,amt,paid:p}})}
const byDate=(a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.at||'')<(b.at||'')?-1:1;
const nice=d=>{const[y,m,x]=d.split('-');return+x+' '+MON[m-1]+(y===today().slice(0,4)?'':' '+y)};
const sum=(l,f=t=>t.amt)=>l.reduce((a,t)=>a+f(t),0);
const group=(l,f)=>{const r={};for(const t of l){const k=f(t);r[k]=(r[k]||0)+t.amt}return r};
const ready=()=>S.set&&S.people&&S.tx&&S.hist&&S.bud&&S.plans;
const isExp=t=>t.kind==='out'&&(t.bank===mainBank().id||String(t.bank).startsWith('g:'));


/* ---------- where money is kept: cash with someone, a bank account, a wallet ---------- */
const PT={cash:'Cash',bank:'Bank account',wallet:'Mobile wallet'};
const rawPlaces=()=>S.set.places||[...S.people.map(p=>({id:'c_'+p.id,name:many()?'Cash with '+p.name:'Cash on me',type:'cash'})),{id:'c_home',name:'Cash at home',type:'cash'}];
const places=()=>rawPlaces().filter(a=>!a.off),place=id=>String(id||'').startsWith('k_')?{id,pocket:true,type:'cash',name:pocketName(id.slice(2))}:id?follow(rawPlaces(),id):undefined;
const total=B=>Object.values(B).reduce((a,b)=>a+b,0);
function pbal(ex){const r={};for(const a of places())r[a.id]=0;for(const t of all())if(t.ch&&t.id!==ex)for(const k in t.ch)r[k]=(r[k]||0)+t.ch[k];return r}
/* Money in the split banks that nobody has given a place yet. Below zero means the places hold more than the split banks. */
const loose=ex=>total(balances(ex))-total(pbal(ex));
const chargeOf=(amt,v,t)=>t==='%'?Math.round(amt*(+v||0)/100):Math.round((+v||0)*100);
/* A bank account or wallet has one charge for each way the money leaves. IMTT is one setting for all of them, added to transfers only. */
const PAY=[['pos','Swipe (POS)'],['wd','Cash withdrawal'],['tr','Transfer']],RATE={pos:['pos','post'],wd:['wd','wdt'],tr:['fee','feet']};
const WNAME={pos:'Pay a merchant',wd:'Cash out',tr:'Send money'},payName=(ty,id)=>place(id)?.type==='wallet'&&WNAME[ty]||PAY.find(x=>x[0]===ty)?.[1]||'';
const imtt=()=>S.set.imtt==null?'':String(S.set.imtt),rate=(a,ty)=>{const[k,u]=RATE[ty];return{v:a[k]==null?'':String(a[k]),u:a[u]||'%'}};
const rateText=(a,ty)=>{const{v,u}=rate(a,ty);return v===''?'not set':(u==='$'?money(chargeOf(0,v,'$')):+v+'%')+(ty==='tr'&&+imtt()?` + ${+imtt()}% IMTT`:'')};
/* Small swipes and transfers have no bank charge and no IMTT, up to a limit set once in Settings. Cash withdrawals usually still have one, so they follow only when ticked. */
const noFeeSet=()=>S.set.nofee==null?(/\$/.test(S.set.currency||'$')&&!zig()?'5':'0'):String(S.set.nofee);
const noFee=ty=>RATE[ty]&&(ty!=='wd'||S.set.nofeewd)?chargeOf(0,noFeeSet(),'$'):0;
/* True when this payment is small enough. A charge typed by hand always counts, and a saved entry keeps the limit it was saved with. */
const isFree=(p,amt)=>{const e=$(p+'_chg');return!!e&&!e.dataset.own&&amt>0&&amt<=Math.max(noFee(val(p+'_ty')),+e.dataset.free||0)};
/* The charge in cents for paying `amt` cents from a place, IMTT included. Null when it has not been set. */
function payCost(amt,id,ty){const a=place(id);if(!a||!RATE[ty])return null;if(a.type==='cash')return 0;const{v,u}=rate(a,ty);return v===''||(ty==='tr'&&imtt()==='')?null:amt<=noFee(ty)?0:chargeOf(amt,v,u)+(ty==='tr'?chargeOf(amt,imtt(),'%'):0)}
const unset=a=>a.type!=='cash'&&PAY.some(([ty])=>payCost(0,a.id,ty)==null);
/* The most that can be paid from a place once its charge is taken off. With no type given, the dearest type decides. */
function usable(a,b,ty){if(b<=0)return 0;if(a.type==='cash')return b;if(!ty)return Math.min(...PAY.map(([k])=>usable(a,b,k)));
  const{v,u}=rate(a,ty),cost=x=>x<=noFee(ty)?0:chargeOf(x,v,u)+(ty==='tr'?chargeOf(x,imtt(),'%'):0);let lo=0,hi=b;while(lo<hi){const m=Math.ceil((lo+hi)/2);if(m+cost(m)<=b)lo=m;else hi=m-1}return lo}
const feeText=a=>a.type==='cash'?'No charge':PAY.map(([ty])=>`${(a.type==='wallet'?{pos:'Merchant',wd:'Cash out',tr:'Send'}:{pos:'Swipe',wd:'Withdraw',tr:'Transfer'})[ty]} ${rateText(a,ty)}`).join(', ');
/* The way this person last paid from here, or the first way that has a charge set. */
const lastTy=a=>S.tx.filter(t=>t.ty&&t.ty!=='x'&&t.kind==='out'&&t.acc===a.id&&t.who===myId()).sort((x,y)=>x.at<y.at?1:-1)[0]?.ty||(rate(a,'pos').v===''&&rate(a,'tr').v!==''?'tr':'pos');
const feeDef=(id,ty)=>{const a=place(id);if(!a||a.type==='cash')return{ty:'',feev:'',feet:'%',taxv:''};ty??=lastTy(a);if(!RATE[ty])return{ty,feev:'0',feet:'$',taxv:''};const{v,u}=rate(a,ty);return{ty,feev:v,feet:u,taxv:ty==='tr'?imtt():''}};
/* The charge fields of a saved entry, as the form shows them. */
const payFrom=t=>t.acc?t.free?{...feeDef(t.acc,t.ty),free:t.free}:{chg:t.fee&&t.amt<=noFee(t.ty)?1:'',ty:t.ty||'',taxv:t.taxp??'',...(t.feep?{feev:t.feep,feet:'%'}:{feev:String(((t.fee||0)-(t.tax||0))/100),feet:'$'})}:{};
/* What this person used last, if it still has money. */
function accDef(out){const P=pbal(),t=S.tx.filter(t=>t.acc&&!envBank(t.acc)&&t.who===myId()&&t.kind===(out?'out':'in')).sort((a,b)=>a.at<b.at?1:-1)[0],id=place(t?.acc)?.id||places().find(a=>a.id==='c_'+myId())?.id||places()[0].id;if(!out||P[id]>0)return id;return loose()>0?'':places().find(a=>!a.env&&P[a.id]>0&&!outside('p:'+a.id).length)?.id||id}
function payBox(p,o,out,ex){const P=pbal(ex),u=loose(ex),l=places().map(a=>[a.id,a.name+(out?', has '+money(P[a.id]):'')]);if((out&&u>0)||o.acc==='')l.unshift(['',out?'Not sorted yet, '+money(Math.max(0,u)):'Not sorted yet']);
  return fs(p+'_acc',out?'Paid with':'Where did the money go in?',l,o.acc)+(out?`<div id="${p}_fee_l" class="stackf">${fs(p+'_ty','How does the money leave?',tyOpts(o.acc,o.ty),o.ty)}<small id="${p}_note"></small><details id="${p}_chg" ${o.chg?'data-own="1"':''} data-free="${o.free||''}" ${askFee(o)?'open':''}><summary>Change the charge for this one</summary><div class="stackf" style="margin-top:10px"><div class="row">${fi(p+'_feev','Charge',o.feev,'inputmode="decimal" placeholder="0 if none"')}${fs(p+'_feet','Charged as',[['%','Percent (%)'],['$','Amount']],o.feet)}</div>${fi(p+'_tax','IMTT tax %',o.taxv||'','inputmode="decimal" placeholder="0 if none"')}</div></details></div><small id="${p}_bad" class="err"></small>`:'')}
const tyOpts=(id,ty)=>{const a=place(id);return a&&a.type!=='cash'?[...(ty?[]:[['','Not recorded']]),...PAY.map(([k])=>[k,payName(k,id)+', '+rateText(a,k)]),['x','Something else']]:[]};
const askFee=o=>!!o.ty&&(o.ty==='x'||o.feev===''||(o.ty==='tr'&&!o.taxv));
/* Fills in the charge from Settings when the place or the way of paying changes. */
function payFill(p,ty){const id=val(p+'_acc'),d=feeDef(id,ty);$(p+'_ty').innerHTML=opts(tyOpts(id,d.ty),d.ty);$(p+'_feev').value=d.feev;$(p+'_feet').value=d.feet;$(p+'_tax').value=d.taxv;const e=$(p+'_chg');e.open=askFee(d);e.dataset.own=e.dataset.free=''}
const moveTy=()=>place(val('x_to'))?.type==='cash'?'wd':'tr';
/* The bank's own charge, then IMTT. */
const feeParts=(p,amt)=>{if(isFree(p,amt))return[0,0];const a=place(val(p+'_acc')),n=i=>val(p+i).replace(',','.');return!a||a.type==='cash'||!$(p+'_feev')?[0,0]:[chargeOf(amt,n('_feev'),val(p+'_feet')),val(p+'_ty')==='tr'?chargeOf(amt,n('_tax'),'%'):0]};
const feeIn=(p,amt)=>total(feeParts(p,amt));
const payMeta=(p,amt)=>{const a=place(val(p+'_acc')),ty=val(p+'_ty');if(!a||a.type==='cash'||!$(p+'_feev'))return{};const[f,tax]=feeParts(p,amt);return{...(ty&&{ty}),...(isFree(p,amt)&&{free:amt}),...(f&&val(p+'_feet')==='%'&&{feep:val(p+'_feev').replace(',','.')}),...(ty==='tr'&&{tax,taxp:val(p+'_tax').replace(',','.')})}};
/* Shows the charge and what leaves the place. Returns the charge. */
function payNote(p,amt,ex){const a=place(val(p+'_acc')),n=$(p+'_note'),e=$(p+'_bad');if(!e)return 0;const nc=a&&a.type!=='cash',tr=val(p+'_ty')==='tr';hide(p+'_fee',!nc);hide(p+'_tax',!tr);const[c,x]=feeParts(p,amt),f=c+x,h=a?pbal(ex)[a.id]||0:0,bad=a&&amt>0&&amt+f>h;
  const fr=nc&&isFree(p,amt),no=nc&&!fr&&(val(p+'_feev')===''?'The charge for this is not set yet.':tr&&val(p+'_tax')===''?'IMTT is not set yet.':'');
  n.textContent=fr?`No charge${tr?' and no IMTT':''}, because it is a small amount.`:no?no+' Enter it below, and set it once in Settings, Where money is kept.':!a||!(amt>0)||!f?'':`${x?`Charge ${money(c)} and IMTT ${money(x)}`:`Charge ${money(f)}`}. ${money(amt+f)} leaves ${a.name}.`;
  e.textContent=bad?`${a.name} has ${money(h)}. ${f?`With the charge of ${money(f)} you need ${money(amt+f)}.`:'That is not enough.'}`:'';return f}
function readPay(p,amt,ex){const id=val(p+'_acc'),a=place(id),f=feeIn(p,amt);if(!a){if(amt>loose(ex))throw`Only ${money(Math.max(0,loose(ex)))} is not sorted yet. Choose where the money comes from.`;return{acc:'',fee:0}}
  if(a.type!=='cash'&&!isFree(p,amt)){const[c,x]=feeParts(p,amt);if(val(p+'_feev')===''||!(c>=0))throw'Enter the charge, or 0 if there was none.';if(val(p+'_ty')==='tr'&&(val(p+'_tax')===''||!(x>=0)))throw'Enter the IMTT tax, or 0 if there was none.'}
  const h=pbal(ex)[a.id]||0;if(amt+f>h)throw`${a.name} has only ${money(h)}${f?`, and this needs ${money(amt+f)} with the charge`:''}. Choose another place, or move money into it first.${loose(ex)>0?' You also have money that is not sorted yet.':''}`;
  return{acc:id,fee:f,ch:{[id]:-amt-f},...payMeta(p,amt)}}
/* The charge comes from the main bank, or from the bank that pays when the main bank can't cover it. */
const feeBank=(bid,fee,ex)=>{const m=mainBank().id;return bid===m||(balances(ex)[m]||0)>=fee?m:bid};
const coverAll=(bid,amt,fee,ex,old)=>cover(bid,amt+(fee&&feeBank(bid,fee,ex)===bid?fee:0),ex,old);
function spend(bid,amt,fee,ex){const fb=fee?feeBank(bid,fee,ex):'',tot=amt+(fb===bid?fee:0),L=getLoan(bid,tot,ex),sp=outSplit(bid,tot,L);if(fb===bid)sp[bid]+=fee;return{split:sp,...(L&&{loan:L.loan}),...(fee&&{feeBank:fb,fsplit:{[fb]:-fee}})}}
const canSpend=()=>{const P=pbal();return sum(places(),a=>usable(a,P[a.id]))+Math.max(0,loose())};
const looseCard=()=>{const u=loose();return`<div class="due"><div class="row"><div><small>${u>0?'Has no place yet':'Places hold more than the split banks, by'}</small><div class="num">${esc(money(Math.abs(u)))}</div></div><button class="fit" data-act="count">${u>0?'Say where it is':'Check it'}</button></div></div>`};
function wherePanel(){
  const P=pbal(),l=places(),can=canSpend(),grp=Object.keys(PT).map(k=>[k,l.filter(a=>a.type===k)]).filter(x=>x[1].length);
  return`<h2>Where the money is</h2>${loose()?looseCard():''}
  <div class="strips">${grp.map(([k,x])=>x.map(a=>{const b=P[a.id],c=usable(a,b);return`<button class="strip" data-act="acc" data-id="${esc(a.id)}"><span>${esc(a.name)}</span>${M(b)}${k==='cash'?'':`<small>${PT[k]}${c<b?` · You can use ${esc(money(c))} after the highest charge`:''}</small>`}</button>`}).join('')).join('')}${pockets().filter(p=>P['k_'+p.id]).map(pocketRow).join('')}</div>${l.some(unset)?'<button data-act="sect" data-v="kept" style="margin-top:10px">Set the swipe, withdrawal and transfer charges</button>':''}
  <div class="split" style="background:var(--panel);margin-top:2px">${grp.map(([k,x])=>`<div><small>${{cash:'All cash',bank:'All in bank accounts',wallet:'All in wallets'}[k]}</small>${M(sum(x,a=>P[a.id]))}</div>`).join('')}${inPockets()?`<div><small>In pockets</small>${M(inPockets())}</div>`:''}<div><b>You can really spend</b>${M(can)}</div>${held(balances())?`<div><small>Locked, part of the money above</small>${M(held(balances()))}</div>`:''}</div>
  <div class="wrap" style="margin-top:12px"><button data-act="xfer">Move money</button><button data-act="count">Count the money</button></div>`}

/* ---------- dates, debts and plans ---------- */
const addDays=(d,n)=>{const[y,m,x]=d.split('-').map(Number);return iso(new Date(y,m-1,x+n))};
/* Months between two dates, for every rhythm that is counted in months. A 3 or 4 month rhythm that starts on the last day of a month stays on last days. */
const GAP={month:1,end:1,m3:3,m4:4,year:12},PERMONTH={week:52/12,week2:26/12,m3:1/3,m4:1/4,year:1/12};
const step=(d,i,every)=>{if(every==='week'||every==='week2')return addDays(d,(every==='week'?7:14)*i);const[y,m,x]=d.split('-').map(Number),k=m-1+i*(GAP[every]||1),last=new Date(y,k+1,0).getDate(),end=every==='end'||(/^m[34]$/.test(every)&&x===new Date(y,m,0).getDate());return iso(new Date(y,k,end?last:Math.min(x,last)))};
const days=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const monthsStarted=(a,b)=>{const p=a.split('-'),q=b.split('-');return Math.max(1,(q[0]-p[0])*12+(q[1]-p[1])+(q[2]>p[2]?1:0))};
const when=d=>{const n=days(today(),d);return n===0?'Due today':n<0?(n===-1?'1 day late':-n+' days late'):n===1?'Due tomorrow':n<15?'Due in '+n+' days':'Due '+nice(d)};
/* One date, or equal instalments with the last taking the rounding. */
function sched(total,p){if(p.plan==='inst'&&p.first){const n=Math.max(1,+p.n||1),a=Math.round(total/n);return Array.from({length:n},(_,i)=>({date:step(p.first,i,p.every||'month'),amt:i<n-1?a:total-a*(n-1)}))}return p.plan==='once'&&p.due?[{date:p.due,amt:total}]:[]}
const fifo=(l,paid)=>l.map(x=>{const p=Math.min(x.amt,Math.max(0,paid));paid-=p;return{...x,left:x.amt-p}});
/* Interest is simple: a fixed amount, a percentage once, or a percentage of the original amount for each month started. */
function interest(P,d,date){const v=+d.int||0;if(d.itype==='val')return Math.round(v*100);if(d.itype==='pct')return Math.round(P*v/100);if(d.itype!=='pctm')return 0;
  const n=d.plan==='inst'&&d.first?(GAP[d.every||'month']===1?Math.max(1,+d.n||1):monthsStarted(date,step(d.first,(+d.n||1)-1,d.every))):monthsStarted(date,d.plan==='once'&&d.due?d.due:today());return Math.round(P*v/100*n)}
function debts(){return all().filter(t=>t.kind==='debt').map(t=>{const d=t.debt,int=interest(t.amt,d,t.date),total=t.amt+int,paid=(d.pre||0)+sum(all().filter(p=>p.kind==='pay'&&p.debtId===t.id));return{t,d,int,total,paid,left:d.closed?0:Math.max(0,total-paid),list:d.closed?[]:fifo(sched(total,d),paid)}})}
function bankLoans(ex){const G=ledger().filter(t=>!ex||(t.id!==ex&&t.feeOf!==ex));return G.filter(t=>t.loan).flatMap(t=>Object.entries(t.loan.from).filter(([b])=>b!==t.bank).map(([lender,amt])=>({t,id:t.id+'|'+lender,lender,to:t.bank,amt,due:t.loan.due,left:amt-sum(G.filter(r=>r.kind==='repay'&&r.loanOf===t.id&&r.lender===lender))}))).filter(l=>l.left>0)}
/* What is borrowed from the main bank is paid back out of the next income, unless someone chose otherwise when borrowing. */
const selfPays=l=>l.t.loan.auto??!!bank(l.lender)?.main;
/* What an income with this split gives back, oldest first. A bank gives at most the share it just got. */
function settling(sp,ex){const left=remap(sp),B=balances(ex),r=[];for(const l of bankLoans(ex).filter(selfPays).sort((a,b)=>byDate(a.t,b.t))){const x=Math.min(l.left,left[l.to]||0,(B[l.to]||0)+(left[l.to]||0));if(x>0){r.push({loanOf:l.t.id,lender:l.lender,bank:l.to,amt:x});left[l.to]-=x}}return r}
const settleText=l=>l.map(s=>`${bank(s.bank).name} gives ${money(s.amt)} back to ${bank(s.lender).name}`).join(', and ');
/* Money a bank gave to another and has not got back, and what each bank should hold by the percentages. */
const shorts=()=>{const r={};for(const l of bankLoans())r[l.lender]=(r[l.lender]||0)+l.left;return r};
const should=(id,B=balances())=>(B[id]||0)+sum(bankLoans(),l=>l.lender===id?l.left:l.to===id?-l.left:0);
/* Forgoing is a repayment that moves no money: the deficit ends and the bank starts fresh. */
const forgo=(l,a)=>({kind:'repay',forgo:true,loanOf:l.t.id,lender:l.lender,bank:l.to,date:today(),amt:a,desc:bank(l.lender).name+' deficit let go',split:{}});
/* Percentages that would have given each bank what it really kept, from the income of the month the money moved, or the last income. */
function fitPct(l){const I=all().filter(t=>t.kind==='in'&&t.split&&!t.one).sort(byDate),m=I.filter(t=>t.date.slice(0,7)===l.t.date.slice(0,7)),use=m.length?m:I.slice(-1);
  return Object.fromEntries([[l.lender,-l.left],[l.to,l.left]].filter(([k])=>!bank(k).main&&!bank(k).goal).map(([k,d])=>{const g=sum(use,t=>t.split[k]||0),p=bank(k).pct;return[k,g>0?Math.max(0,Math.round(p*(g+d)/g*10)/10):p]}))}
const planPaid=(id)=>all().filter(t=>(t.kind==='out'||t.kind==='in')&&t.plan===id),pledgeGot=p=>(p.pre||0)-(p.skip||0)+sum(planPaid(p.id));
/* A repeating pledge has no total: each date asks for the same amount. `skip` is what was given before its amount last changed. */
const pledgeList=(p,to=addDays(today(),800))=>fifo(p.plan==='rep'?occ(p,p.first,to).map(date=>({date,amt:p.amt})):sched(p.amt,p),pledgeGot(p));
function pledgeSum(p){const nx=pledgeList(p).find(x=>x.left);if(p.plan!=='rep'){const got=pledgeGot(p);return{nx,got,left:Math.max(0,p.amt-got),total:p.amt,year:''}}
  const year=today().slice(0,4),got=sum(planPaid(p.id).filter(t=>t.date.startsWith(year))),left=sum(pledgeList(p,year+'-12-31'),x=>x.left);return{nx,got,left,total:got+left,year}}
const pledgeState=s=>s.left?pct(s.left/s.total*100)+' left':!s.nx||!s.year?'Fulfilled':s.got?s.year+' fulfilled':'Not started';
const pledgeText=(p,s)=>s.year?`${money(p.amt)} ${EVERYDAY[p.every]}. ${s.total?`${money(s.got)} given of ${money(s.total)} for ${s.year}`:''}`:`${money(s.got)} given of ${money(s.total)}${s.left?`, ${money(s.left)} to go`:''}`;
const EVERYDAY={month:'every month',end:'every month end',week:'every week',week2:'every 2 weeks',m3:'every 3 months',m4:'every 4 months',year:'every year',once:'once'};
const plansOf=t=>S.plans.filter(p=>p.type===t&&!p.closed);
function occ(p,a,b){const r=[];for(let i=0;i<600;i++){const d=step(p.first,i,p.every);if(d>b||(p.until&&d>p.until)||(p.every==='once'&&i))break;if(d>=a)r.push(d)}return r}
/* Expected income is a plan, not an entry, so it touches no bank until it is recorded as received. Money that came for a date settles it, unless the entry says that more is on its way. */
const incLeft=(p,d,ex)=>{const l=planPaid(p.id).filter(t=>t.id!==ex&&(p.every==='once'||t.occ===d));return p.done&&(p.every==='once'?Object.keys(p.done).length:p.done[d])||l.some(t=>!t.more)?0:Math.max(0,p.amt-sum(l))};
const incNext=p=>(p.every==='once'?[p.first]:occ(p,addDays(today(),-60),addDays(today(),800))).find(d=>incLeft(p,d));
const incComing=()=>plansOf('inc').map(p=>({p,d:incNext(p)})).filter(x=>x.d).sort((x,y)=>x.d<y.d?-1:1);
/* Everything with a date: bills, pledges, debts, money between banks, goals. */
function events(a,b){
  const E=[],inr=d=>d>=a&&d<=b;
  for(const p of plansOf('rec')){const pd=new Set(planPaid(p.id).map(t=>t.occ));for(const d of occ(p,a,b))E.push({date:d,type:'rec',rep:true,id:p.id,name:p.name,amt:p.amt,bank:bank(p.bank)?.id,paid:pd.has(d)||!!p.done?.[d]})}
  for(const p of plansOf('inc'))for(const d of occ(p,a,b)){const l=incLeft(p,d);E.push({date:d,type:'inc',id:p.id,name:p.name,amt:l||p.amt,who:p.who,inn:true,rep:p.every!=='once',paid:!l})}
  for(const p of plansOf('pledge'))for(const x of pledgeList(p,b))if(inr(x.date))E.push({date:x.date,type:'pledge',id:p.id,name:p.name,amt:x.left||x.amt,bank:bank(p.bank)?.id,paid:!x.left});
  for(const x of debts())for(const i of x.list)if(i.left&&inr(i.date))E.push({date:i.date,type:'debt',id:x.t.id,name:x.d.dir==='owe'?'Pay '+x.d.who:x.d.who+' pays ~us~',amt:i.left,inn:x.d.dir==='owed'});
  for(const l of bankLoans())if(l.due&&inr(l.due))E.push({date:l.due,type:'loan',id:l.id,name:`${bank(l.to).name} pays back ${bank(l.lender).name}`,amt:l.left,own:true});
  for(const g of plansOf('goal')){const left=g.amt-goalGot(g);if(left>0&&inr(g.due))E.push({date:g.due,type:'goal',id:g.id,name:'Goal: '+g.name,amt:left,own:true})}
  return E.sort((x,y)=>x.date<y.date?-1:1)}
const goalMoves=g=>ledger().filter(t=>t.kind==='goal'&&t.goal===g.id);
const goalGot=g=>sum(goalMoves(g),t=>t.split['g:'+g.id]||0);
/* What to put in each month so the target is met on time, counting this month. */
function pace(total,got,gotM,due){const left=total-got,p=today().split('-'),q=due.split('-'),n=Math.max(1,(q[0]-p[0])*12+(q[1]-p[1])+1),per=Math.max(0,Math.ceil((left+gotM)/n/100)*100);return{left:Math.max(0,left),n,per:Math.min(per,Math.max(0,left+gotM)),still:Math.max(0,Math.min(per-gotM,left))}}
const thisM=t=>t.date.startsWith(today().slice(0,7));
const goalPace=g=>pace(g.amt,goalGot(g),sum(goalMoves(g).filter(thisM),t=>t.split['g:'+g.id]||0),g.due);
const expInc=()=>S.bud[today().slice(0,4)]?.income||base(String(+today().slice(0,4)+1)).inc;

/* ---------- views ---------- */
const ICON={home:'M3 11l9-7 9 7v9H3zM10 20v-6h4v6',list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',add:'M12 5v14M5 12h14',plans:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',year:'M4 20V10M10 20V4M16 20v-7M21 20H3',set:'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',money:'M3 7h18v12H3zM3 11h18M16 15h2',more:'M5 12h.01M12 12h.01M19 12h.01',out:'M12 19V5M6 11l6-6 6 6',inn:'M12 5v14M6 13l6 6 6-6',move:'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',day:'M5 6l2 2 3-3M13 7h7M5 16l2 2 3-3M13 17h7',help:'M9 9a3 3 0 115 2c-1 1-2 1.5-2 3M12 18h.01'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
/* A phone's bar has room for five. The pages marked w stand in the menu of a wider screen, and under More on a phone. */
const NAV=[['home','Home'],['money','Money'],['list','Entries','w'],['add','Add'],['plans','Plans'],['year','Year','w'],['set','Settings','w'],['more','More','m']];
function nav(){$('nav').hidden=false;const under=NAV.some(x=>x[2]==='w'&&x[0]===S.tab);$('nav').innerHTML='<div class="nb"><img src="icons/logo.svg" alt="" width="44" height="44"><b>Trac€</b></div>'+NAV.map(([k,n,c=''])=>`<button ${k==='add'?'class="add" data-act="add"':`class="${c}" data-act="tab" data-v="${k}" ${S.tab===k||(k==='more'&&under)?'aria-current="page"':''}`}>${icon(k)}${n}${k==='home'&&!/^(home|news)$/.test(S.tab)&&unread()?'<b class="dot" aria-label="New notifications"></b>':''}</button>`).join('')}
function render(force){
  chatBtn();
  if(S.set===false){if(!S.fresh){S.fresh=true;$('nav').hidden=true;$('app').innerHTML=fresh()}return}
  if(!ready()){
    if(S.err||S.late)$('app').innerHTML=`<div class="brand"><img src="icons/logo.svg" alt="" width="88" height="88"><h1>Trac€</h1></div><p>${esc(S.err||'Your records can’t be reached yet. Check your data connection. This page keeps trying.')}</p>`;
    return}
  if(S.busy&&!force)return;
  if(S.set.setup){$('nav').hidden=true;if(!force&&S.wz===S.set.setup&&(S.dirty||($('app').contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))))return;if(S.wz!==S.set.setup)scrollTo(0,0);S.wz=S.set.setup;$('app').innerHTML=voice(wizard());if($('m_how'))monSum();return}
  nav();
  if(!force&&S.dirty&&(S.tab==='set'||S.tab==='year'))return;
  if(!force&&$('app').contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName))return;
  $('app').innerHTML=voice(waitBar()+({home,money:moneyV,todo:todoV,more:moreV,list,plans,year,set,news}[S.tab])()+helpLink());
  if(S.tab==='year'&&S.plan==='budget')budSum();
}
/* Says what is still only on this phone. It goes by itself, so there is nothing to do unless something was refused. */
const waitN=()=>{const q=cloud.queue(),n=q.length,x=q.filter(v=>v.path.startsWith('tx/')).length;return`${n} ${x===n?(n===1?'entry':'entries'):n===1?'change':'changes'}`};
function waitBar(){
  const q=cloud.queue(),bad=q.some(v=>v.bad),one=q.length===1,see='<button class="link fit" data-act="waits">See them</button>'.replace('them',one?'it':'them');
  if(S.late)return`<div class="note off row"><span><b>No connection.</b> ${q.length?`${waitN()} ${one?'is':'are'} saved on this ${dev()} and ${one?'goes':'go'} by ${one?'itself':'themselves'} when it is back.`:'You can still record entries. They are sent when it is back.'}</span>${q.length?see:''}</div>`;
  return!q.length?'':bad?`<div class="note off row"><span class="err">Something could not be sent.</span>${see}</div>`:`<div class="note off row"><span>Sending ${waitN()} saved on this ${dev()}.</span>${see}</div>`}
const waitName=v=>{const d=v.data||v.base||{},k=v.path.split('/')[0];return k==='tx'?[d.desc||what(norm({...d,id:'w'})),d.amt&&money(d.amt)].filter(Boolean).join(', '):k==='plans'?d.name||'Plan':k==='days'?'Day plan':k==='asks'?'Request':d.like?'Like':d.text?`“${short(d.text)}”`:'Message'};
const helpLink=()=>{const t=S.tab==='set'?S.sp:S.tab==='plans'?S.pv:S.tab;return t!=='home'&&TRACE.TOPIC[t]?`<p style="margin:24px 0 0;text-align:center"><button class="link" data-act="help" data-v="${t}">Questions about this page?</button></p>`:''};
const chargeText=t=>money(t.fee)+(t.tax?`, of which IMTT is ${money(t.tax)}`:'');
const TYPE={in:'Income',out:'Spent',move:'Between banks',skip:'Moved, not counted',borrow:'Between banks',repay:'Between banks',goal:'Between banks',debt:'Moved, borrowed or lent',pay:'Moved, debt payment',xfer:'Moved, between places',count:'Moved, money counted',pocket:'Moved, pocket',env:'Moved, envelope'};
const sign=t=>t.kind==='in'||(t.kind==='debt'&&t.debt.dir==='owe')||(t.kind==='pay'&&t.dir==='owed')?'+':/^(out|debt|pay)$/.test(t.kind)?'-':'';
const what=t=>t.kind==='debt'?(t.debt.dir==='owe'?'Borrowed, to return':'Lent, to come back'):t.kind==='pay'?'Debt payment':t.kind==='goal'?'Goal':t.kind==='xfer'?'Moved':t.kind==='count'?'Money counted':t.kind==='pocket'?(t.back?'Taken back':'Money given'):t.kind==='env'?'Envelope':TYPE[t.kind];
function entry(t){
  const out=t.kind==='out',b=out?bank(t.bank)?.name:'',c=catName(t);
  const bits=[out?[b,c].filter(Boolean).join(', '):t.kind==='in'?c:what(t),t.place,place(t.acc)?.name,many()&&person(t.who)].filter(Boolean);
  return`<button class="strip" data-act="open" data-id="${esc(t.id)}"><span>${esc(t.desc||c||b)}</span>${t.kind==='move'||t.kind==='count'?'':`<span class="num">${sign(t)}${esc(money(t.amt))}</span>`}<small>${esc(bits.join(' · '))}${t.loan&&t.kind!=='borrow'?' · Part borrowed from another bank':''}${t.fee?' · '+(payName(t.ty,t.acc)?esc(payName(t.ty,t.acc))+' charge ':'Charge ')+esc(money(t.fee)):''}${t.rc?.length?' · Receipt attached':''}${needs(t)?' · <span class="err">Receipt missing</span>':''}${t.note?` · “${esc(t.note)}”`:''}${saidN('tx:'+t.id)}${cloud.waits('tx/'+t.id)?' · <b>Waiting to be sent</b>':''}</small></button>`}
const needs=t=>!t.hist&&!t.feeOf&&!t.count&&t.kind==='out'&&bank(t.bank)?.rcp&&!t.rc?.length;
const evRow=(e,edit)=>`<button class="strip" data-act="ev" data-v="${esc(e.type)}" data-id="${esc(e.id)}" data-d="${e.date}" data-amt="${e.amt}" ${e.paid?'disabled':''}><span>${esc(e.name)}</span><span class="num">${e.inn?'+':''}${esc(money(e.amt))}</span><small class="${!e.paid&&e.date<today()?'err':''}">${e.paid?'Done, '+esc(nice(e.date)):esc(e.type==='inc'?when(e.date).replace('Due','Expected'):when(e.date))}${e.who&&S.people.length>1?' · '+esc(person(e.who)):''}${e.bank?' · '+esc(bank(e.bank).name):''}</small></button>`;
const pct=x=>x>0&&x<1?'<1%':Math.round(x)+'%';
const prog=(got,total,red)=>`<span class="bar"><i class="${red?'r':''}" style="width:${total?Math.min(100,Math.max(0,got/total*100)):0}%"></i></span>`;
/* ---------- what needs someone: one list, which Home counts in one row ---------- */
const DUE=b=>`<div class="due"><div class="row">${b}</div></div>`;
function needList(B){
  const d=today(),l=drafts().map(x=>({n:'Finish '+draftName(x),h:draftCard(x)}));
  for(const a of toAnswer())l.push({n:person(a.by)+' '+askText(a),h:DUE(`<span>${esc(person(a.by))} ${esc(askText(a))}</span><button class="fit" data-act="news">Answer</button>`)});
  for(const w of openWants())l.push({n:wantText(w),h:DUE(`<span>${esc(wantText(w))}</span><button class="fit" data-act="want" data-id="${esc(w.id)}">Answer</button>`)});
  for(const b of banks().filter(b=>B[b.id]<0))l.push({n:b.name+' is below zero',h:DUE(`<div><small>${esc(b.name)} is below zero</small><div class="num">${esc(money(B[b.id]))}</div></div><button class="fit" data-act="cover" data-id="${esc(b.id)}">Fix this</button>`)});
  for(const b of banks().filter(b=>b.inv)){const o=invoices(b.id).filter(i=>i.paid<i.amt),v=sum(o,i=>i.amt-i.paid);if(o.length)l.push({n:`Pay ${b.name.toLowerCase()} ${money(v)}`,h:DUE(`<div><small>${esc(b.name)} to pay, ${o.length} open invoice${o.length>1?'s':''}</small><div class="num">${esc(money(v))}</div></div><button class="fit" data-act="pay" data-id="${esc(b.id)}">Pay ${esc(b.name.toLowerCase())}</button>`)})}
  if(ledger().length&&loose())l.push({n:'Say where your money is',h:looseCard()});
  return l}
/* Everything dated that is late or falls in the next two weeks. Home counts what is late or due within a week, and income only once its day has come. */
const dueSoon=()=>{const d=today();return[...events('2000-01-01',addDays(d,-61)).filter(e=>!e.rep),...events(addDays(d,-60),addDays(d,14))].filter(e=>!e.paid&&e.type!=='goal')};
const dueNow=e=>e.date<=(e.inn?today():addDays(today(),6));
const guarEnds=()=>plansOf('own').filter(p=>p.until>=today()&&p.until<=addDays(today(),30));
function needCard(B){
  const l=[...needList(B).map(x=>x.n),...dueSoon().filter(dueNow).map(e=>`${e.name} ${money(e.amt)}`),...guarEnds().map(p=>`${p.name}: guarantee ends soon`)],n=l.length;
  return n?`<button class="due needs" data-act="tab" data-v="todo"><b>${n===1?'1 thing needs you':n+' things need you'}</b>${CHEV}<small>${esc(l.slice(0,3).join(', '))}</small></button>`:''}
function todoV(){
  const B=balances(),l=needList(B),up=dueSoon(),g=guarEnds(),L=bankLoans();
  return`<div class="back"><button data-act="tab" data-v="home">Back</button><h2>What needs you</h2></div>${l.map(x=>x.h).join('')}${l.length||up.length||g.length||L.length?'':'<p class="dim">Nothing right now.</p>'}
  ${up.length?`<h2>Due soon</h2><div class="strips">${up.slice(0,12).map(e=>evRow(e)).join('')}</div>${up.length>12?`<button data-act="pv" data-v="cal" style="margin-top:10px">See all ${up.length}</button>`:''}`:''}
  ${g.length?`<h2>Guarantee ending soon</h2><div class="strips">${g.map(ownRow).join('')}</div>`:''}
  ${L.length?`<h2>To put back in ~our~ banks</h2><div class="strips">${L.map(loanRow).join('')}</div>`:''}`}
const SHORT=[['add','out','Spent'],['income','inn','Income'],['movepick','move','Move'],['pv','day','Plan the day','day']];
const more=(t,n,v)=>`<div class="sec"><h2>${t}</h2><button class="link fit" data-act="tab" data-v="${v}">${n}</button></div>`;
/* Home answers three things: how much there is, what needs someone, and what happened last. All else has a page of its own. */
function home(){
  const B=balances(),tot=Object.values(B).reduce((a,b)=>a+b,0),mb=mainBank(),sh=shorts(),on=ledger().length,can=on?Math.min(B[mb.id]-floor(mb.id),canSpend()):0;
  const bk=[mb,...banks().filter(b=>b.id!==mb.id).sort((a,b)=>B[b.id]-B[a.id])],last=all().filter(t=>t.kind!=='skip'&&!t.feeOf).sort((a,b)=>byDate(b,a)).slice(0,5);
  return two(`<section class="hero ${money(tot).length>7?'long':''}"><div class="top"><img src="icons/logo.svg" alt="" width="36" height="36"><b>Trac€</b><i></i>${chatOn()?`<button class="bell fit" id="chath" data-act="chat">${chatFace()}</button>`:''}${bell()}</div><p>All ~our~ money</p><h1 class="big ${tot<0?'neg':''}">${esc(money(tot))}</h1>${can>0?`<p class="dim">You can spend ${esc(money(can))} from ${esc(mb.name)}</p>`:''}</section>
  <div class="short">${SHORT.map(([a,k,n,v])=>`<button data-act="${a}" ${v?`data-v="${v}"`:''}><span>${icon(k)}</span>${n}</button>`).join('')}</div>${needCard(B)}
  ${more('Split banks','See all '+banks().length,'money')}<div class="banks">${bk.map(b=>{const v=money(B[b.id]);return`<button data-act="bank" data-id="${esc(b.id)}"><small>${esc(b.name)}</small><span class="num ${B[b.id]<0?'neg':''}" style="--n:${v.length}">${esc(v)}</span>${sh[b.id]?`<small class="err">${esc(money(sh[b.id]))} short</small>`:''}</button>`}).join('')}</div>${on?'':startNote()}`,
  `${more('Latest','See all','list')}<div class="strips last">${last.map(entry).join('')||'<div class="strip dim">Nothing recorded yet</div>'}</div>`)}
const startNote=()=>`<p class="dim" style="margin-top:12px">The banks start at zero. Add your next income and it splits by itself, or enter what you already hold.</p><button data-act="recon">Enter what ~we~ hold now</button>`;
/* ---------- money: what it is for, where it is, and pockets. A phone shows one at a time, a computer all of them. ---------- */
function moneyV(){
  const B=balances(),max=Math.max(1,...banks().map(b=>Math.abs(B[b.id]))),sh=shorts(),L=bankLoans(),K=pockets(),v=S.mv==='pocket'&&!K.length?'bank':S.mv;
  const inP=inPockets(B),inG=sum(Object.entries(B).filter(([k])=>k.startsWith('g:')),x=>x[1]),D=debts(),owe=sum(D.filter(x=>x.d.dir==='owe'),x=>x.left),owed=sum(D.filter(x=>x.d.dir==='owed'),x=>x.left);
  const notes=[inG&&`${money(inG)} is set aside for goals`,inP>0&&`${money(inP)} is in pockets`,owe&&`~we~ owe ${money(owe)} to others`,owed&&`others owe ~us~ ${money(owed)}`].filter(Boolean).join(', ').replace(/^~we~/,'~We~').replace(/^o/,'O'),sec=(k,h)=>`<section class="msec${v===k?' on':''}">${h}</section>`;
  const bk=sec('bank',`<h2>What it is for: split banks</h2><div class="strips">${banks().map(b=>`<button class="strip" data-act="bank" data-id="${esc(b.id)}"><span>${esc(b.name)}</span>${M(B[b.id])}${prog(Math.abs(B[b.id]),max,B[b.id]<0)}${sh[b.id]?`<small class="err">${esc(money(sh[b.id]))} short. It should hold ${esc(money(should(b.id,B)))}</small>`:''}${floor(b.id)?`<small>${esc(money(floor(b.id)))} is locked</small>`:''}${envLine(b.id,B)}</button>`).join('')}</div>${banks().length>1&&banks().some(b=>B[b.id]>0)?'<button data-act="shift" style="margin-top:10px;width:100%">Move money between split banks</button>':''}${ledger().length?'':startNote()}${L.length?`<h2>To put back in ~our~ banks</h2><div class="strips">${L.map(loanRow).join('')}</div>`:''}`);
  const pl=sec('place',ledger().length?wherePanel():`<h2>Where the money is</h2><p class="dim">Each account, wallet and cash place shows here once ~we~ have recorded money.</p>`),pk=K.length?sec('pocket',`<h2>Pockets</h2><div class="strips">${K.map(pocketRow).join('')}</div><button data-act="sect" data-v="pockets" style="margin-top:10px;width:100%">Add a pocket or change one</button>`):'';
  return`<h1 class="t">Money</h1>${notes?`<p class="dim">${esc(notes)}.</p>`:''}<div class="seg msegs">${[['bank','What it is for'],['place','Where it is'],...(K.length?[['pocket','Pockets']]:[])].map(([k,n])=>`<button data-act="mv" data-v="${k}" aria-pressed="${v===k}">${n}</button>`).join('')}</div>${two(bk,pl+pk)}`}
/* ---------- more: on a phone, the way to the pages that the bar has no room for ---------- */
const moreV=()=>`<h1 class="t">More</h1><div class="strips">${[['tab','list','list','Entries','Search, change or share what was recorded'],['tab','year','year','Year','How it went, spending and the budget'],['tab','set','set','Settings','Banks, places, people, this phone'],['sect','help','help','Help and questions','How things work']].map(([a,v,k,n,d])=>`<button class="strip menu ico" data-act="${a}" data-v="${v}">${icon(k)}<span>${n}</span>${CHEV}<small>${d}</small></button>`).join('')}</div>`;
/* Two parts that stand under each other on a phone and side by side on a wide screen. */
const two=(l,r)=>`<div class="two"><div>${l}</div>${r?`<div>${r}</div>`:''}</div>`;
/* ---------- tips: guide.js writes them, this shows one at a time ---------- */
const HID='family-tips',NOTIPS='family-tips-off';
const tipsHid=()=>{try{const o=JSON.parse(localStorage[HID]||'{}'),t=today();return Object.fromEntries(Object.entries(o).filter(x=>x[1]>t))}catch{return{}}};
const guideKit=()=>({S,today,addDays,step,days,nice,money,sum,group,balances,bank,banks,mainBank,split,plansOf,pledgeList,debts,goalPace,goalGot,all,isExp,cat,catTop,places,needIn,comingIn,everyday,
  ...(typeof payCost==='function'&&{payCost,PAY,payName})});
/* A tip must never stop a page from opening. */
function tipList(){try{const h=tipsHid();return TRACE.tips(guideKit()).filter(t=>!h[t.key]).slice(0,8)}catch(e){console.error(e);return[]}}
function tipCard(){
  if(localStorage[NOTIPS])return'';const l=tipList();if(!l.length)return'';const i=(S.ti||0)%l.length,t=l[i];
  return`<section class="panel says" aria-label="A tip from Trac€"><h3>${esc(t.head)}</h3><p>${esc(t.text)}</p>${t.button?`<button data-act="tipgo" data-id="${esc(t.key)}">${esc(t.button)}</button>`:''}<div class="row"><button class="link" data-act="tipok" data-id="${esc(t.key)}">Got it</button>${l.length>1?`<button class="link fit" data-act="tipnext">Next tip</button>`:''}</div></section>`}
const loanRow=l=>`<button class="strip" data-act="ev" data-v="loan" data-id="${esc(l.id)}"><span>${esc(bank(l.to).name)} owes ${esc(bank(l.lender).name)}</span>${M(l.left)}<small class="${l.due&&l.due<today()?'err':''}">${esc(l.t.desc)} · ${l.due?esc(when(l.due)):selfPays(l)?'The next income pays it back':'No date set'}</small></button>`;
const goalRow=g=>{const p=goalPace(g),got=goalGot(g);return`<button class="strip" data-act="goal" data-id="${esc(g.id)}"><span>${esc(g.name)}</span><span class="num">${esc(money(got))} of ${esc(money(g.amt))}</span>${prog(got,g.amt)}<small class="${p.left&&g.due<today()?'err':''}">${p.left?(p.still?`Put in ${esc(money(p.still))} more this month to be on time`:'On track this month')+' · by '+esc(nice(g.due)):'Reached'}</small></button>`};
/* Share of money really spent, beside the share each bank gets from the split. */
function going(){
  const k=S.per==='m'?today().slice(0,7):today().slice(0,4),O=all().filter(t=>t.kind==='out'&&t.date.startsWith(k)),T=sum(O),g=group(O,t=>String(t.bank).startsWith('g:')?'goals':t.bank),sp=split(100000,banks()),rows=banks().map(b=>({n:b.name,a:T?(g[b.id]||0)/T*100:0,p:sp[b.id]/1000}));
  if(g.goals)rows.push({n:'Goals bought',a:g.goals/T*100,p:null});const mx=Math.max(1,...rows.flatMap(r=>[r.a,r.p||0]));
  const c=Object.entries(group(O.filter(isExp),t=>catTop(t.cat)?.id||'other')).sort((a,b)=>b[1]-a[1]);
  return[`<h2>Where ~our~ money goes</h2><div class="panel"><div class="seg" style="margin-bottom:14px"><button data-act="per" data-v="m" aria-pressed="${S.per==='m'}">This month</button><button data-act="per" data-v="y" aria-pressed="${S.per==='y'}">This year</button></div>
  ${T?`<div class="key"><span><i></i>Really spent</span><span><i class="in"></i>~Our~ split</span></div>${rows.map(r=>`<div class="cmp"><span>${esc(r.n)}</span><small>${pct(r.a)} spent${r.p==null?'':', '+pct(r.p)+' in the split'}</small><span class="bar"><i style="width:${r.a/mx*100}%"></i></span>${r.p==null?'':`<span class="bar"><i class="in" style="width:${r.p/mx*100}%"></i></span>`}</div>`).join('')}
  <small>Of the ${esc(money(T))} spent. Shares in the split are out of the full income. Money still in a bank is not counted as spent.</small>`:'<p class="dim" style="margin:0">Nothing spent yet in this time.</p>'}</div>`,
  c.length?`<h2>Inside expenses</h2><div class="strips">${c.slice(0,8).map(([id,v])=>`<button class="strip" data-act="catd" data-id="${esc(id)}" data-v="${k}"><span>${esc(cat(id)?.name||'Other')}</span><span class="num">${pct(v/T*100)}</span><small>${esc(money(v))} spent</small></button>`).join('')}</div>`:'']}
const opts=(l,v)=>l.map(([k,n])=>`<option value="${esc(k)}" ${String(k)===String(v??'')?'selected':''}>${esc(n)}</option>`).join('');
const peopleOpts=()=>S.people.map(p=>[p.id,p.name]);
function filtered(){const f=S.f,q=f.q.toLowerCase();return all().filter(t=>(!q||[t.desc,t.place,t.note,catName(t),bank(t.bank)?.name].join(' ').toLowerCase().includes(q))&&(!f.who||t.who===f.who)&&(!f.bank||(t.split?t.split[f.bank]||t.bank===f.bank:t.bank===f.bank))&&(!f.cat||(t.kind==='out'&&(t.cat===f.cat||catTop(t.cat)?.id===f.cat)))&&(!f.m||t.date.startsWith(f.m))&&(!f.miss||needs(t))).sort((a,b)=>byDate(b,a))}
function months(){const m=[...new Set(all().map(t=>t.date.slice(0,7)))].sort().reverse();return[...years().map(y=>[y,'All of '+y]),...m.map(m=>[m,MON[+m.slice(5)-1]+' '+m.slice(0,4)])]}
function list(){
  const f=S.f;
  return`<h1 class="t">Entries</h1><div class="stackf"><input id="q" type="search" placeholder="Search" aria-label="Search entries" value="${esc(f.q)}">
  <div class="row"><select id="fm" aria-label="Month">${opts([['','All months'],...months()],f.m)}</select>${many()?`<select id="fw" aria-label="Person">${opts([['','Everyone'],...peopleOpts(),...pockets().map(p=>['k:'+p.id,p.name])],f.who)}</select>`:''}</div>
  <div class="row"><select id="fb" aria-label="Bank">${opts([['','All banks'],...banks().map(b=>[b.id,b.name])],f.bank)}</select><select id="fc" aria-label="Category">${opts([['','All categories'],...catList()],f.cat)}</select></div>
  ${all().some(needs)||f.miss?`<label class="ck"><input id="fx" type="checkbox" ${f.miss?'checked':''}>Only those missing a receipt</label>`:''}</div><div id="rows">${rows()}</div>`}
function rows(){
  const l=filtered(),o=l.filter(t=>t.kind==='out'),i=l.filter(t=>t.kind==='in');let h=`<p class="dim" style="margin:14px 0 0">${l.length} entries. In ${esc(money(sum(i)))}, out ${esc(money(sum(o)))}.</p>`,d='';
  const cut=l.slice(0,S.f.n);
  cut.forEach(t=>{if(t.date!==d){h+=(d?'</div>':'')+`<p class="day">${esc(nice(t.date))}</p><div class="strips">`;d=t.date}h+=entry(t)});
  return h+(d?'</div>':'')+(l.length>cut.length?`<button data-act="more" style="margin-top:14px;width:100%">Show more</button>`:'')}

/* ---------- plans ---------- */
function plans(){
  if(S.pv==='need')return needV();
  const seg=[['cal','Calendar'],['day','Plan the day'],['debt','Debts'],['pledge','Pledges'],['goal','Goals'],['own','Assets']].map(([k,n])=>`<button data-act="pv" data-v="${k}" aria-pressed="${S.pv===k}">${n}</button>`).join('');
  return`<div class="seg six" style="margin:4px 0 18px">${seg}</div>`+({cal,day:dayV,debt:debtV,pledge:pledgeV,goal:goalV,own:ownV}[S.pv])()}
/* ---------- what we need for a period: unpaid bills, pledges and debts, late ones included when it starts today ---------- */
const monthName=m=>MON[+m.slice(5)-1]+' '+m.slice(0,4);
function span(k){const t=today();if(/^w\d$/.test(k))return[t,addDays(t,7*k[1]-1)];if(k==='m1')return[t,addDays(step(t,1,'month'),-1)];if(k.startsWith('d:'))return[t,k.slice(2)<t?t:k.slice(2)];return[k===t.slice(0,7)?t:k+'-01',step(k+'-01',0,'end')]}
const must=e=>!e.paid&&!e.inn&&!e.own;
const lateAll=()=>{const t=today();return[...events('2000-01-01',addDays(t,-61)).filter(e=>!e.rep),...events(addDays(t,-60),addDays(t,-1))]},lateOnes=()=>lateAll().filter(must);
const comingIn=([a,b])=>[...(a===today()?lateAll():[]),...events(a,b)].filter(e=>e.type==='inc'&&!e.paid);
const needIn=([a,b])=>[...(a===today()?lateOnes():[]),...events(a,b).filter(must)];
/* What the calendar bills come to in one month, for each main category. */
function billsMonthly(){const bill={};for(const p of plansOf('rec'))if(hasCat(p.bank)&&p.every!=='once'&&!(p.until&&p.until<today())){const c=topId({cat:p.cat});bill[c]=(bill[c]||0)+Math.round(p.amt*(PERMONTH[p.every]||1))}return bill}
/* The part of the budget that has no date, such as groceries, for a number of days. */
function everyday(y,n){const b=S.bud[y]?.cats;if(!b)return 0;const g={},bill=billsMonthly();for(const k in b){const c=topId({cat:k});g[c]=(g[c]||0)+b[k]}return Math.round(Object.entries(g).reduce((t,[c,v])=>t+Math.max(0,v-(bill[c]||0)),0)*n*12/365/100)*100}
const needRow=()=>`<button class="strip menu" style="border-radius:10px" data-act="need"><span>What ~we~ need in the next week</span><span class="num">${esc(money(sum(needIn(span('w1')))))}</span><small>${(c=>c?`Income expected: ${esc(money(c))}. `:'')(sum(comingIn(span('w1'))))}Tap for 2 weeks, 3 weeks, a month, or up to a date</small></button>`;
const NEEDS=[['w1','1 week'],['w2','2 weeks'],['w3','3 weeks'],['m1','1 month']];
/* Says why a longer choice can give the same amount, and what comes next. */
function needNote(k,E,a,b){
  const i=NEEDS.findIndex(x=>x[0]===k),same=i>0&&NEEDS.slice(0,i).find(([j])=>needIn(span(j)).length===E.length),nx=events(addDays(b,1),addDays(b,400)).find(must),l=[];
  if(same&&E.length)l.push(`The same as ${same[1]}, because nothing more is due from ${nice(addDays(span(same[0])[1],1))} to ${nice(b)}.`);
  if(nx)l.push(`Next after that: ${nx.name}, ${money(nx.amt)} on ${nice(nx.date)}.`);
  return l.length?`<p style="margin:8px 0 0">${esc(l.join(' '))}</p>`:''}
function needV(){
  const t=today(),k=S.nd,[a,b]=span(k),now=a===t,E=needIn([a,b]),n=days(a,b)+1,ev=everyday(a.slice(0,4),n),dated=sum(E),tot=dated+(S.nx?ev:0),late=E.filter(e=>e.date<t),mb=mainBank(),B=balances(),by={};
  for(const e of E){const i=e.bank||mb.id;by[i]=(by[i]||0)+e.amt}if(S.nx&&ev)by[mb.id]=(by[mb.id]||0)+ev;
  const I=comingIn([a,b]),share=split(sum(I),banks()),inn=sum(events(a,b).filter(e=>!e.paid&&e.type==='debt'&&e.inn)),before=now?0:sum(needIn([t,addDays(a,-1)])),months=Array.from({length:13},(_,i)=>step(t.slice(0,8)+'01',i,'month').slice(0,7));
  return`<div class="back"><button data-act="pv" data-v="cal">Back</button><h2>What ~we~ need</h2></div>
  ${[NEEDS.map(([v,x])=>[v,x]),months.slice(1,4).map(m=>[m,monthName(m)])].map((l,i)=>`<small>${i?'A whole month':'From today'}</small><div class="seg need">${l.map(([v,x])=>`<button data-act="nd" data-v="${v}" aria-pressed="${k===v}">${x}<b>${esc(money(sum(needIn(span(v)))))}</b></button>`).join('')}</div>`).join('')}
  <div class="row"><label>Another month<select id="nm">${opts([...(months.indexOf(k)>3||k===months[0]?[]:[['','Choose']]),...months.filter((m,i)=>!i||i>3).map(m=>[m,`${m===months[0]?'Rest of ':''}${monthName(m)}, ${money(sum(needIn(span(m))))}`])],k)}</select></label><label>Up to a date<input id="ndate" type="date" min="${t}" value="${k.startsWith('d:')?esc(b):''}"></label></div>
  <p class="dim" style="margin:20px 0 0">${now?'From today':esc(nice(a))} to ${esc(nice(b))}</p><div class="big">${esc(money(tot))}</div>${needNote(k,E,a,b)}
  ${late.length?`<p class="err" style="margin:6px 0 0">${esc(money(sum(late)))} of it is already late.</p>`:''}${before?`<p class="dim" style="margin:6px 0 0">Before then you also need ${esc(money(before))}.</p>`:''}${inn?`<p class="dim" style="margin:6px 0 0">${esc(money(inn))} should come back to you in this time. It is not taken off.</p>`:''}
  ${I.length?`<p style="margin:6px 0 0">Income expected in this time: <b>${esc(money(sum(I)))}</b></p>`:''}
  ${ev?`<label class="ck"><input type="checkbox" id="nx" ${S.nx?'checked':''}>Add everyday spending from ~our~ budget, about ${esc(money(ev))}</label>`:''}
  ${Object.keys(by).length?`<h2>Which bank pays</h2><div class="strips">${Object.entries(by).sort((x,y)=>y[1]-x[1]).map(([i,v])=>{const h=B[i]||0,s=v-h,y=share[i]||0;return`<div class="strip"><span>${esc(bank(i)?.name||'')}</span>${M(v)}<small class="${now&&s>y?'err':''}">Holds ${esc(money(h))} now${now?s>0?`, ${esc(money(s))} short`:', enough':''}${y&&(s>0||!now)?`. Expected income brings ${esc(money(y))}${now?s>y?`, still ${esc(money(s-y))} short`:', which covers it':''}`:''}</small></div>`}).join('')}</div>`:''}
  <h2>What is due</h2>${E.length?`<div class="strips">${E.map(e=>evRow(e)).join('')}</div>`:'<p class="dim">Nothing with a date falls in this time.</p>'}
  ${I.length?`<h2>Income coming</h2><div class="strips">${I.map(e=>evRow(e)).join('')}</div><p class="dim" style="margin-top:8px">Not in your banks yet. Tap one when it arrives.</p>`:''}
  <p class="dim" style="margin-top:12px">The big amount counts bills, pledges and debts on the calendar. Expected income is not taken off it, and money for goals and transfer charges is not in it.</p>
  <div class="row"><button data-act="plan" data-v="rec">Add a bill</button><button data-act="plan" data-v="inc">Add income coming</button></div>`}
const tiny=c=>c>=100000?(c/100000).toFixed(1).replace('.0','')+'k':String(Math.round(c/100));
function cal(){
  const m=S.cm||=today().slice(0,7),[y,k]=m.split('-').map(Number),n=new Date(y,k,0).getDate(),lead=(new Date(y,k-1,1).getDay()+6)%7,a=m+'-01',b=m+'-'+pad(n);
  const E=events(a,b).filter(e=>!S.ct||e.type===S.ct),by={};for(const e of E)(by[e.date]??=[]).push(e);
  const toPay=E.filter(e=>!e.paid&&!e.inn&&!e.own),comes=E.filter(e=>!e.paid&&e.inn),mb=mainBank(),fromX=sum(toPay.filter(e=>e.bank===mb.id)),show=S.cd&&S.cd.startsWith(m)?by[S.cd]||[]:E;
  let g='';for(let i=0;i<lead;i++)g+='<span></span>';
  for(let i=1;i<=n;i++){const d=m+'-'+pad(i),l=by[d]||[],o=sum(l.filter(e=>!e.paid&&!e.inn)),inn=sum(l.filter(e=>!e.paid&&e.inn));g+=`<button data-act="day" data-v="${d}" aria-pressed="${S.cd===d}" class="${d===today()?'now ':''}${o&&d<today()?'late':''}" aria-label="${esc(nice(d))}${l.length?', '+l.length+' due':''}"><span>${i}</span>${o?`<b>${tiny(o)}</b>`:inn?`<b>+${tiny(inn)}</b>`:l.length?'<b>done</b>':''}</button>`}
  const C=incComing(),R=plansOf('rec').sort(byName),sug=suggest();
  return two(needRow()+`<div class="row" style="margin-top:14px"><button class="fit" data-act="cm" data-v="-1" aria-label="Month before">Back</button><h3 style="text-align:center">${MON[k-1]} ${y}</h3><button class="fit" data-act="cm" data-v="1" aria-label="Month after">Next</button></div>
  <select id="ct" aria-label="Show" style="margin:12px 0">${opts([['','Show everything'],['rec','Only bills'],['pledge','Only pledges'],['debt','Only debts'],['inc','Only income coming'],['goal','Only goals']],S.ct)}</select>
  <div class="cal">${['M','T','W','T','F','S','S'].map(x=>`<small>${x}</small>`).join('')}${g}</div>
  <div class="panel" style="margin-top:14px"><div class="row"><div><small>Still to pay</small><br>${M(sum(toPay))}</div><div><small>Expected in</small><br>${M(sum(comes))}</div></div>${fromX?`<small>${esc(money(fromX))} of it comes from ${esc(mb.name)}, which holds ${esc(money(balances()[mb.id]))} now.</small>`:''}</div>`,`<h2>${S.cd&&S.cd.startsWith(m)?esc(nice(S.cd)):'This month’s dates'}</h2>${show.length?`<div class="strips">${show.map(e=>evRow(e)).join('')}</div>`:'<p class="dim">Nothing is due.</p>'}
  <h2>Income coming</h2>${C.length?`<div class="strips">${C.map(({p,d})=>`<button class="strip" data-act="plan" data-v="inc" data-id="${esc(p.id)}"><span>${esc(p.name)}</span>${M(incLeft(p,d))}<small class="${d<today()?'err':''}">${esc(when(d).replace('Due','Expected'))}${p.every==='once'?'':', '+esc(EVERYDAY[p.every])}${S.people.length>1?' · '+esc(person(p.who)):''}</small></button>`).join('')}</div>`:'<p class="dim">Add money you expect, such as a salary or a customer who will pay. It stays out of your banks until you mark it as received.</p>'}
  <button class="pri" data-act="plan" data-v="inc" style="width:100%;margin-top:12px">Add income coming</button>
  <h2>Bills that repeat</h2>${R.length?`<div class="strips">${R.map(p=>`<button class="strip" data-act="plan" data-v="rec" data-id="${esc(p.id)}"><span>${esc(p.name)}</span>${M(p.amt)}<small>${esc(EVERYDAY[p.every].replace(/^./,c=>c.toUpperCase()))} from ${esc(nice(p.first))} · ${esc(bank(p.bank).name)}</small></button>`).join('')}</div>`:'<p class="dim">Add rent, ZESA, security and other bills, and they appear on the calendar and on Home when due.</p>'}
  <button class="pri" data-act="plan" data-v="rec" style="width:100%;margin-top:12px">Add a bill</button>
  ${sug.length?`<h3 style="margin:22px 0 10px">Found in your records</h3><div class="strips">${sug.map((s,i)=>`<button class="strip" data-act="sug" data-v="${i}"><span>${esc(s.name)}</span>${M(s.amt)}<small>About day ${s.day} of the month · Tap to add</small></button>`).join('')}</div>`:''}`)}
/* Payments with the same name in at least five months, about once a month. */
function suggest(){const g={},mid=l=>l.sort((a,b)=>a-b)[l.length>>1];for(const t of all().filter(t=>t.kind==='out'&&!t.approx&&!t.feeOf&&days(t.date,today())<370)){const k=low(t.desc).replace(/s$/,'');(g[k]??=[]).push(t)}
  return Object.values(g).filter(l=>{const m=new Set(l.map(t=>t.date.slice(0,7))).size;return m>=5&&l.length/m<=1.5&&!plansOf('rec').some(p=>low(p.name).replace(/s$/,'')===low(l[0].desc).replace(/s$/,''))}).map(l=>({name:l[0].desc.trim(),amt:mid(l.map(t=>t.amt)),day:mid(l.map(t=>+t.date.slice(8))),bank:l[0].bank,cat:l[0].cat})).sort((a,b)=>b.amt-a.amt).slice(0,8)}
const intText=d=>({val:`${money((+d.int||0)*100)} interest`,pct:`${d.int}% interest`,pctm:`${d.int}% interest a month`}[d.itype]||'no interest');
function debtV(){
  const D=debts(),L=bankLoans(),sec=(dir,title,none,btn)=>{const l=D.filter(x=>x.d.dir===dir&&x.left),old=D.filter(x=>x.d.dir===dir&&!x.left);return`<h2>${title}</h2>${l.length?`<div class="big" style="font-size:40px;margin-bottom:12px">${esc(money(sum(l,x=>x.left)))}</div>`:''}${l.length||old.length?`<div class="strips">${[...l,...old].map(x=>{const nx=x.list.find(i=>i.left);return`<button class="strip" data-act="debt" data-id="${esc(x.t.id)}"><span>${esc(x.d.who)}</span><span class="num">${x.left?esc(money(x.left)):'Settled'}</span>${prog(x.paid,x.total)}<small>${esc(money(x.t.amt))}, ${esc(intText(x.d))}</small>${x.left?`<small class="${nx&&nx.date<today()?'err':''}">${nx?esc(when(nx.date))+': '+esc(money(nx.left)):'No date set'}</small>`:''}</button>`}).join('')}</div>`:`<p class="dim">${none}</p>`}<button data-act="newdebt" data-v="${dir}" style="margin-top:12px;width:100%">${btn}</button>`};
  return sec('owe','~We~ owe (creditors)','~We~ owe nobody.','Add money ~we~ borrowed')+sec('owed','Owed to ~us~ (debtors)','Nobody owes ~us~.','Add money ~we~ lent')+`<h2>Between ~our own~ banks</h2>${L.length?`<div class="strips">${L.map(loanRow).join('')}</div>`:'<p class="dim">No bank has borrowed from another.</p>'}`}
function pledgeV(){
  const P=plansOf('pledge'),inc=expInc()||1,sp=split(Math.round(inc),banks()),per=p=>p.plan==='rep'?{per:pledgeList(p).some(x=>x.left)?Math.round(p.amt*(PERMONTH[p.every]||1)):0}:p.due||p.first?pace(p.amt,pledgeGot(p),sum(planPaid(p.id).filter(thisM)),p.plan==='inst'?step(p.first,(+p.n||1)-1,p.every):p.due||today()):null;
  const need={};for(const p of P){const x=per(p),b=bank(p.bank).id;if(x)need[b]=(need[b]||0)+x.per}
  return`<h1 class="t">Partnerships and pledges</h1>${Object.entries(need).filter(x=>x[1]).map(([b,v])=>`<div class="panel" style="margin-bottom:12px"><b>${esc(bank(b).name)} needs ${esc(money(v))} a month for pledges</b><br><small>That is ${pct(v/inc*100)} of the ${esc(money(Math.round(inc/100)*100))} income ~we~ expect. The split gives ${esc(bank(b).name)} ${esc(money(sp[b]))} a month${sp[b]<v?`, <span class="err">${esc(money(v-sp[b]))} too little</span>`:', which is enough'}.</small></div>`).join('')}
  ${P.length?`<div class="strips">${P.map(p=>{const s=pledgeSum(p),nx=s.nx,x=per(p);return`<button class="strip" data-act="pledge" data-id="${esc(p.id)}"><span>${esc(p.name)}</span><span class="num">${esc(pledgeState(s))}</span>${prog(s.got,s.total)}<small>${esc(pledgeText(p,s))}</small>${nx?`<small class="${nx.date<today()?'err':''}">${esc(when(nx.date))}${x&&x.per?` · ${esc(money(x.per))} a month, ${pct(x.per/inc*100)} of income`:''}</small>`:''}</button>`}).join('')}</div>`:'<p class="dim">Add what you have pledged at church or elsewhere. The app shows how much is left and reminds you of each date.</p>'}
  <button class="pri" data-act="plan" data-v="pledge" style="width:100%;margin-top:12px">Add a pledge</button>${P.length?'<button data-act="pcal" style="width:100%;margin-top:10px">See pledges on the calendar</button>':''}`}
function goalV(){const G=plansOf('goal'),old=S.plans.filter(p=>p.type==='goal'&&p.closed);return`<h1 class="t">Goals</h1>${G.length?`<div class="strips">${G.map(goalRow).join('')}</div>`:'<p class="dim">Saving for a vehicle, a TV or something else? Set the amount and the date, and the app tells you how much to put in each month.</p>'}<button class="pri" data-act="plan" data-v="goal" style="width:100%;margin-top:12px">Add a goal</button>${old.length?`<h2>Finished</h2><div class="strips">${old.map(g=>`<div class="strip"><span>${esc(g.name)}</span>${M(g.amt)}</div>`).join('')}</div>`:''}`}

/* ---------- assets: things bought and kept, with the receipt ready for a guarantee claim ---------- */
const ownOf=tx=>S.plans.find(p=>p.type==='own'&&p.tx===tx);
const guar=p=>!p.until?'':p.until<today()?`Guarantee ended ${nice(p.until)}`:`Guarantee until ${nice(p.until)}`+(days(today(),p.until)<=60?`, ${days(today(),p.until)||'last day today'}${days(today(),p.until)===1?' day left':days(today(),p.until)?' days left':''}`:'');
const ownRow=p=>`<button class="strip" data-act="own" data-id="${esc(p.id)}"><span>${esc(p.name)}</span>${p.amt?M(p.amt):'<span></span>'}<small>${esc([p.place,p.date&&nice(p.date)].filter(Boolean).join(' · '))||'No details yet'}</small><small class="${p.until&&p.until>=today()&&days(today(),p.until)<=30?'err':''}">${esc([guar(p)||'No guarantee noted',p.rc?.length?'Receipt kept':'No receipt photo'].join(' · '))}</small></button>`;
const ownFind=()=>{const q=low(S.oq);return plansOf('own').filter(p=>!q||[p.name,p.place,p.serial,p.rno,p.note].join(' ').toLowerCase().includes(q)).sort((a,b)=>(a.date||'')<(b.date||'')?1:-1)};
const ownRows=()=>{const l=ownFind();return l.length?`<div class="strips">${l.map(ownRow).join('')}</div>`:'<p class="dim">Nothing matches.</p>'};
function ownV(){const A=plansOf('own'),old=S.plans.filter(p=>p.type==='own'&&p.closed),soon=A.filter(p=>p.until>=today()).length;
  return`<h1 class="t">Assets</h1>${A.length?`<p class="dim">${A.length} ${A.length===1?'thing':'things'}, bought for ${esc(money(sum(A,p=>p.amt||0)))}. ${soon||'None'} still under guarantee.</p>${A.length>4?`<input id="oq" type="search" placeholder="Search by name, shop or serial number" aria-label="Search assets" value="${esc(S.oq||'')}" style="margin-bottom:12px">`:''}<div id="ownl">${ownRows()}</div>`:'<p class="dim">Keep the receipt, serial number and guarantee of things you buy, such as a phone, a fridge or a car battery. When something breaks, you have it all in one place.</p>'}<button class="pri" data-act="owned" style="width:100%;margin-top:12px">Add an asset</button>${old.length?`<h2>Sold, given away or thrown out</h2><div class="strips">${old.map(ownRow).join('')}</div>`:''}`}

/* ---------- together: comments, notifications, locked money and plans for the day ---------- */
const others=()=>S.people.filter(p=>p.id!==myId()),joined=()=>others().filter(p=>p.uid),names=l=>l.map(p=>p.name).join(' or ');
const now=()=>new Date().toISOString(),newId=k=>k+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
/* Saves one record of a small collection and shows it at once. */
async function keep(c,id,d){await db.doc(c+'/'+id).set(d);put(c,[...S[c].filter(x=>x.id!==id),{...d,id}])}
async function change(c,id,d){await db.doc(c+'/'+id).update(d);put(c,S[c].map(x=>x.id===id?{...x,...d}:x))}
async function drop(c,id){await db.doc(c+'/'+id).delete();put(c,S[c].filter(x=>x.id!==id))}
const tellAll=t=>{if(many())try{cloud.tell(t)}catch{}};
/* Only the person who recorded an entry changes or deletes it. The others see it, like it and comment. When that person has no sign-in, or has left, nobody else could correct it, so anyone may. */
const theirs=t=>!!t?.by&&joined().some(p=>p.id===t.by);
/* Starting money is a shared setting, so it is not held to one person. */
function mineOnly(ids){for(const id of ids){const t=id!=='open'&&all().find(t=>t.id===id);if(theirs(t))throw`${person(t.by)} recorded “${t.desc||what(t)}”, so only ${person(t.by)} can change or delete it.`}}
const theirNote=t=>`<p class="note">${esc(person(t.by))} recorded this, so only ${esc(person(t.by))} can change it. If something is not right, write a comment.</p>`;
/* The name of someone's plan depends on who reads it. A push goes to the others, so with two people it can say "your". */
const reader=()=>others().length===1?others()[0].id:'',whose=(id,to)=>id===to?'your':person(id)+'’s';
/* What a comment is about: "tx:", "plan:" or "day:" and the id of the record. Nothing when the record is gone. */
function about(on,to=myId()){
  const i=on.indexOf(':'),k=on.slice(0,i),id=on.slice(i+1);
  if(k==='tx'){const t=all().find(t=>t.id===id);return t&&{name:t.desc||catName(t)||what(t),open:()=>open(id)}}
  if(k==='plan'){const p=S.plans.find(p=>p.id===id);return p&&{name:p.name,open:()=>/^(goal|pledge)$/.test(p.type)?win(p.type,id):win('plan',p.type,id)}}
  if(k==='day'){const d=S.days.find(d=>d.id===id);return d&&{name:whose(d.by,to)+' plan for '+dayName(d.date),open:()=>win('day',id)}}}
const talkOf=on=>S.talk.filter(c=>c.on===on&&!c.like).sort((a,b)=>a.at<b.at?-1:1),likesOf=on=>S.talk.filter(c=>c.on===on&&c.like);
const saidN=on=>{const n=talkOf(on).length,l=likesOf(on).length;return(n?` · ${n} comment${n>1?'s':''}`:'')+(l?` · ${l} like${l>1?'s':''}`:'')};
function ago(at){const m=Math.round((Date.now()-new Date(at))/6e4),d=new Date(at);return m<1?'Just now':m<60?m+(m===1?' minute ago':' minutes ago'):m<720?(h=>h+(h===1?' hour ago':' hours ago'))(Math.round(m/60)):`${iso(d)===today()?'Today':nice(iso(d))} at ${pad(d.getHours())}:${pad(d.getMinutes())}`}
const said=on=>{const L=likesOf(on),mine=L.some(l=>l.by===myId());return`${talkOf(on).map(c=>`<div class="cmt${c.by===myId()?' mine':''}"><small>${esc(c.by===myId()?'You':person(c.by))}${c.pk&&!c.by.startsWith('k:')?' to '+esc(pocket(c.pk)?.name):''} · ${esc(ago(c.at))}${cloud.waits('talk/'+c.id)?' · Waiting to be sent':''}</small><p>${esc(c.text)}</p>${c.by===myId()?`<button class="link" data-act="untalk" data-id="${esc(c.id)}">Delete</button>`:''}</div>`).join('')}<div class="row"><small>${L.length?'Liked by '+esc(L.map(l=>l.by===myId()?'you':person(l.by)).join(' and ')):''}</small><button class="fit" data-act="like" aria-pressed="${mine}">${mine?'Liked':'Like'}</button></div>`};
/* Added after the window is drawn, so what people typed never goes through the wording of the app. */
/* A share button beside Close, on anything that was saved. */
function addShare(t){if(!t||!(t.amt>0))return;$('dlg').querySelector('.dh [data-act=close]').insertAdjacentHTML('beforebegin',`<button class="fit shr" data-act="sharetx" data-id="${esc(t.id)}" aria-label="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM6 15a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM18 22a3 3 0 1 0-3-3 3 3 0 0 0 3 3zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg></button>`)}
function addTalk(on){if(on.startsWith('tx:'))addShare(all().find(t=>t.id===on.slice(3)));const pk=pocketOf(on);if(!many()&&!talkOf(on).length&&!pk)return;$('dlg').querySelector('.db').insertAdjacentHTML('beforeend',`<section class="talk stackf" data-on="${esc(on)}"><h3>Comments</h3><div class="said stackf">${said(on)}</div><p class="err" hidden></p>${pk?`<label class="ck"><input id="tkp" type="checkbox" ${many()?'':'checked'}>Send it to ${esc(pk.name)} too</label><small>${esc(pk.name)} only sees the comments you send with this ticked.</small>`:''}<div class="row"><input id="tk" maxlength="500" autocomplete="off" placeholder="Write a comment" aria-label="Write a comment"><button class="fit" data-act="talk">Send</button></div></section>`)}
function reTalk(){for(const e of $('dlg').querySelectorAll('.talk'))e.querySelector('.said').innerHTML=said(e.dataset.on)}
async function talking(b,fn){const e=b.closest('.talk'),m=e.querySelector('.err');m.hidden=true;b.disabled=true;try{await fn(e.dataset.on,e)}catch(x){m.hidden=false;m.textContent=wmsg(x)}b.disabled=false;reTalk()}
async function dropTalk(on){for(const c of S.talk.filter(c=>c.on===on))await drop('talk',c.id).catch(()=>{})}

/* Everything others did that this person may want to know, newest first. It is worked out from the records, so nothing has to be kept twice. */
function feed(){
  const m=myId(),F=[],add=(at,key,text,go,x={})=>at&&F.push({at,key,text,go,...x});
  for(const t of S.tx)if(t.by!==m)add(t.came||t.at,'tx:'+t.id,t.kind==='out'||t.kind==='in'?`${person(t.who)} ${t.kind==='in'?'received':'spent'} ${money(t.amt)}${t.desc?(t.kind==='in'?' from ':' on ')+t.desc:''}`:`${person(t.by)}: ${t.desc||what(norm(t))}${t.amt?', '+money(t.amt):''}`,'tx:'+t.id,{tx:true});
  for(const c of S.talk)if(c.by!==m){const a=about(c.on);if(a)add(c.came||c.at,'talk:'+c.id,c.like?`${person(c.by)} likes ${a.name}`:`${person(c.by)} on ${a.name}: “${c.text}”`,c.on,{talk:true})}
  for(const d of S.days)if(d.by!==m)add(d.came>(d.upd||'')?d.came:d.upd||d.at,'day:'+d.id,`${person(d.by)} plans to spend ${money(sum(d.items))} ${dayOn(d.date)}`,'day:'+d.id);
  for(const l of S.locks)if(l.by!==m&&bank(l.id))add(l.at,'lock:'+l.id,`${person(l.by)} locked ${money(l.amt)} in ${bank(l.id).name}`,'bank:'+l.id);
  for(const a of S.asks)if(bank(a.bank)){if(a.by!==m)add(a.came||a.at,'ask:'+a.id,`${person(a.by)} ${askText(a)}${a.closed&&!a.ans?' (cancelled)':''}`,'bank:'+a.bank);else if(a.ans&&a.ansBy!==m)add(a.ansAt,'ans:'+a.id,`${person(a.ansBy)} said ${a.ans} to ${a.kind==='lower'?`a lower lock of ${money(a.amt)}`:a.kind==='move'?`moving ${money(a.amt)}`:money(a.amt)} from ${bank(a.bank).name}`,'bank:'+a.bank)}
  for(const w of S.wants)if(pocket(w.p)){if(w.kind==='ask')add(w.at,'want:'+w.id,wantText(w)+(w.closed?' (cancelled)':''),'want:'+w.id);else if(countOff(w))add(w.at,'want:'+w.id,`${pocket(w.p).name} counted ${money(w.amt)}. The app said ${money(Math.max(0,w.said))}`,'pocket:'+w.p)}
  for(const p of S.pockets)add(p.joined,'join:'+p.id,`${p.name} joined`,'pocket:'+p.id);
  for(const p of S.people)if(p.id!==m&&p.uid)add(p.joined,'join:'+p.id,`${p.name} joined`,'');
  for(const n of S.notices)if(!n.uid||n.uid===S.uid)add(n.at,'note:'+n.id,n.title||'A message for you',n.go||'',{more:n.text});
  return F.sort((a,b)=>a.at<b.at?1:-1)}
const unread=()=>{const s=me();return s?feed().filter(x=>x.at>(s.seen||'')).length:0};
function markSeen(){const p=me();if(!p||!unread())return;const d={seen:now()};put('people',S.people.map(x=>x.id===p.id?{...x,...d}:x));db.doc('people/'+p.id).update(d).catch(()=>{})}
const BELL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7M10 20.5h4"/></svg>';
const bell=()=>{const n=unread();return`<button class="bell fit" data-act="news" aria-label="Notifications${n?`, ${n} new`:''}">${BELL}${n?`<b>${n>99?'99+':n}</b>`:''}</button>`};
const toAnswer=()=>S.asks.filter(a=>!a.ans&&!a.closed&&joined().some(p=>p.id===a.by)&&bank(a.bank)&&mayAnswer(a)),mineOpen=()=>S.asks.filter(a=>!a.ans&&!a.closed&&a.by===myId()&&bank(a.bank));
function news(){
  const F=feed(),from=S.newFrom||'',row=x=>{const tag=x.go?'button':'div';return`<${tag} class="strip${x.at>from?' new':''}" ${x.go?`data-act="goto" data-v="${esc(x.go)}" ${x.talk?'data-t="1"':''}`:''}><span>${esc(x.text)}</span><span></span>${x.more?`<p>${esc(x.more)}</p>`:''}<small>${esc(ago(x.at))}</small></${tag}>`},N=F.filter(x=>x.at>from),O=F.filter(x=>x.at<=from).slice(0,S.nn||30);
  return`<div class="back"><button data-act="tab" data-v="home">Back</button><h2>Notifications</h2></div>${tipCard()}
  ${openWants().map(w=>`<div class="panel stackf ask"><span><b>${esc(wantText(w))}.</b><br><small>${esc(ago(w.at))}</small></span><button class="pri" data-act="want" data-id="${esc(w.id)}">Answer</button></div>`).join('')}${toAnswer().map(askCard).join('')}${mineOpen().map(a=>`<div class="panel stackf" style="margin-bottom:12px"><span>Waiting for ${esc(names(askees(a))||'an answer')}: you asked ${esc(askMine(a))}.</span><button data-act="askend" data-id="${esc(a.id)}">Cancel this request</button></div>`).join('')}
  ${cloud.push.can&&S.pushOn===false&&!cloud.push.blocked()?'<div class="panel stackf" style="margin-bottom:12px"><span>Hear about these while the app is closed.</span><button data-act="pushon">Turn on phone notifications</button></div>':''}
  ${N.length?`<h2>New</h2><div class="strips">${N.map(row).join('')}</div>`:''}${O.length?`<h2>Earlier</h2><div class="strips">${O.map(row).join('')}</div>`:''}
  ${F.length>N.length+O.length?'<button data-act="morenews" style="width:100%;margin-top:12px">Show more</button>':''}
  ${F.length?'':`<p class="dim">Nothing yet. ${many()?'You will see here when someone adds an entry, comments, plans a day or asks for locked money.':'Messages for you appear here.'}</p>`}
  ${many()?'':'<button data-act="addfam" style="width:100%;margin-top:12px">Add a family member</button>'}`}

/* ---------- chat: one conversation for the home. It has its own window, so drawing a page never touches what is being typed. ---------- */
const BUBBLE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12.5h5"/></svg>';
const chatOn=()=>!!(ready()&&!S.set.setup&&many()&&me()),chatOpen=()=>$('chat').open;
const chatNew=()=>{const m=me(),from=m?.chat||m?.joined||'';return m?S.chat.filter(c=>c.by!==m.id&&(c.came||c.at)>from):[]};
/* On Home the chat stands beside the bell. On the other pages it is the round button. */
const chatFace=()=>{const n=chatNew().length;return BUBBLE+(n?`<b>${n>99?'99+':n}</b>`:'')};
function chatBtn(){const b=$('chatb'),on=chatOn(),n=on?chatNew().length:0;b.hidden=!on||chatOpen();if(!on&&chatOpen())$('chat').close();b.setAttribute('aria-label',`Chat${n?`, ${n} new`:''}`);b.innerHTML=chatFace();if(S.tab==='home')b.hidden=true;const h=$('chath');if(h){h.innerHTML=b.innerHTML;h.setAttribute('aria-label',b.getAttribute('aria-label'))}}
const chatEnd=()=>{const l=$('chl');return l.scrollHeight-l.scrollTop-l.clientHeight<40};
const chatMsg=id=>[...$('chl').querySelectorAll('.cmt')].find(x=>x.dataset.m===id);
/* What was read is kept as the time of the last message, so a phone with a wrong clock does not hide new ones. */
function chatRead(){if(!chatOpen()||document.hidden||!chatEnd())return;const p=me(),l=chatNew();if(l.length){const chat=l.reduce((a,c)=>(c.came||c.at)>a?c.came||c.at:a,'');put('people',S.people.map(x=>x.id===p.id?{...x,chat}:x));db.doc('people/'+p.id).update({chat}).catch(()=>{})}$('chn').hidden=true}
/* Reactions are kept on the message, one field for each person, so two people reacting at once never undo each other. */
const FACES=[['👍','Thumbs up'],['❤️','Love'],['😂','Laughing'],['😮','Surprised'],['😢','Sad'],['🙏','Thank you'],['👏','Well done'],['🎉','Celebrate']];
const SMILE='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="13.5" r="7.5"/><path d="M7.5 15.5a3.6 3.6 0 0 0 6 0M8 11.5v.01M13 11.5v.01M19.5 2v6M16.5 5h6"/></svg>';
/* One phone notification for each message, also when someone changes their mind. */
const FACED=new Set(),facing=new Set(),short=s=>s.length>120?s.slice(0,120)+'…':s;
const faceOf=(c,id)=>FACES.some(([f])=>f===c['r_'+id])?c['r_'+id]:'',facesOf=c=>Object.keys(c).filter(k=>k.startsWith('r_')).map(k=>[k.slice(2),faceOf(c,k.slice(2))]).filter(x=>x[1]);
const whoFace=l=>l.map(([p])=>p===myId()?'You':person(p)).join(', ');
function faces(c){
  const R=facesOf(c),mine=faceOf(c,myId()),open=S.rx===c.id,id=esc(c.id);
  return{chips:FACES.map(([f,n])=>{const l=R.filter(x=>x[1]===f);return l.length?`<button class="face" data-act="face" data-id="${id}" data-v="${f}" aria-pressed="${f===mine}" aria-label="${n}, ${esc(whoFace(l))}">${f}${l.length>1?`<b>${l.length}</b>`:''}</button>`:''}).join('')+`<button class="face add" data-act="faces" data-id="${id}" aria-expanded="${open}" aria-label="React to this message">${SMILE}</button>`,
    pick:open?`<div class="fpick${c.by===myId()?' mine':''}"><div role="group" aria-label="Choose a reaction">${FACES.map(([f,n])=>`<button data-act="face" data-id="${id}" data-v="${f}" aria-pressed="${f===mine}" aria-label="${n}">${f}</button>`).join('')}</div>${R.length?`<small>${R.map(x=>`${esc(whoFace([x]))} ${x[1]}`).join(' · ')}</small>`:''}</div>`:''}}
function drawChat(end){
  if(!chatOpen()||!chatOn())return;
  const l=$('chl'),stay=!end&&!chatEnd(),top=l.scrollTop,seen=[...l.querySelectorAll('.cmt')].find(x=>x.offsetTop+x.offsetHeight>l.offsetTop+top),from=seen?.offsetTop,on=l.contains(document.activeElement)&&document.activeElement.dataset,L=[...S.chat].sort((a,b)=>a.at<b.at?-1:1),away=others().filter(p=>!p.uid);let day='';
  l.innerHTML=(cloud.older?'<button data-act="chatmore">Show earlier messages</button>':'')+L.map(c=>{const d=new Date(c.at),on=iso(d),mine=c.by===myId(),F=faces(c),h=on===day?'':`<p class="day">${on===today()?'Today':esc(nice(on))}</p>`;day=on;
    return`${h}<div class="cmt${mine?' mine':''}" data-m="${esc(c.id)}"><small>${esc(mine?'You':person(c.by))} · ${pad(d.getHours())}:${pad(d.getMinutes())}${cloud.waits('chat/'+c.id)?' · Waiting to be sent':''}</small><p>${esc(c.text)}</p><div class="faces">${F.chips}${mine?`<button class="link" data-act="unchat" data-id="${esc(c.id)}">Delete</button>`:''}</div></div>${F.pick}`}).join('')
    +(L.length?'':`<p class="dim">Nothing here yet. Write about anything. Everyone in your home can read it.</p>`)+(away.length?`<p class="dim">${esc(away.map(p=>p.name).join(' and '))} ${away.length>1?'have':'has'} not joined yet, and can read this after joining.</p>`:'');
  /* The message at the top of the window stays where it was, whatever was added above or below it. */
  const same=stay&&seen&&chatMsg(seen.dataset.m);l.scrollTop=!stay?l.scrollHeight:same?top+same.offsetTop-from:top;
  if(on?.id){const m=[...l.querySelectorAll('button')].filter(b=>b.dataset.id===on.id);(m.find(b=>b.dataset.act===on.act&&b.dataset.v===on.v)||m.find(b=>b.dataset.act==='faces'))?.focus({preventScroll:true})}
  $('chn').hidden=!stay||!chatNew().length;chatRead();chatBtn()}
/* A phone's keyboard covers the bottom of the page, so the window follows the part that can be seen. */
function chatFit(){const v=window.visualViewport,c=$('chat'),small=innerWidth<700;c.style.height=small&&v&&c.open?v.height+'px':'';c.style.top=small&&v&&c.open?v.offsetTop+'px':''}
function openChat(){
  if(!chatOn())return;const c=$('chat');if($('dlg').open)close();
  if(!c.firstChild){c.innerHTML=`<div class="row chh"><h2 id="chh">Chat</h2><button class="fit" data-act="chatx">Close</button></div><div id="chl" class="stackf" role="log" tabindex="0" aria-label="Messages"></div><button id="chn" data-act="chatend" hidden>New message below</button><p id="cherr" class="err" role="alert" hidden></p><div class="row chf"><textarea id="chi" rows="1" maxlength="1000" placeholder="Write a message" aria-label="Write a message"></textarea><button class="pri fit" data-act="chatsend">Send</button></div>`;
    $('chl').addEventListener('scroll',()=>{if(chatNew().length&&chatEnd()){chatRead();chatBtn()}},{passive:true});
    c.addEventListener('close',()=>{S.rx='';chatFit();chatBtn()});
    $('chi').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){e.preventDefault();c.querySelector('[data-act=chatsend]').click()}});
    window.visualViewport?.addEventListener('resize',()=>{const e=chatEnd();chatFit();if(e)$('chl').scrollTop=1e9});window.visualViewport?.addEventListener('scroll',chatFit)}
  /* On a wide screen it stands beside the page, and both can be used. On a phone it covers the page. */
  if(!c.open)innerWidth<700?c.showModal():c.show();
  chatFit();drawChat(true);if(matchMedia('(pointer:fine)').matches)$('chi').focus()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)drawChat()});

/* ---------- locked money: a bank keeps at least this much, unless someone else in the home says yes ---------- */
/* Raising a lock is one person's choice. Lowering it is a request, and the approved request is what lowers it. With nobody else signed in there is no one to say yes, so nothing is held back. */
const yes=a=>a.ans==='yes'&&a.ansBy&&a.ansBy!==a.by;
function floor(id){const l=S.locks.find(l=>l.id===id);if(!l||!joined().length)return 0;const a=S.asks.filter(a=>a.kind==='lower'&&a.bank===id&&yes(a)&&a.ansAt>l.at).sort((a,b)=>a.ansAt<b.ansAt?1:-1)[0];return a?a.amt:l.amt}
const held=B=>sum(banks(),b=>Math.max(0,Math.min(floor(b.id),B[b.id]||0)));
/* The people a bank or a place is bound to. Only they take money out of it, and anyone else asks one of them. People who have not joined can't answer, so a bank bound only to them stays open. */
const holders=id=>(bank(id)?.who||[]).map(p=>S.people.find(x=>x.id===p&&x.uid)).filter(Boolean);
const holds=id=>(isSpot(id)?pbal()[id.slice(2)]:balances()[id])||0;
const outside=(id,p=myId())=>{const H=holders(id);return H.some(x=>x.id===p)?[]:H};
/* Who may answer a request: a holder when the bank is not the asker's, and otherwise anyone else. */
const askees=a=>{const H=a.kind==='lower'?[]:outside(a.bank,a.by);return H.length?H:S.people.filter(p=>p.uid&&p.id!==a.by)};
const mayAnswer=a=>askees(a).some(p=>p.id===myId());
/* What an entry takes out of a bank, from its balance or from its envelope. Bank charges and corrections after a count don't ask anyone. */
const takenFrom=(t,k)=>t.count||t.kind==='count'?0:Math.max(0,-(remap(t.split||{})[k]||0),-sum(Object.entries(t.ch||{}).filter(([p])=>envBank(p)===k),x=>x[1]));
const leaves=(t,k)=>t.count||t.kind==='count'?0:Math.max(0,-sum(Object.entries(t.ch||{}).filter(([p])=>place(p)?.id===k),x=>x[1])-(t.acc&&place(t.acc)?.id===k?t.fee||0:0));
const askLeft=(a,ex)=>a.amt-sum(S.tx.filter(t=>t.id!==ex&&t.unl?.[a.id]),t=>t.unl[a.id]);
const granted=(id,ex)=>S.asks.filter(a=>a.kind==='use'&&a.bank===id&&a.by===myId()&&yes(a)&&!a.closed&&askLeft(a,ex)>0&&(!outside(id).length||outside(id).some(p=>p.id===a.ansBy)));
const takes=t=>{const r=remap(t.split||{}),f=remap(t.fsplit||{});for(const k in f)r[k]=(r[k]||0)+f[k];return r};
/* Every entry passes here before it is saved. `unl` notes how much of which approval it used. An old entry is only checked for what it takes on top of before. */
function guard(d,ex,asking){
  /* A move that was asked for: the holder who allows it saves it, so two people have agreed. */
  if(d.ask&&!ex)return d;
  const old=ex&&S.tx.find(t=>t.id===ex),was=old?takes(old):{},is=takes(d),B=balances(ex),unl={};
  const under=(k,v)=>v<0?Math.max(0,Math.min(floor(k),B[k]||0)-(B[k]||0)-v):0;
  for(const k of new Set([...Object.keys(is),...Object.keys(d.ch||{}).map(envBank).filter(Boolean)])){
    const H=outside(k),mine=S.asks.filter(a=>a.bank===k&&old?.unl?.[a.id]),had=sum(mine,a=>old.unl[a.id]);let need=Math.max(0,under(k,is[k]||0)-under(k,was[k]||0)+had);
    if(H.length)need=Math.max(need,takenFrom(d,k)-(old?takenFrom(old,k):0)+had);
    for(const a of[...mine,...granted(k,ex).filter(a=>!mine.includes(a))]){const x=Math.min(need,askLeft(a,ex));if(x>0){unl[a.id]=x;need-=x}}
    if(need>0)throw{lock:k,held:H.length>0,amt:need,free:(H.length?0:Math.max(0,(B[k]||0)-floor(k)))+sum(granted(k,ex),a=>askLeft(a,ex))}}
  /* The places the money leaves. A request to move it is checked for everything but this. */
  if(!asking)for(const k of new Set(Object.keys(d.ch||{}).map(p=>place(p)).filter(a=>a&&!a.env&&!a.pocket).map(a=>a.id))){
    const id='p:'+k,H=outside(id),mine=S.asks.filter(a=>a.bank===id&&old?.unl?.[a.id]),had=sum(mine,a=>old.unl[a.id]);let need=H.length?Math.max(0,leaves(d,k)-(old?leaves(old,k):0)+had):0;
    for(const a of[...mine,...granted(id,ex).filter(a=>!mine.includes(a))]){const x=Math.min(need,askLeft(a,ex));if(x>0){unl[a.id]=x;need-=x}}
    if(need>0)throw{lock:id,held:true,amt:need,free:sum(granted(id,ex),a=>askLeft(a,ex))}}
  const{unl:_,...x}=d;return Object.keys(unl).length?{...x,unl}:x}
const lockMsg=e=>e.held?`${bank(e.lock).name} is bound to ${names(outside(e.lock))}, who must agree before ${money(e.amt)}${e.free?' more':''} leaves it.`:`${bank(e.lock).name} is locked at ${money(floor(e.lock))}. You can use ${money(e.free)} of it now. This needs ${money(e.amt)} more, so ${names(joined())} must agree first.`;
function lockOffer(e){const w=$('ferr');if(w)w.insertAdjacentHTML('afterend',`<button id="lkask" data-act="askfor" data-id="${esc(e.lock)}" data-amt="${e.amt}">Ask ${esc(names(askees({kind:'use',bank:e.lock,by:myId()})))} for ${esc(money(e.amt))}</button>`)}
const askText=a=>a.kind==='move'?`asks to move ${money(a.amt)} from ${bank(a.bank).name} to ${bank(a.to)?.name}`:a.kind==='use'&&(isSpot(a.bank)||outside(a.bank,a.by).length)?`asks to take ${money(a.amt)} from ${bank(a.bank).name}`:a.kind==='lower'?(a.amt?`asks to lower the lock on ${bank(a.bank).name} to ${money(a.amt)}`:`asks to take the lock off ${bank(a.bank).name}`):`asks to use ${money(a.amt)} of the locked money in ${bank(a.bank).name}`;
/* The same request, told to the person who made it. */
const askMine=a=>a.kind==='lower'?`to lower the lock on ${bank(a.bank).name} to ${money(a.amt)}`:a.kind==='move'?`to move ${money(a.amt)} from ${bank(a.bank).name} to ${bank(a.to)?.name}`:`to use ${money(a.amt)} from ${bank(a.bank).name}`;
async function sendAsk(kind,id,amt,why,x={}){
  if(mineOpen().some(a=>a.kind===kind&&a.bank===id&&a.amt===amt&&(a.to||'')===(x.to||'')))throw`You already asked for this. Wait for ${names(askees({kind,bank:id,by:myId()}))} to answer.`;
  const a={kind,bank:id,amt,why,by:myId(),at:now(),...x};await keep('asks',newId('k'),a);tellAll(`${person(a.by)} ${askText(a)}${why?(kind==='move'?`. Remark: “${why}”`:`, for ${why}`):''}. Open the app to answer.`)}
const askCard=a=>`<div class="panel stackf ask"><span><b>${esc(person(a.by))} ${esc(askText(a))}.</b>${a.why?`<br>${a.kind==='move'?'Remark':'For'}: ${esc(a.why)}`:''}<br><small>${esc(bank(a.bank).name)} holds ${esc(money(holds(a.bank)))}${a.tx?.fee?`, and the charge is ${esc(money(a.tx.fee))}`:''}${floor(a.bank)?`, and ${esc(money(floor(a.bank)))} is locked`:''}. ${a.kind==='move'?'Allowing it moves the money. ':''}${esc(ago(a.at))}</small></span><div class="row"><button data-act="ans" data-v="no" data-id="${esc(a.id)}">Say no</button><button class="pri" data-act="ans" data-v="yes" data-id="${esc(a.id)}">Allow it</button></div></div>`;
function lockBox(id){
  if(!many())return'';const f=floor(id),b=balances()[id]||0,H=outside(id),g=H.length?[]:granted(id);
  if(!f)return`<button data-act="lock" data-id="${esc(id)}">Lock money in this bank</button>`;
  return`<div class="split"><div><b>Locked, must stay</b>${M(f)}</div><div><span>Free to use</span>${M(Math.max(0,b-f))}</div>${b<f?`<small>It is ${esc(money(f-b))} short of the locked amount. New income fills it up.</small>`:''}</div>${g.map(a=>`<p class="note">${esc(person(a.ansBy))} said you can use ${esc(money(askLeft(a)))} of the locked money. Record the payment as usual. <button class="link" data-act="askend" data-id="${esc(a.id)}">I don’t need it any more</button></p>`).join('')}<div class="row">${H.length?'':`<button data-act="asklock" data-id="${esc(id)}">Ask to use some</button>`}<button data-act="lock" data-id="${esc(id)}">Change the lock</button></div>`}

/* ---------- a plan for the day: what someone means to spend, and what came of it ---------- */
const dayName=d=>d===today()?'today':d===addDays(today(),1)?'tomorrow':d===addDays(today(),-1)?'yesterday':nice(d),dayOn=d=>/^\d/.test(dayName(d))?'on '+nice(d):dayName(d);
const dayId=(d,p)=>d+'_'+p,daySpent=(d,i)=>sum(S.tx.filter(t=>t.dp===d.id+':'+i.id));
const dayRow=d=>{const s=sum(d.items,i=>daySpent(d,i));return`<button class="strip" data-act="dayv" data-id="${esc(d.id)}"><span>${many()?esc(d.by===myId()?'You':person(d.by))+', ':''}${esc(dayName(d.date))}</span>${M(sum(d.items))}<small>${esc(d.items.map(i=>i.what).join(', '))}${s?` · ${esc(money(s))} spent`:''}${saidN('day:'+d.id)}</small></button>`};
const CHEV='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
function dayV(){
  const t=today(),l=S.days.filter(d=>d.date>=t).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.by===myId()?-1:1),old=S.days.filter(d=>d.date<t).sort((a,b)=>a.date<b.date?1:-1),mine=l.some(d=>d.id===dayId(t,myId()));
  return`<h1 class="t">Plan the day</h1>${l.length?`<div class="strips">${l.map(dayRow).join('')}</div>`:`<p class="dim">List what you expect to spend today, then tap each line when you have paid it.${many()?` ${esc(names(others()))} can see it, like it and comment.`:''} No money moves until you record it.</p>`}
  <button class="pri" data-act="dayed" style="width:100%;margin-top:12px">${mine?'Plan another day':'Plan today’s spending'}</button>
  ${old.length?`<h2>Earlier days</h2><div class="strips">${old.slice(0,7).map(dayRow).join('')}</div>${old.length>7?'<button class="link" data-act="daysall">See all day plans</button>':''}`:''}`}
const dayLine=(i={})=>`<div class="row dl" data-k="${esc(i.id||newId('i'))}"><input data-w placeholder="Groceries" aria-label="What for" autocomplete="off" value="${esc(i.what||'')}"><input data-a inputmode="decimal" placeholder="0" aria-label="Amount" autocomplete="off" value="${i.amt?i.amt/100:''}" style="flex:0 0 104px"></div>`;
const dayRead=()=>[...document.querySelectorAll('.dl')].map(e=>({id:e.dataset.k,what:e.querySelector('[data-w]').value.trim(),amt:e.querySelector('[data-a]').value.trim()?cents(e.querySelector('[data-a]').value):0})).filter(i=>i.what||i.amt);
const daySum=()=>{const s=sum(dayRead());$('x_sum').textContent=isNaN(s)?'Enter each amount as a number.':`${money(s)} in all`};


/* ---------- pockets: money given to a helper or a child, who signs in to that and nothing else ---------- */
/* Their limits are kept by the database and by the function on the server (usePocket). This is only the family's side. */
const pocketsOld=()=>S.pockets.filter(p=>p.closed).sort(byName),pocketBank=p=>{const b=bank(p.bank);return b&&!b.off?b.id:mainBank().id};
const pocketTx=id=>all().filter(t=>t.split?.['k:'+id]).sort((a,b)=>byDate(b,a)),pocketOf=on=>{const t=on.startsWith('tx:')&&S.tx.find(t=>t.id===on.slice(3));return t&&t.p&&t.kind==='out'&&!t.count?pocket(t.p):null};
const wantText=w=>`${pocket(w.p)?.name} asks for ${money(w.amt)}${w.why?' for '+w.why:''}`,openWants=()=>S.wants.filter(w=>w.kind==='ask'&&!w.ans&&!w.closed&&pocket(w.p)&&!pocket(w.p).closed).sort((a,b)=>a.at<b.at?-1:1);
/* How far a count was from what the app said. Their own money can't be counted, so a debt to them counts as an empty pocket. */
const countOff=w=>w.kind==='count'?w.amt-Math.max(0,w.said):0,lastCount=id=>S.wants.filter(w=>w.kind==='count'&&w.p===id).sort((a,b)=>a.at<b.at?1:-1)[0];
function pocketRow(p){const b=kBal(p.id),t=pocketTx(p.id)[0];return`<button class="strip" data-act="pocket" data-id="${esc(p.id)}"><span>${esc(pocketName(p.id))}</span>${M(b)}<small>${b<0?`~We~ owe ${esc(p.name)} ${esc(money(-b))} · `:''}${t?`${t.kind==='pocket'?what(t):esc(t.desc)}, ${esc(nice(t.date))}`:'Nothing yet'}${p.joined||p.closed?'':' · Has no sign-in'}</small></button>`}
/* What happened in a pocket, read from the pocket's side. */
const pocketLine=t=>{const v=t.split['k:'+t.p];return`<button class="strip" style="background:var(--bg)" data-act="open" data-id="${esc(t.id)}"><span>${esc(t.kind==='pocket'?what(t):t.desc)}</span>${M(v)}<small>${esc([nice(t.date),t.kind==='pocket'?person(t.who):catName(t),t.rc?.length&&'Receipt attached'].filter(Boolean).join(' · '))}${saidN('tx:'+t.id)}</small></button>`};
const pocketMove=(p,a)=>({split:{['k:'+p.id]:a},ch:{['k_'+p.id]:a}});
/* Money given to a pocket. It is taken from its split bank now, so what is bought later is always covered. */
function pocketGive(p,a){const y=readPay('x',a),s=spend(pocketBank(p),a,y.fee),m=pocketMove(p,a);return{kind:'pocket',p:p.id,date:today(),amt:a,bank:pocketBank(p),desc:'To '+pocketName(p.id),...s,...y,split:{...s.split,...m.split},ch:{...y.ch,...m.ch}}}
const pocketTold=(p,t)=>{const h=kBal(p.id);if(p.joined)cloud.pocketTell(p.id,`${t} You have ${money(Math.max(0,h))} now.`)};
const PCATS=['food','home','baby','ride','eat'];

/* ---------- year ---------- */
const years=()=>[...new Set([...all().map(t=>t.date.slice(0,4)),today().slice(0,4)])].sort().reverse();
function spendV(){
  const d=today(),m=d.slice(0,7),w=new Date();w.setDate(w.getDate()-(w.getDay()+6)%7);const ws=iso(w),outs=all().filter(t=>t.kind==='out'),mo=outs.filter(t=>t.date.slice(0,7)===m),bud=S.bud[d.slice(0,4)],bt=bud?Object.values(bud.cats||{}).reduce((a,b)=>a+b,0):0,mm=sum(mo.filter(isExp));
  const[a,b]=going();
  return two(`<h2>Spending</h2><div class="panel"><div class="three"><div><small>Today</small>${M(sum(outs.filter(t=>t.date===d)))}</div><div><small>This week</small>${M(sum(outs.filter(t=>t.date>=ws&&t.date<=d)))}</div><div><small>${MON[+m.slice(5)-1]}</small>${M(sum(mo))}</div></div>${bt?`<div class="bar" style="margin-top:14px"><i class="${mm>bt?'r':''}" style="width:${Math.min(100,mm/bt*100)}%"></i></div><small>Expenses: ${esc(money(mm))} of the ${esc(money(bt))} budget this month</small>`:''}</div>${a}`,b)}
function year(){
  S.y??=today().slice(0,4);
  return`<div class="seg" style="margin:4px 0 18px"><button data-act="plan2" data-v="look" aria-pressed="${S.plan==='look'}">How it went</button><button data-act="plan2" data-v="spend" aria-pressed="${S.plan==='spend'}">Spending</button><button data-act="plan2" data-v="budget" aria-pressed="${S.plan==='budget'}">Budget</button></div>`+({look,spend:spendV,budget}[S.plan])()}
function bars(o,nm,act,v){const e=Object.entries(o).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...e.map(x=>x[1]));return`<div class="strips">${e.map(([k,x])=>`<${act?'button':'div'} class="strip" ${act?`data-act="${act}" data-id="${esc(k)}" data-v="${esc(v||'')}"`:''}><span>${esc(nm(k))}</span>${M(x)}<span class="bar"><i style="width:${x/mx*100}%"></i></span></${act?'button':'div'}>`).join('')||'<div class="strip">Nothing recorded</div>'}</div>`}
/* What was paid from each bank beside its share of the income of the same time. A chosen person shares the banks with everyone, so the share is always of the whole income.
   Income without a split, such as the old sheet, is split by the percentages of today. */
function paidVsShare(O,name){
  const I=all().filter(t=>t.kind==='in'&&t.date.startsWith(S.ym||S.y)),share={},paid=group(O,t=>t.bank),old=I.some(t=>!t.split);
  for(const t of I){const s=t.split||split(t.amt,rule());for(const k in s)share[k]=(share[k]||0)+s[k]}
  const pos=k=>{const i=banks().findIndex(b=>b.id===k);return i<0?99:i},ks=[...new Set([...Object.keys(share),...Object.keys(paid)])].filter(k=>share[k]>0||paid[k]>0).sort((a,b)=>pos(a)-pos(b)||(paid[b]||0)-(paid[a]||0));
  const row=k=>{const x=paid[k]||0,s=share[k]||0,over=x>s,n=Math.round(x/s*100),pc=over?Math.max(101,n):x<s?Math.min(99,x>0?Math.max(1,n):0):100;
    return`<button class="strip" data-act="fbank" data-id="${esc(k)}"><span>${esc(bank(k)?.name||k)}</span>${s>0?`<span class="num">${pc}%</span><span class="bar"><i class="${over?'r':''}" style="width:${Math.min(100,x/s*100)}%"></i></span><small>${esc(money(x))} of ${esc(money(s))} · ${over?esc(money(x-s))+' over':x<s?esc(money(s-x))+' left':'all used'}</small>`:`${M(x)}<small>${bank(k)?.goal?'From money set aside for this goal':'No income went into this bank in '+esc(name)}</small>`}</button>`};
  return`<h2>Paid from each bank</h2>${ks.length?`<p class="dim">How much of its share of the income in ${esc(name)} each bank has paid out${S.yw?` for ${esc(person(S.yw))}. The share is of everyone’s income`:''}.</p>`:''}<div class="strips">${ks.map(row).join('')||'<div class="strip">Nothing recorded</div>'}</div>${ks.length&&old?'<p class="dim" style="margin-top:12px">Some of this income was brought in without a split, so its shares are worked out with the percentages you use now.</p>':''}`}
/* Earnings of each month with the monthly average across them. The average is over months with records. The running month waits until it ends, unless it is the only one. */
function earned(l){
  const inc=l.filter(t=>t.kind==='in');if(!inc.length)return'';
  const now=today().slice(0,7),had=[...new Set(all().filter(t=>t.date.startsWith(S.y)).map(t=>t.date.slice(0,7)))].sort(),done=had.filter(k=>k<now),use=done.length?done:had.slice(0,1);
  const of=k=>sum(inc.filter(t=>t.date.startsWith(k))),avg=Math.round(sum(use,of)/use.length),mk=MON.map((n,i)=>{const k=S.y+'-'+pad(i+1);return{n,k,v:of(k)}}),max=Math.max(1,avg,...mk.map(m=>m.v)),mn=k=>MON[+k.slice(5)-1];
  const top=[...use].sort((a,b)=>of(b)-of(a)),lo=top[top.length-1],one=sum(inc.filter(t=>t.cat==='oneoff'&&use.includes(t.date.slice(0,7)))),d=S.ym?of(S.ym)-avg:0;
  return`<h2>Earnings each month</h2><div class="panel"><small>Average a month${S.yw?' for '+esc(person(S.yw)):''}</small><div class="num" style="font-size:28px;margin-bottom:10px">${esc(money(avg))}</div>
  <div class="key"><span><i class="in"></i>Earned</span><span><i class="avg"></i>Average</span></div><div class="chart earn">${mk.map(m=>`<button data-act="ym" data-v="${m.k}" aria-pressed="${S.ym===m.k}" title="${m.n}: ${esc(money(m.v))}" aria-label="${m.n}: earned ${esc(money(m.v))}"><span class="cols"><i class="in" style="height:${m.v/max*100}%"></i></span><span>${m.n[0]}</span></button>`).join('')}<div class="avgl" style="--a:${avg/max}"></div></div>
  <small>${S.ym?`${mn(S.ym)}: ${esc(money(of(S.ym)))}${d?`, ${esc(money(Math.abs(d)))} ${d>0?'above':'below'} the average`:', the same as the average'}.`:of(top[0])>of(lo)?`Highest ${mn(top[0])}, ${esc(money(of(top[0])))}. Lowest ${mn(lo)}, ${esc(money(of(lo)))}.`:'Tap a month to see its amount.'}<br>Average of ${use.length===1?'1 month':use.length+' months'} with records${done.length&&had.includes(now)?`. ${mn(now)} joins when it ends`:''}.${one?` Without one-off income it is ${esc(money(Math.round((avg*use.length-one)/use.length)))}.`:''}</small></div>`}
function look(){
  const l=all().filter(t=>t.date.startsWith(S.y)&&(!S.yw||t.who===S.yw)),per=l.filter(t=>!S.ym||t.date.startsWith(S.ym)),I=per.filter(t=>t.kind==='in'),O=per.filter(t=>t.kind==='out');
  const mk=MON.map((n,i)=>{const k=S.y+'-'+pad(i+1),x=l.filter(t=>t.date.startsWith(k));return{n,k,i:sum(x.filter(t=>t.kind==='in')),o:sum(x.filter(t=>t.kind==='out'))}}),max=Math.max(1,...mk.flatMap(m=>[m.i,m.o]));
  const name=S.ym?MON[+S.ym.slice(5)-1]+' '+S.y:S.y,df=sum(I)-sum(O),sk=per.filter(t=>t.kind==='skip'),dt=per.filter(t=>t.kind==='debt'||t.kind==='pay');
  return two(`<div class="row"><select id="yy" aria-label="Year">${opts(years().map(y=>[y,y]),S.y)}</select>${many()?`<select id="yw" aria-label="Person">${opts([['',both()],...peopleOpts()],S.yw)}</select>`:''}</div>
  <h1 style="font-size:32px;margin:20px 0 4px">${df>=0?esc(money(df))+' more came in than went out':esc(money(-df))+' more went out than came in'}</h1><p class="dim">${esc(name)}</p>
  <div class="panel"><div class="row" style="margin-bottom:14px"><div><small>Income</small><br>${M(sum(I))}</div><div><small>Spent</small><br>${M(sum(O))}</div></div>
  <div class="key"><span><i class="in"></i>Income</span><span><i></i>Spent</span></div><div class="chart">${mk.map(m=>`<button data-act="ym" data-v="${m.k}" aria-pressed="${S.ym===m.k}" title="${m.n}: in ${esc(money(m.i))}, out ${esc(money(m.o))}" aria-label="${m.n}: in ${esc(money(m.i))}, out ${esc(money(m.o))}"><span class="cols"><i class="in" style="height:${m.i/max*100}%"></i><i style="height:${m.o/max*100}%"></i></span><span>${m.n[0]}</span></button>`).join('')}</div><small>${S.ym?'Tap the month again for the whole year.':'Tap a month to see only that month.'}</small></div>
  <h2>Where expenses went</h2>${bars(group(O.filter(isExp),t=>catTop(t.cat)?.id||'other'),k=>cat(k)?.name||'Other','catd',S.ym||S.y)}`,`${paidVsShare(O,name)}
  ${earned(l)}
  ${many()?`<h2>Who earned</h2>${bars(group(I,t=>t.who),person)}`:''}
  <h2>Where income came from</h2>${bars(group(I,t=>t.cat||'side'),k=>INCATS.find(c=>c.id===k)?.name||k)}
  ${dt.length?`<p class="dim" style="margin-top:14px">Money borrowed, lent or paid back is not counted as income or spending. See Plans, Debts.</p>`:''}${sk.length?`<p class="dim" style="margin-top:14px">${sk.length} entries from your old sheet, such as money taken from savings, moved money you already had. They are not counted either.</p>`:''}`)}
/* Average per month of the latest year with records, over the months that have any. One-off income is left out. */
function base(by){const y=years().find(y=>y<by&&all().some(t=>t.date.startsWith(y)))||by,l=all().filter(t=>t.date.startsWith(y)),n=new Set(l.map(t=>t.date.slice(0,7))).size||1,g=group(l.filter(isExp),topId);for(const k in g)g[k]/=n;return{y,n,g,inc:sum(l.filter(t=>t.kind==='in'&&t.cat!=='oneoff'))/n}}
function budget(){
  const t=+today().slice(0,4);S.by??=String(t+1);const b=S.bud[S.by],x=base(S.by),cur=S.by===String(t),m=today().slice(0,7),bg={};for(const k in b?.cats||{}){const c=topId({cat:k});bg[c]=(bg[c]||0)+b.cats[k]}
  const act=cur?group(all().filter(e=>isExp(e)&&e.date.startsWith(m)),topId):{};
  const bill=billsMonthly();
  const v=c=>Math.round((b?bg[c.id]??bill[c.id]??0:c.id==='unexp'?0:Math.max(x.g[c.id]||0,bill[c.id]||0))/100);
  const cats=tops().sort((p,q)=>(x.g[q.id]||0)-(x.g[p.id]||0));
  return`<label>Budget for<select id="by">${opts([[String(t+1),String(t+1)],[String(t),String(t)]],S.by)}</select></label>
  <div id="bsum" style="margin:18px 0"></div>
  ${b?'':`<p class="dim">Started from your ${esc(x.y)} monthly averages, without the missing cash. Change what you like, then save.</p>`}
  <div class="panel"><label>Income ~we~ expect each month<input id="b_inc" inputmode="decimal" value="${Math.round((b?.income??x.inc)/100)}"></label><small>${esc(x.y)} average: ${esc(money(Math.round(x.inc/100)*100))}, without one-off sales</small></div>
  <h2>Expenses each month</h2><div class="panel" style="padding-block:4px">${cats.map(c=>`<div class="brow"><label for="b_${esc(c.id)}" style="color:var(--ink);font-size:16px">${esc(c.name)}</label><input id="b_${esc(c.id)}" data-cat="${esc(c.id)}" inputmode="decimal" value="${v(c)}"><small>${esc(x.y)} average ${esc(money(Math.round((x.g[c.id]||0)/100)*100))}${cur?` · ${MON[+m.slice(5)-1]} so far ${esc(money(act[c.id]||0))}`:''}${bill[c.id]?` · Bills on the calendar ${esc(money(bill[c.id]))} a month`:''}</small></div>`).join('')}</div>
  <div class="wrap" style="margin-top:14px"><button data-act="trim">Cut all by 5%</button><button data-act="avg">Back to ${esc(x.y)} averages</button></div>
  <button class="pri" data-act="savebud" style="width:100%;margin-top:14px">Save ${esc(S.by)} budget</button>`}
function budSum(){
  const inc=cents($('b_inc').value)||0,tot=[...document.querySelectorAll('[data-cat]')].reduce((a,e)=>a+(cents(e.value)||0),0),sp=split(inc,banks()),have=sp[mainBank().id],gap=have-tot;
  $('bsum').innerHTML=`<h1 style="font-size:32px" class="${gap<0?'neg':''}">${gap<0?'Short by '+esc(money(-gap)):esc(money(gap))+' to spare'} a month</h1><p style="margin-top:8px">After the split, Expenses gets ${esc(money(have))}. This plan needs ${esc(money(tot))} a month, or ${esc(money(tot*12))} for the year.</p><div class="split" style="background:var(--panel)">${banks().map(b=>`<div><span>${esc(b.name)}</span>${M(sp[b.id])}</div>`).join('')}</div>`}

/* ---------- settings: every change is saved from its own window ---------- */
const splitBox=l=>{const sp=split(100000,l);return`<div class="split">${l.filter(b=>!b.off).map(b=>`<div><span>${esc(b.name)}</span>${M(sp[b.id])}</div>`).join('')}</div>`};
const accFee=id=>S.plans.find(p=>p.id==='fee-'+id);
const oldCats=()=>S.set.cats.filter(c=>c.off&&!c.to).map(c=>({c,n:all().filter(t=>t.kind==='out'&&t.cat===c.id).length})).filter(x=>x.n);
/* Settings opens on a short menu. Each section is a page of its own with a way back that stays in view. */
const THEMES=[['','Same as my device'],['light','Light'],['dark','Dark']];
/* What to call the machine in front of the person. */
const dev=()=>matchMedia('(min-width:1000px) and (pointer:fine)').matches?'computer':'phone';
const SETS=[
  ['split','Split banks and percentages',()=>`${banks().length} banks, ${banks().filter(b=>!b.main).map(b=>b.pct+'%').filter((x,i,l)=>l.indexOf(x)===i).join(', ')||'no split'}`],
  ['kept','Where money is kept',()=>places().map(a=>a.name).join(', ')],
  ['cats','Expense categories',()=>{const n=tops().reduce((a,c)=>a+kids(c.id).length,0);return`${tops().length} categories${n?`, ${n} sub-categor${n>1?'ies':'y'}`:''}`}],
  ['people','People and money sign',()=>S.people.map(p=>p.name).join(' and ')+', '+S.set.currency],
  ['pockets','Pockets',()=>pockets().map(p=>p.name).join(', ')||'Money for a helper or a child'],
  ['look','Dark or light',()=>THEMES.find(t=>t[0]===THEME.get())[1]],
  ['phone','This phone',()=>cloud.installed()?'Notifications, password, sign out, remove account':'Install, notifications, sign out, remove account'],
  ['import','Bring in past records',()=>S.imps.length?`${S.imps.length} imported ${S.imps.length===1?'file':'files'}`:'Import a CSV file'],
  ['back','Back up',()=>{const d=localStorage['family-copy'];return d?'Last full copy '+nice(d):`No full copy saved from this ${dev()} yet`}],
  ['reset','Reset the app',()=>'Clear the figures, or start from scratch'],
  ['help','Help and questions',()=>'How things work, currencies, privacy, tips'],
  ...(FAMILY.support?.number?[['support','Support Trac€',()=>{const n=cloud.owner?giftsIn().filter(g=>!g.thanks).length:0;return n?`${n} waiting for your thanks`:'Say thank you to the developer'}]]:[])];
/* What people sent the developer. Only the home that runs this copy of the app holds what others sent. */
const byAt=(a,b)=>a.at<b.at?1:-1,giftsIn=()=>S.gifts.filter(g=>g.home).sort(byAt),giftsOut=()=>S.gifts.filter(g=>g.uid===S.uid).sort(byAt);
/* help.js holds the answers and the search. It is loaded the first time help opens. */
let helpWait;const helpLoad=()=>helpWait??=new Promise((ok,no)=>{const e=document.createElement('script');e.src='help.js';e.onload=ok;e.onerror=()=>{helpWait=null;e.remove();no()};document.head.append(e)});
const helpFill=()=>{if($('qa'))$('qa').innerHTML=voice(qaList());const t=$('hg');if(t&&window.HELP)t.innerHTML=opts(HELP.TOPICS.map(h=>[h[0],h[1]]),S.hg)};
const qaRow=(x,open)=>`<details class="qa" ${open===true?'open':''}><summary>${esc(x.q)}</summary>${x.a?`<p>${esc(x.a)}</p>`:''}${x.s?`<ol>${x.s.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:''}${x.n?`<p>${esc(x.n)}</p>`:''}${x.go&&!S.set.setup?`<button data-act="helpgo" data-v="${esc(x.go)}">Take me there</button>`:''}</details>`;
function qaList(){
  if(!window.HELP){helpLoad().then(helpFill,()=>{if($('qa'))$('qa').innerHTML='<p class="err">The answers could not be opened. Check your connection and open this page again.</p>'});return'<p class="dim">Opening the answers…</p>'}
  const q=(S.hq||'').trim();if(!q)return(HELP.TOPICS.find(h=>h[0]===S.hg)||HELP.TOPICS[0])[2].map(qaRow).join('');
  const r=HELP.find(q);return r.list.length?(r.sure?'':'<p class="dim">Nothing fits all of those words. These come closest.</p>')+r.list.map((x,i)=>qaRow(x,!i&&r.sure)).join(''):'<p class="dim">No answer has those words. Try other words, such as “goal” or “charge”, or clear the search and choose a topic.</p>'}
const qaBox=()=>`<input id="hq" type="search" placeholder="Ask a question or type a word" aria-label="Search for an answer" value="${esc(S.hq||'')}"><label id="hg_l" ${S.hq?'hidden':''}>Topic<select id="hg">${window.HELP?opts(HELP.TOPICS.map(h=>[h[0],h[1]]),S.hg):''}</select></label><div id="qa" class="panel">${qaList()}</div>`;
const SETV={
  help:()=>{S.hg??='about';return qaBox()+`
  <label class="ck"><input type="checkbox" id="htips" ${localStorage[NOTIPS]?'':'checked'}>Show tips with the notifications on this phone</label>`},
  support:()=>{const c=FAMILY.support,I=cloud.owner?giftsIn():[],O=giftsOut();return`<div class="panel stackf"><p style="margin:0">Trac€ is free, and one person builds it. If it helped you find even one lost dollar, you can send something back. Any amount keeps it going, and nothing is locked if you don’t.</p>
    <div><small>${esc(c.ways.join(' or '))}</small><div class="big" style="font-size:36px">${esc(c.number)}</div></div><button data-act="copynum">Copy the number</button><p class="dim" style="margin:0">Send it in your ${esc(c.ways.join(' or '))} app, and check the name before you confirm. Trac€ can’t take the money for you and never asks for your PIN.</p>
    <button class="pri" data-act="give">I have sent something</button></div>
    ${I.length?`<h3>What people sent</h3>${I.map(g=>`<div class="panel stackf"><div class="row"><b>${esc(g.name||'Someone')}</b><span class="num fit">${esc(g.cur||'')}${esc((g.amt/100).toFixed(2).replace(/\.00$/,''))}</span></div><small>${esc(nice(iso(new Date(g.at))))} · ${esc(g.way)}. Check that it reached you.</small>${g.note?`<p class="note">${esc(g.note)}</p>`:''}<div class="proof">${(g.rc||[]).map(thumb).join('')}</div>${g.thanks?`<p style="margin:0">You wrote: ${esc(g.thanks)}</p>`:`<label>Your thank-you<input id="ty_${esc(g.id)}" data-ty maxlength="400" placeholder="Thank you, ${esc(g.name||'friend')}!"></label><button class="pri" data-act="thank" data-id="${esc(g.id)}">Send the thank-you</button>`}</div>`).join('')}`:''}
    ${O.length?`<h3>What you sent</h3><div class="strips">${O.map(g=>`<div class="strip"><span>${esc(nice(iso(new Date(g.at))))}</span><span class="num">${esc(g.cur||'')}${esc((g.amt/100).toFixed(2).replace(/\.00$/,''))}</span><small>${g.thanks?`${esc(g.from||'The developer')}: ${esc(g.thanks)}`:'Delivered. A personal thank-you comes as a notification.'}</small></div>`).join('')}</div>`:''}`},
  split:()=>`<div class="wrap"><button data-act="banked" data-id="">Add a bank</button>${S.set.setup?'':'<button data-act="recon">Reconcile banks</button>'}</div><div class="strips">${banks().map(b=>`<button class="strip" data-act="banked" data-id="${esc(b.id)}"><span>${esc(b.name)}</span><span class="num">${b.main?'The rest':esc(b.pct)+'%'}</span><small>${b.main?'Keeps whatever is left':b.of==='all'?'Of the full income':'Of what is left after the first share'}${holders(b.id).length?' · Bound to '+esc(holders(b.id).map(p=>p.name).join(' and ')):''}</small></button>`).join('')}</div>
  <div><small>How 1,000 of income splits now</small><div class="panel" style="padding:4px;margin-top:6px">${splitBox(banks())}</div></div>`,
  pockets:()=>`<p style="margin:0">A pocket is for someone you give money to, such as a helper with petty cash or a child with pocket money. They sign in on their own phone, record what they buy and ask for more. They see only their own pocket, and nothing else of ~ours~.</p>${pockets().length?`<div class="strips">${pockets().map(pocketRow).join('')}</div>`:''}<button class="pri" data-act="pocketed">Add a pocket</button>${pocketsOld().length?`<h3>Closed pockets</h3><div class="strips">${pocketsOld().map(pocketRow).join('')}</div>`:''}`,
  look:()=>`<div class="panel stackf">${THEMES.map(([k,n])=>`<button class="choice" data-act="theme" data-v="${k}" aria-pressed="${THEME.get()===k}">${n}</button>`).join('')}<small>This changes only this ${dev()}.${many()?' Everyone in your home chooses their own.':''}</small></div>`,
  kept:()=>`${S.set.setup?'':`<div class="wrap">${places().length>1?'<button data-act="xfer">Move money</button>':''}<button data-act="count">Count the money</button></div>`}<button data-act="acced" data-id="">Add a bank account, wallet or cash place</button><div class="strips">${places().map(a=>`<button class="strip" data-act="acced" data-id="${esc(a.id)}"><span>${esc(a.name)}</span><span class="dim">Change</span><small>${PT[a.type]} · ${esc(feeText(a))}${accFee(a.id)?` · ${esc(money(accFee(a.id).amt))} monthly fee`:''}${holders('p:'+a.id).length?' · Bound to '+esc(holders('p:'+a.id).map(p=>p.name).join(' and ')):''}</small></button>`).join('')}${places().some(a=>a.type!=='cash')?`<button class="strip" data-act="imtt"><span>IMTT tax on transfers</span><span class="${imtt()===''?'err':'num'}">${imtt()===''?'Not set':esc(+imtt())+'%'}</span><small>Added to transfers from a bank or wallet</small></button><button class="strip" data-act="nofee"><span>Small amounts without charges</span><span class="num">${chargeOf(0,noFeeSet(),'$')?'Up to '+esc(money(chargeOf(0,noFeeSet(),'$'))):'Off'}</span><small>${S.set.nofeewd?'Swipes, transfers and cash withdrawals':'Swipes and transfers'}, IMTT included</small></button>`:''}</div>${places().length>1?'<small>To remove one you no longer use, tap it. The button is at the end.</small>':''}`,
  cats:()=>`${oldCats().map(x=>`<button class="due" style="width:100%;text-align:left;margin:0" data-act="cated" data-id="${esc(x.c.id)}">You removed “${esc(x.c.name)}”, and ${x.n} old entries still use it. Tap to choose where they go.</button>`).join('')}<button data-act="cated" data-id="">Add a category</button><div class="tiles">${tops().map(c=>`<button data-act="cated" data-id="${esc(c.id)}">${esc(c.name)}${kids(c.id).length?`<small>${kids(c.id).length} sub-categor${kids(c.id).length>1?'ies':'y'}</small>`:''}</button>`).join('')}</div>`,
  people:()=>`${S.set.guide?`<div class="seg"><button data-act="alone" aria-pressed="${alone()}">Just me</button><button data-act="addp" data-v="1" aria-pressed="${many()}">My family</button></div>`:''}<div class="panel stackf">${S.people.map(p=>{const i=p.uid===S.uid;return`<div class="stackf" style="gap:8px"><div class="row" style="align-items:end"><label>${i?'Your name':p.uid?'Name':'Name, not joined yet'}<input id="pn_${esc(p.id)}" value="${esc(p.name)}" autocomplete="off"></label>${many()?`<label>WhatsApp number<input id="pp_${esc(p.id)}" inputmode="tel" placeholder="263…" value="${esc(p.phone||'')}"></label>`:''}</div>${i?'':`<div class="wrap">${S.set.guide?'':p.uid?`<button data-act="invite" data-v="password" data-id="${esc(p.id)}">New password link</button>`:`<button data-act="invite" data-v="join" data-id="${esc(p.id)}">Invite ${esc(p.name||'them')}</button>`}${p.uid||S.tx.some(t=>t.who===p.id||t.by===p.id)||S.hist.some(t=>t.who===p.id)||S.plans.some(x=>x.who===p.id)?'':`<button data-act="rmp" data-id="${esc(p.id)}">Remove</button>`}</div>`}</div>`}).join('')}${!S.set.guide?'<button data-act="addfam">Add a family member</button>':many()?'<button data-act="addp">Add another person</button>':''}<label>Money sign<input id="s_cur" maxlength="4" value="${esc(S.set.currency)}"></label>${S.set.setup?'':'<button class="pri" data-act="savepeople">Save names and money sign</button>'}</div>${!S.set.setup&&cloud.owner?`<div class="panel stackf"><h3>Give the app to someone else</h3><p style="margin:0">They get their own private space, alone or with their family. They can’t see your records, and you can’t see theirs.</p><button data-act="invite" data-v="new">Make an invitation</button></div>`:''}`,
  import:()=>`<div class="panel stackf"><p style="margin:0">Starting partway through the year? Fill in the template in Google Sheets or Excel, save it as CSV, then import it here. You check everything before it is saved.</p>${dl?'<button data-act="tmpl">Download the CSV template</button>':''}<label>Import a CSV file<input id="i_file" type="file" accept=".csv,.txt,text/csv,text/plain,text/tab-separated-values,application/vnd.ms-excel"></label>${S.imps.map(b=>`<div class="row"><small>${esc(b.file||'CSV file')}: ${b.n} entries, imported ${esc(nice(iso(new Date(b.at))))}</small><button class="fit" data-act="rmimp" data-id="${esc(b.id)}">Remove</button></div>`).join('')}</div>`,
  phone:()=>`${cloud.installed()?'':`<div class="panel stackf"><h3>Install the app</h3><p style="margin:0">It gets its own icon and opens like any other app.</p>${cloud.canInstall()?`<button class="pri" data-act="install">Install on this ${dev()}</button>`:dev()==='computer'?'<p class="dim" style="margin:0">In Chrome or Edge, click the install icon at the end of the address bar.</p>':'<p class="dim" style="margin:0">In Chrome, open the menu with the three dots and tap “Add to Home screen”, then Install.</p>'}</div>`}
  <div class="panel stackf"><h3>Notifications</h3>${!cloud.push.can?'<p style="margin:0">This browser can’t show notifications. Install the app with Chrome, then look here again.</p>':cloud.push.blocked()?dev()==='computer'?'<p style="margin:0">Notifications are blocked. Click the icon beside the address at the top of the browser, then allow notifications.</p>':'<p style="margin:0">Notifications are blocked. Open the phone’s settings, then Apps, find this app or Chrome, and allow notifications.</p>':S.pushOn==null?'<p class="dim" style="margin:0">Checking…</p>':S.pushOn?`<p style="margin:0">On. ${many()?`This ${dev()} tells you when ${esc(S.people.filter(p=>p.id!==myId()).map(p=>p.name).join(' or '))} adds an entry, comments, writes in the chat, plans a day or asks for locked money.`:`This ${dev()} tells you when someone else in your home adds an entry.`}</p><div class="row"><button data-act="pushtest">Send a test</button><button data-act="pushoff">Turn off</button></div>`:`<p style="margin:0">${many()?`Know each time ${esc(S.people.filter(p=>p.id!==myId()).map(p=>p.name).join(' or '))} records money in or out.`:'These are for families: each phone hears when someone else adds an entry.'}</p><button data-act="pushon">Turn on notifications</button>`}</div>
  <div class="panel stackf"><h3>Password</h3><label>New password, at least 8 characters<input id="s_pw" type="password" autocomplete="new-password"></label><button data-act="newpw">Change password</button></div>
  <button data-act="signout">Sign out of this ${dev()}</button><button class="warn" data-act="leave">Remove my account</button>`,
  back:()=>`<div class="panel stackf"><h3>Full copy</h3><p style="margin:0">Your records are kept online, but the free database makes no copies of its own. Save a full copy once a month and keep it somewhere safe, such as Google Drive. It holds everything except the receipt photos.</p><button class="pri" data-act="fullcopy">Save a full copy</button><small>To use a copy, open Settings, Reset the app, and add it there.</small></div>
  <div class="panel stackf"><h3>List of entries</h3><p style="margin:0">All entries in one CSV file, to open in Google Sheets or Excel.</p><button data-act="csv">Download all entries</button></div>`,
  reset:()=>`<div class="panel stackf"><h3>Reset figures only</h3><p style="margin:0">Every amount goes back to zero. Your banks, percentages, places, categories and names stay as they are.</p><button data-act="reset" data-v="fig">Reset figures only</button></div>
  <div class="panel stackf"><h3>Start from scratch</h3><p style="margin:0">Everything is cleared, then the app takes you through setting it up again, step by step.</p><button class="warn" data-act="reset" data-v="all">Start from scratch</button></div>
  <h3>Copies you can bring back</h3><label class="filebtn">Add a copy from a file<input id="copyf" type="file" accept=".json,application/json"></label>${!S.baks?'<p class="dim">Looking for copies…</p>':S.baks.length?S.baks.map(b=>`<div class="panel stackf"><span>${esc(copyName(b))}<br><small>${b.n} ${b.n===1?'entry':'entries'}</small></span><div class="row"><button data-act="unreset" data-id="${esc(b.id)}">Bring it back</button><button class="warn" data-act="rmcopy" data-id="${esc(b.id)}">Delete this copy</button></div></div>`).join(''):`<p class="dim">${S.baks.err?'The copies can’t be reached. Check your connection and open this page again.':'None yet. The app keeps a copy each time you reset, so you can bring everything back.'}</p>`}`};
/* On a phone the menu and the chosen section are two pages. On a wide screen they stand side by side. */
function set(){
  const p=SETS.find(x=>x[0]===S.sp),n=oldCats().length,nm=t=>t==='This phone'?'This '+dev():t,hb=p?.[0]==='help'&&S.hb;
  return`<div class="setw${p?' on':''}"><div class="smenu"><h1 class="t">Settings</h1><div class="strips">${SETS.map(([k,t,sub])=>`<button class="strip menu" data-act="sect" data-v="${k}" ${S.sp===k?'aria-current="page"':''}><span>${nm(t)}</span>${CHEV}<small>${esc(sub())}</small>${k==='cats'&&n?`<small class="err">${n} removed ${n===1?'category needs':'categories need'} sorting</small>`:''}</button>`).join('')}</div></div>
  <div class="spage">${p?`<div class="back"><button ${hb?'data-act="hback"':'class="tomenu" data-act="sect" data-v=""'}>Back</button><h2>${nm(p[1])}</h2></div><div class="stackf">${SETV[p[0]]()}</div>`:'<p class="dim">Choose what you want to change.</p>'}</div></div>`}

/* ---------- reset: a full copy is saved first, then documents are cleared one by one ---------- */
const COLL=['tx','history','budgets','plans','talk','locks','asks','days','chat','wants'];
const wait=ms=>new Promise(f=>setTimeout(f,ms));
/* The store limits how fast it can be written, so a refused call waits and tries again. */
async function steady(fn){for(let i=0;;i++)try{return await fn()}catch(e){if(i>4||!/^(resource_exhausted|unavailable)$/.test(e?.code))throw e;await wait(600*2**i)}}
const plain=o=>JSON.parse(JSON.stringify(o));
const copyName=b=>{const d=new Date(b.at);return`${b.kind==='file'?'Brought in from a file':b.kind==='back'?'Before an older copy was brought back':b.kind==='all'?'Before starting from scratch':'Before the figures were reset'}, ${nice(iso(d))} at ${pad(d.getHours())}:${pad(d.getMinutes())}`};
async function readAll(){
  if(cloud.queue().length)throw'Something you saved without a connection is still waiting to be sent. Connect, wait until it is gone, then try again.';
  const items=[],s=await steady(()=>db.doc('settings/main').get());if(!s.exists||s.metadata?.fromCache)throw{};items.push(['settings/main',plain(s.data())]);
  for(const c of['people','pockets',...COLL]){const q=await steady(()=>db.collection(c).get());if(q.metadata?.fromCache)throw{};for(const d of q.docs)items.push([c+'/'+d.id,plain(d.data())])}
  return items}
const entriesIn=items=>items.reduce((n,[p,d])=>n+(p.startsWith('tx/')?1:p.startsWith('history/')?(d.rows||[]).length:0),0);
const photosIn=items=>[...new Set(items.flatMap(([p,d])=>/^(tx|plans)\//.test(p)?d.rc||[]:p.startsWith('history/')?(d.rows||[]).flatMap(r=>r.rc||[]):[]).map(r=>r.id))];
/* The copy is plain ASCII text in parts. Its heading is written last, so a half-saved copy is never listed. */
async function saveCopy(kind,items){
  const id='r'+Date.now().toString(36),text=JSON.stringify(items).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')),n=Math.ceil(text.length/90000);
  for(let i=0;i<n;i++)await steady(()=>db.doc(`backups/${id}/parts/${i}`).set({s:text.slice(i*90000,(i+1)*90000)}));
  if(await copyText(id,n)!==text)throw'The copy could not be checked, so nothing was cleared. Try again.';
  await steady(()=>db.doc('backups/'+id).set({at:new Date().toISOString(),by:myId(),kind,parts:n,n:entriesIn(items),rc:photosIn(items)}))}
async function copyText(id,n){let t='';for(let i=0;i<n;i++){const s=await steady(()=>db.doc(`backups/${id}/parts/${i}`).get());if(!s.exists)throw'Part of this copy is missing.';t+=s.data().s}return t}
async function loadCopies(){try{const q=await db.collection('backups').get();S.baks=q.docs.map(d=>({...d.data(),id:d.id})).filter(b=>b.parts).sort((a,b)=>a.at<b.at?1:-1)}catch{S.baks=Object.assign([],{err:true})}if(S.tab==='set'&&S.sp==='reset')render(true)}
/* Works through [path, data] pairs. No data means delete. What is left stays in S.ops.l, so a second try carries on. */
async function runOps(b){const l=S.ops.l,n=l.length;while(l.length){const[p,d]=l[0];b.textContent=`Working, ${n-l.length+1} of ${n}`;await steady(()=>d?db.doc(p).set(d,true):db.doc(p).delete(true));l.shift()}S.ops=null}
/* The screen stays still while records are being cleared or brought back. */
const still=async fn=>{S.busy=true;try{await fn()}finally{S.busy=false}};
const pending=k=>S.ops?.key===k;
const noMoney=o=>{const{split:_,loan:_l,acc:_a,fee:_f,feep:_p,ty:_y,tax:_t,taxp:_q,feeBank:_b,fsplit:_s,ch:_c,settle:_e,...x}=o;return x};
/* What "figures only" does to each record. Bills go on from their next date, and pledges remember what was given. */
function figureOps(items,c){
  const ops=[],D=c.debts?[]:debts(),t0=today(),next=p=>occ({...p,until:p.until||''},t0,addDays(t0,800))[0];
  for(const[p,d]of items){const[col,id]=p.split('/');
    if(col==='tx'){const x=D.find(x=>x.t.id===id&&x.left>0);ops.push(x?[p,{...noMoney(d),bank:'',debt:{...d.debt,pre:x.paid}}]:[p])}
    if(col==='history')ops.push(c.hist?[p]:[p,{...d,rows:(d.rows||[]).map(noMoney)}]);
    if(col==='budgets'&&c.bud)ops.push([p]);
    if(col==='plans'){const fee=id.startsWith('fee-');if(d.type==='own')continue;if((c.plans&&!fee)||d.closed){ops.push([p]);continue}
      const kept=c.hist?[]:planPaid(id).filter(t=>t.hist),got=sum(planPaid(id).filter(t=>!kept.includes(t))),x={...d};
      if(d.type==='rec'){delete x.done;x.first=next(d);if(!x.first){ops.push([p]);continue}}
      if(d.type==='inc'){delete x.done;if(d.every==='once'){x.amt=incLeft({...d,id},d.first);if(!x.amt){ops.push([p]);continue}}else{x.first=next(d);if(!x.first){ops.push([p]);continue}}}
      if(d.type==='pledge'){if(d.plan==='rep'){x.pre=0;x.first=next(d)||d.first;x.skip=sum(kept);if(!x.skip)delete x.skip}else x.pre=(d.pre||0)+got}
      if(JSON.stringify(x)!==JSON.stringify(d))ops.push([p,x])}}
  /* Requests and day plans are about the old figures. Locks stay, at the amount that was last agreed. */
  const gone=new Set(ops.filter(o=>!o[1]).map(o=>o[0])),kept=on=>{const i=on.indexOf(':'),k=on.slice(0,i),id=on.slice(i+1);return k==='plan'?!gone.has('plans/'+id):k==='tx'&&(S.tx.some(t=>t.id===id)?!gone.has('tx/'+id):!c.hist)};
  for(const[p,d]of items){const[col,id]=p.split('/');if(col==='asks'||col==='days'||col==='wants'||(col==='talk'&&!kept(d.on)))ops.push([p]);
    if(col==='locks'){const amt=joined().length?floor(id):d.amt;if(amt!==d.amt)ops.push([p,{...d,amt,at:now()}])}}
  return ops.sort((a,b)=>!!b[1]-!!a[1])}
/* What a new home starts with. Setup lets people change all of it. */
const rest={id:'main',name:'Expenses',main:true},part=(id,name,pct,of='rest')=>({id,name,pct,of});
const SPLITS={
  tithe:['Tithe first, then offerings, savings and seeds',()=>[{...part('tithe','Tithe',10,'all'),inv:true,rcp:true},part('offer','Offerings',10),part('own','Own tithe',10),part('little','Little ones',10),part('savings','Savings',10),part('seeds','Seeds',10),rest]],
  tithe2:['Tithe and savings only',()=>[{...part('tithe','Tithe',10,'all'),inv:true,rcp:true},part('savings','Savings',10),rest]],
  half:['50% needs, 30% wants, 20% savings',()=>[part('wants','Wants',30,'all'),part('savings','Savings',20,'all'),{...rest,name:'Needs'}]],
  save:['Savings first, the rest for expenses',()=>[part('savings','Savings',10,'all'),part('emerg','Emergencies',5,'all'),rest]],
  none:['No split, one bank for everything',()=>[rest]]};
const START=()=>({currency:S.set.currency||'$',setup:'who',guide:true,banks:SPLITS.tithe[1](),
  cats:[['veh','Vehicle expenses'],['fuel','Fuel','veh'],['car','Repairs and licences','veh'],['park','Parking and tolls','veh'],['ride','Taxis and transport'],['rent','Rentals'],['power','Electricity, gas and rates'],['data','Data, airtime and subscriptions'],['food','Groceries'],['eat','Eating out and treats'],['home','Home, security and help'],['baby','Children and baby'],['health','Medication and health'],['care','Clothes and personal care'],['church','Church and spiritual'],['gifts','Family support and gifts'],['tech','Phones and electronics'],['tax','Fines and tax'],['fees','Bank and transfer charges'],['unexp','Missing cash'],['other','Other']].map(([id,name,parent])=>({id,name,...(parent&&{parent})}))});
async function doReset(kind,b){
  if(!pending(kind)){const c={hist:$('x_hist')?.checked,debts:$('x_debts')?.checked,plans:$('x_plans')?.checked,bud:$('x_bud')?.checked};
    b.textContent='Saving a copy first';const items=await readAll();await saveCopy(kind,items);
    const set=items[0][1];S.ops={key:kind,l:kind==='all'?[...items.filter(([p])=>COLL.includes(p.split('/')[0])).map(([p])=>[p]),['settings/main',START()]]:[...figureOps(items,c),['settings/main',{...set,setup:'money'}]]}}
  try{await still(()=>runOps(b))}catch{throw'The connection stopped before everything was cleared. Your copy is safe. Tap the button to carry on.'}
  S.baks=null;S.sp='';S.tab='home';S.dirty=false;close();render(true);scrollTo(0,0);toast(kind==='all'?'All clear. Let’s set it up.':'The figures are cleared')}
async function bringBack(id,b){
  if(!pending(id)){b.textContent='Reading the copy';const h=await steady(()=>db.doc('backups/'+id).get());if(!h.exists)throw'This copy is no longer there.';
    const old=JSON.parse(await copyText(id,h.data().parts)),now=await readAll(),had=new Map(now.map(([p,d])=>[p,JSON.stringify(d)])),want=new Set(old.map(x=>x[0]));
    if(now.some(([p])=>COLL.includes(p.split('/')[0])))await saveCopy('back',now);
    const ppl=old.filter(([p])=>p.startsWith('people/')&&had.has(p)).map(([p,d])=>{const x=JSON.parse(had.get(p));delete x.phone;return[p,{...x,name:d.name,...(d.phone!=null&&{phone:d.phone})}]});
    /* Pockets are never cleared, so only one that is missing here comes back. Its sign-in does not. */
    const pks=old.filter(([p])=>p.startsWith('pockets/')&&!had.has(p)).map(([p,{joined:_,...d}])=>[p,d]);
    /* A chat message that is still here keeps the reactions it has now. */
    const l=[...old.filter(([p])=>COLL.includes(p.split('/')[0])&&!(p.startsWith('chat/')&&had.has(p))),...ppl,...pks].filter(([p,d])=>had.get(p)!==JSON.stringify(d));
    /* Chat messages written since the copy was made are kept. */
    l.push(...now.filter(([p])=>COLL.includes(p.split('/')[0])&&!p.startsWith('chat/')&&!want.has(p)).map(([p])=>[p]),['settings/main',old[0][1]]);S.ops={key:id,l}}
  try{await still(()=>runOps(b))}catch{throw'The connection stopped partway. Tap the button to carry on.'}
  S.baks=null;S.sp='';S.tab='home';S.dirty=false;close();render(true);scrollTo(0,0);toast('Everything is back as it was')}
async function dropCopy(id){
  const b=S.baks.find(b=>b.id===id),keep=new Set([...S.baks.filter(x=>x.id!==id).flatMap(x=>x.rc||[]),...[...all(),...S.plans].flatMap(t=>(t.rc||[]).map(r=>r.id))]);
  await steady(()=>db.doc('backups/'+id).delete());for(let i=0;i<b.parts;i++)await steady(()=>db.doc(`backups/${id}/parts/${i}`).delete());
  for(const x of b.rc||[])if(!keep.has(x))await assets?.delete?.(x).catch(()=>{})}

/* ---------- first opening: nothing is saved yet ---------- */
const fresh=()=>`<div class="brand"><img src="icons/logo.svg" alt="" width="88" height="88"><h1>Trac€</h1></div><p>See what comes in, where it goes and what is left, on your own or with your family.</p><div class="stackf"><button class="pri" data-act="begin">Set it up</button><label class="filebtn">Bring in a full copy<input id="full" type="file" accept=".json,application/json"></label><small>A full copy is a file from this app, saved under Settings.</small>${ERR}</div>`;
const isCopy=l=>Array.isArray(l)&&l.length&&l.every(x=>Array.isArray(x)&&/^(settings\/main|(people|tx|history|budgets|plans|talk|locks|asks|days|chat|pockets|wants)\/[\w:.-]+)$/.test(x[0])&&x[1]&&typeof x[1]==='object')&&l.some(x=>x[0]==='settings/main'&&Array.isArray(x[1].banks)&&Array.isArray(x[1].cats))&&l.some(x=>x[0].startsWith('people/'));
async function readCopy(file){let l;try{l=JSON.parse(await file.text())}catch{}if(!isCopy(l))throw'This is not a full copy from this app.';return l}
/* People choose who they are again, because sign-ins are different here. Settings go in last, so a half-finished copy never opens. */
async function firstCopy(file){
  const l=await readCopy(file),main=l.find(x=>x[0]==='settings/main'),ops=[...l.filter(x=>x!==main).map(([p,d])=>{if(p.startsWith('pockets/')){const{joined:_,...x}=d;return[p,x]}if(!p.startsWith('people/'))return[p,d];const{uid:_,seen:_s,...x}=d;return[p,x]}),main],n=ops.length;
  const say=t=>{const e=$('ferr');e.hidden=false;e.className='';e.textContent=t};
  while(ops.length){say(`Bringing in ${n-ops.length+1} of ${n}`);await steady(()=>db.doc(ops[0][0]).set(ops[0][1],true));ops.shift()}}
/* A copy brought in later joins the list of copies, and nothing changes until it is chosen there. */
async function laterCopy(file){const l=await readCopy(file),main=l.find(x=>x[0]==='settings/main');await saveCopy('file',[main,...l.filter(x=>x!==main)]);S.baks=null;await loadCopies();toast('The copy is in the list below')}
async function fullCopy(){const items=await readAll();await dl.save({filename:'trace-copy-'+today()+'.json',data:JSON.stringify(items)});localStorage['family-copy']=today()}

/* ---------- guided setup: one step on screen at a time, kept in settings.setup so either phone can carry on ---------- */
const BILLS=[['Rent','rent'],['Electricity','power'],['Internet and data','data'],['School fees','baby','m4'],['Security and help','home'],['Medical aid','health']];
const STEPS=[
  ['who','Who is using it?','Use it on your own, or share it with your family. You can change this later.','Use the names you call each other, because the app says who spent or received the money. Add WhatsApp numbers with the country code and no plus sign, such as 263771234567.',()=>SETV.people()],
  ['split','How should income be split?','Each income is shared into these banks by itself. Tap one to change its name or percentage, or to remove it.','Start from the choice that is closest to how you do it, then change any part. A share can come off the full income, like a tithe, or off what is left after that. All day to day spending comes out of the bank that keeps the rest.',()=>`<label>Start from<select id="tpl">${opts([['','Choose a way to split'],...Object.entries(SPLITS).map(([k,v])=>[k,v[0]])],Object.keys(SPLITS).find(k=>JSON.stringify(SPLITS[k][1]().map(b=>[b.id,b.pct,b.of]))===JSON.stringify(banks().map(b=>[b.id,b.pct,b.of]))))}</select></label>`+SETV.split()],
  ['kept','Where do you keep the money?','Add each bank account and mobile wallet. Tap a place to change it.','Use the real name, such as CBZ, Stanbic or EcoCash. Enter what it charges for a swipe, a withdrawal and a transfer, and the IMTT tax once. The app then takes the right charge off and shows what you can really spend.',()=>SETV.kept()],
  ['money','How much do you have now?','Count the cash and check each balance today. Leave a place empty if it holds nothing.','If this is money you have not tithed yet, choose to share it by your percentages. If that is already done, put it all in the bank that keeps the rest, or type how much belongs to each one.',()=>moneyStep()],
  ['cats','What do you spend on?','These come ready to use. Tap one to rename it, remove it, or add something under it.','Keep the main list short and put the details underneath. Vehicle expenses holds Fuel, Repairs and Parking, so you see the total and what makes it up.',()=>SETV.cats()],
  ['bills','Which bills come back?','They go on the calendar, so you see them before they are due. Tap one to fill in its amount and date.','Start with rent, electricity and data. For a bill due on the last day, choose “Every month end”, because months end on different dates. School fees can come back every 4 months, and a licence every year.',()=>{const L=plansOf('rec'),have=new Set(L.map(p=>low(p.name)));return`${L.length?`<div class="strips">${L.map(p=>`<button class="strip" data-act="plan" data-v="rec" data-id="${esc(p.id)}"><span>${esc(p.name)}</span>${M(p.amt)}<small>${esc(EVERYDAY[p.every]||'')}, next ${esc(nice(p.first))}</small></button>`).join('')}</div>`:''}<div class="wrap">${BILLS.map(([n,c],i)=>have.has(low(n))?'':`<button data-act="bill" data-v="${i}">${n}</button>`).join('')}<button data-act="plan" data-v="rec">Another bill</button></div>`}],
  ['more','Debts, pledges and goals','Add what you already owe or are saving for. You can also do this later under Plans.','For money you borrowed before today, leave the bank on “None”, because that money is already in what you counted. For a church pledge you give every month, choose the repeating kind. It needs no end.',()=>{const d=debts().filter(x=>x.left),n=k=>k?`${k} added`:'';return`<div class="strips">${[['newdebt','owe','Money ~we~ owe',n(d.filter(x=>x.d.dir==='owe').length)],['newdebt','owed','Money owed to ~us~',n(d.filter(x=>x.d.dir==='owed').length)],['plan','inc','Income that is coming',n(incComing().length)],['plan','pledge','A church pledge',n(plansOf('pledge').length)],['plan','goal','Something to save for',n(plansOf('goal').length)]].map(([a,v,t,s])=>`<button class="strip menu" data-act="${a}" data-v="${v}"><span>${t}</span><span class="dim">${s||'Add'}</span></button>`).join('')}</div><p class="dim" style="margin:0">Next steps when you finish: bring in past records from a CSV file${many()?`, and invite ${esc(S.people.filter(p=>!p.uid).map(p=>p.name).join(' and ')||'your family')}`:''}. ${many()?'Both are':'It is'} in Settings.</p>`}]];
const OPEN='tx/open',opening=()=>S.tx.find(t=>t.id==='open');
function moneyStep(){const o=opening(),v=x=>x?String(x/100):'';
  return`<div class="panel stackf">${places().map(a=>`<label>${esc(a.name)}<input id="o_${esc(a.id)}" data-o="${esc(a.id)}" inputmode="decimal" autocomplete="off" placeholder="0" value="${v(o?.ch?.[a.id])}"></label>`).join('')}</div>
  <div class="panel stackf"><label>Which split banks does it belong to?<select id="m_how">${opts([['main','Put it all in '+mainBank().name],['share','Share it by ~our~ percentages'],['type','I will type each bank']],o?.how||'main')}</select></label>${banks().map(b=>`<label class="mb">${esc(b.name)}<input id="m_${esc(b.id)}" data-m="${esc(b.id)}" inputmode="decimal" autocomplete="off" placeholder="0" value="${v(o?.split?.[b.id])}"></label>`).join('')}<p id="m_sum" style="margin:0"></p></div>`}
const readIn=k=>{const r={};for(const e of document.querySelectorAll(`[data-${k}]`))r[e.dataset[k]]=!e.value.trim()?0:/\d/.test(e.value)?cents(e.value):NaN;return r};
function monSum(){$('werr').hidden=true;const P=readIn('o'),t=total(P),how=val('m_how'),n=$('m_sum');if(isNaN(t))return n.textContent='Enter a number for each place.';
  if(how!=='type'){const s=how==='share'?split(t,banks()):{[mainBank().id]:t};for(const e of document.querySelectorAll('[data-m]'))e.value=s[e.dataset.m]?s[e.dataset.m]/100:''}
  for(const e of document.querySelectorAll('.mb'))e.hidden=how==='main';
  const d=total(readIn('m'))-t;n.className=d?'err':'';n.textContent=isNaN(d)?'Enter a number for each bank.':d?`You have ${money(t)}, but the banks add up to ${money(t+d)}.`:`You have ${money(t)} in all.`}
async function saveMoney(){const P=readIn('o'),B=readIn('m'),t=total(P),some=o=>Object.fromEntries(Object.entries(o).filter(x=>x[1]));
  if(isNaN(t)||isNaN(total(B)))throw'Enter a number in each box, or leave it empty.';if([...Object.values(P),...Object.values(B)].some(x=>x<0))throw'An amount can’t be less than zero.';
  if(total(B)!==t)throw`The places hold ${money(t)}, but the banks add up to ${money(total(B))}. They must be the same.`;
  if(t)await setTx('open',{kind:'move',date:today(),amt:0,desc:'Starting money',how:val('m_how'),who:myId(),by:myId(),at:opening()?.at||new Date().toISOString(),rc:[],split:some(B),ch:some(P)});else if(opening())await rmTx(['open'])}
function wizard(){
  const solo=S.set.setup==='money'&&!S.set.guide,i=Math.max(0,STEPS.findIndex(s=>s[0]===S.set.setup)),[k,title,intro,tip,body]=STEPS[i],last=solo||i===STEPS.length-1;
  return`${solo?'':`<p class="dim" style="margin:0 0 8px">Setting up, step ${i+1} of ${STEPS.length}</p><div class="bar" style="background:var(--line);margin-bottom:18px"><i style="width:${(i+1)/STEPS.length*100}%"></i></div>`}<h1 class="t">${title}</h1><p>${intro}</p><details class="tip" open><summary>Tip</summary>${tip}</details><p style="margin:-8px 0 8px"><button class="link" data-act="wizhelp">Questions about setting up?</button></p><div class="stackf">${body()}</div>
  ${solo||!i?`<p class="dim" style="margin:20px 0 0">Changed your mind? <button class="link" data-act="undo">Bring back what was here before</button></p>`:''}
  <div class="wfoot"><p id="werr" class="err" hidden></p><div class="row">${!solo&&i?`<button data-act="wback">Back</button>`:''}<button class="pri" data-act="wnext">${last?'Finish':'Next'}</button></div></div>`}
/* The next step can show before the store has confirmed it, so nothing is redrawn over what is already being typed there. */
const wizGo=(b,to)=>{b.disabled=true;S.going=(S.going||Promise.resolve()).then(()=>wizDo(b,to))};
async function wizDo(b,to){
  const at=S.set.setup,e=$('werr');e.hidden=true;toast('');b.disabled=true;
  try{if(at==='who')await savePeople();if(at==='money')await saveMoney();
    S.dirty=false;S.tab='home';S.sp='';
    await setWrite(d=>{if(to)d.setup=to;else{delete d.setup;delete d.guide}});if(S.wz!==to)render(true);if(!to){S.wz='';toast('All set. Record your next income or payment with Add.')}}
  catch(x){b.disabled=false;const e=$('werr'),m=typeof x==='string'?x:wmsg(x);if(e){e.hidden=false;e.textContent=m}else toast(m)}}
async function savePeople(){const cur=val('s_cur')||'$';if(S.people.some(p=>!(val('pn_'+p.id)||p.name)))throw many()?'Type a name for each person.':'Type your name.';for(const p of S.people){const n=val('pn_'+p.id)||p.name,ph=$('pp_'+p.id)?val('pp_'+p.id).replace(/[^\d]/g,''):p.phone||'';if(n!==p.name||ph!==(p.phone||'')){await db.doc('people/'+p.id).update({name:n,phone:ph});put('people',S.people.map(x=>x.id===p.id?{...x,name:n,phone:ph}:x))}}if(cur!==S.set.currency)await setWrite(d=>{d.currency=cur})}

async function setWrite(fn){const r=db.doc('settings/main'),s=await r.get();if(!s.exists)throw{};const d=JSON.parse(JSON.stringify(s.data()));fn(d);await r.set(d);put('set',d)}
function badPct(l){const o=l.filter(b=>!b.off&&!b.main);if(o.some(b=>!(b.pct>=0&&b.pct<=100)))return'The percentage must be from 0 to 100.';for(const k of['all','rest'])if(sum(o.filter(b=>b.of===k),b=>b.pct)>100)return`The banks that share ${k==='all'?'the full income':'what is left'} would add up to more than 100%.`;return''}

/* ---------- unfinished entries ---------- */
/* What is typed is kept on this phone after every change, until it is saved or discarded. `open` marks one whose window was never closed, because the phone stopped the app. */
const DRAFTS='trace-drafts',DWIN={debtEd:'Money lent or borrowed',payDebt:'Debt payment',xfer:'Moving money',shift:'Moving between split banks',pgive:'Money for a pocket',pbuy:'Purchase from a pocket',ownEd:'Asset',envput:'Cash for an envelope',envout:'Cash out of an envelope'};
const FKEEP='id hist kind date who bank cat icat amt desc place one plan occ acc feev feet ty taxv chg free more keep dp rc touched'.split(' ');
const drafts=()=>{try{const old=new Date(Date.now()-30*864e5).toISOString();return JSON.parse(localStorage[DRAFTS]||'[]').filter(d=>d.uid===S.uid&&d.at>old)}catch{return[]}};
const putDrafts=l=>{try{localStorage[DRAFTS]=JSON.stringify(l.slice(0,5))}catch{}};
const dropDraft=(id=S.did)=>{if(!id)return;putDrafts(drafts().filter(d=>d.id!==id));if(id===S.did)S.did=null};
/* The window is left without saving. Returns whether something was kept. */
const leaveDraft=()=>{const id=S.did;S.did=null;if(id)putDrafts(drafts().map(d=>d.id===id?{...d,open:false}:d));return!!id};
function note(){
  const f=S.form,n=S.dl?.[0];let d,full;const cov=['c_from','c_due','c_auto'].filter($).map(i=>[i,i==='c_auto'?$(i).checked:val(i)]).filter(x=>x[1]!=='');
  if(f){if(f.cnt)return;readForm();d={f:Object.fromEntries(FKEEP.filter(k=>f[k]!=null).map(k=>[k,f[k]])),cov};full=f.id||f.amt.trim()||f.desc.trim()||f.rc.length}
  else if(DWIN[n]){d={w:S.dl,v:[...$('dlg').querySelectorAll('input[id^=x_],select[id^=x_]')].map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]),chg:$('x_chg')?.dataset.own||'',cov,...(S.own&&{rc:S.own.rc})};full=['x_amt','x_who','x_name','x_what'].some(i=>val(i))||S.own?.rc.length}
  else return;
  if(!full)return dropDraft();S.did??=newId('d');
  putDrafts([{id:S.did,uid:S.uid,at:now(),open:true,...d},...drafts().filter(x=>x.id!==S.did&&!(f?.id&&x.f?.id===f.id))])}
const draftName=d=>{const g=i=>d.v?.find(x=>x[0]===i)?.[1],a=cents(d.f?d.f.amt:g('x_amt')||'');return[d.f?d.f.desc.trim()||(d.f.kind==='in'?'Income':'Spending'):g('x_name')||g('x_what')||g('x_who')||DWIN[d.w[0]],a>0&&money(a)].filter(Boolean).join(', ')};
const pick=(i,v)=>{const e=$(i);if(!e)return;if(e.type==='checkbox')e.checked=v;else if(e.tagName!=='SELECT'||[...e.options].some(o=>o.value===v))e.value=v};
function resume(id){
  const d=drafts().find(d=>d.id===id);if(!d)return;const gone=()=>{S.did=null;if($('dlg').open)close();toast('What this belongs to was deleted, so it can’t be finished.')};
  if(d.f){const t=d.f.id&&all().find(t=>t.id===d.f.id);if(d.f.id&&(!t||theirs(t)))return gone();form({...(t&&fromTx(t)),...d.f})}
  else{try{win(...[d.w[0],...d.w[1]])}catch{return gone()}if(!$('dlg').open||S.dl?.[0]!==d.w[0])return gone();
    for(const[i,v]of d.v){pick(i,v);if(i==='x_acc'&&$('x_ty'))payFill('x',d.v.find(x=>x[0]==='x_ty')?.[1])}
    if($('x_chg'))$('x_chg').dataset.own=d.chg;if($('x_auto'))$('x_auto').dataset.f=val('x_from');if(S.own&&d.rc){S.own.rc=d.rc;thumbs()}refresh()}
  for(const[i,v]of d.cov||[])pick(i,v);S.did=d.id;note()}
const draftCard=d=>`<div class="due"><div class="row"><div><small>${d.f?.id?'A change you did not save':'Not finished yet'}</small><div><b>${esc(draftName(d))}</b></div></div><button class="fit" data-act="resume" data-id="${esc(d.id)}">Continue</button></div><button class="link" data-act="discard" data-id="${esc(d.id)}">Discard</button></div>`;

/* ---------- windows ---------- */
const fi=(id,label,v,x='')=>`<label id="${id}_l">${label}<input id="${id}" value="${esc(v)}" autocomplete="off" ${x}></label>`,fs=(id,label,l,v)=>`<label id="${id}_l">${label}<select id="${id}">${opts(l,v)}</select></label>`;
const DEC='inputmode="decimal" placeholder="0"',ERR='<p id="ferr" class="err" hidden></p>';
const val=i=>$(i)?.value.trim()??'',amtOf=i=>cents(val(i)),hide=(i,h)=>{const e=$(i+'_l');if(e)e.hidden=h};
function show(title,body){S.ref=null;$('dlg').innerHTML=voice(`<div class="dh row"><h3 id="dt">${esc(title)}</h3><button class="fit" data-act="close">Close</button></div><div class="db stackf">${body}</div>`);if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0}
function close(){if(leaveDraft())toast('Not saved. It is kept on Home, so you can finish it later.');S.own=null;S.form=null;S.imp=null;S.dl=null;if($('dlg').open)$('dlg').close();render()}
/* Remembers which window is open, so an update of the page can bring it back. */
const win=(n,...a)=>{leaveDraft();S.own=null;S.form=null;S.imp=null;S.dl=[n,a];WIN[n](...a);refresh()};
const delBtn=(a,id,t)=>`<button class="warn" data-act="${a}" data-id="${esc(id)}">${t}</button>`;
const sure=(b,t='Tap again to confirm')=>{if(b.dataset.sure)return true;b.dataset.sure=1;b.textContent=t;return false};
async function go(btn,fn){fail('');$('lkask')?.remove();btn.disabled=true;try{await fn()}catch(e){btn.disabled=false;fail(typeof e==='string'?e:wmsg(e));if(e?.lock)lockOffer(e)}}
async function addTx(d){d=guard(d);const ref=S.ref??=db.collection('tx').doc(),x={who:myId(),by:myId(),at:new Date().toISOString(),rc:[],...d};await ref.set(x);put('tx',[...S.tx.filter(t=>t.id!==ref.id),{...x,id:ref.id}]);dropDraft();const n=norm({...x,id:ref.id});S.told=null;if(many()&&d.kind!=='move')try{S.told=cloud.tell(say(n))}catch{}return n}
async function setTx(id,d){mineOnly([id]);d=guard(d,id);await db.doc('tx/'+id).set(d);put('tx',[...S.tx.filter(t=>t.id!==id),{...d,id}]);dropDraft()}
async function rmTx(ids){mineOnly(ids);for(const id of ids)await db.doc('tx/'+id).delete();put('tx',S.tx.filter(t=>!ids.includes(t.id)));dropDraft();for(const id of ids)await dropTalk('tx:'+id)}
const stillOpen=async id=>{const s=await db.doc('wants/'+id).get(),w=s.exists&&s.data();if(!w||w.closed)throw'This request was cancelled.';if(w.ans)throw`${person(w.ansBy)} already answered this.`};
const raw=id=>{const{id:_,...d}=S.tx.find(t=>t.id===id);return d};

/* A bank can't go below zero. When it is short, the rest is borrowed from another bank and must be put back. */
function cover(bid,amt,ex,old){
  const el=$('cov');if(!el)return;const B=balances(ex),have=B[bid]||0,need=amt-have,k=bid+'|'+need;
  if(need<=0){el.innerHTML='';el.dataset.k='';return}if(el.dataset.k===k)return;
  const mb=mainBank().id,was=val('c_from')||old?.f||(mb!==bid&&(B[mb]||0)>=need?mb:''),due=val('c_due')||old?.due||'',auto=$('c_auto')?$('c_auto').checked:old?.auto??true;el.dataset.k=k;
  const o=banks().filter(b=>b.id!==bid&&B[b.id]>0).sort((a,b)=>B[b.id]-B[a.id]),T=sum(o,b=>B[b.id]),one=o.filter(b=>B[b.id]>=need);
  el.innerHTML=`<div class="split"><b class="err">${esc(bank(bid).name)} has ${esc(money(have))}. You are ${esc(money(need))} short.</b>${bank(bid).goal?'<span>Put more into the goal first, or take the money from a bank.</span>':T<need?`<span>All your other banks together have ${esc(money(T))}. Record more income first.</span>`:`${fs('c_from','Borrow '+esc(money(need))+' from',[['','Choose a bank'],...one.map(b=>[b.id,b.name+', has '+money(B[b.id])]),...(o.length>1?[['many','Several banks, fullest first']]:[])],was)}<label class="ck"><input type="checkbox" id="c_auto" ${auto?'checked':''}>Pay it back from the next income</label>${fi('c_due','Put it back by (if you know)',due,'type="date"')}`}<button data-act="income">Record income instead</button></div>`}
function getLoan(bid,amt,ex){
  const B=balances(ex),need=amt-(B[bid]||0);if(need<=0)return null;const f=val('c_from');
  if(!f)throw`${bank(bid).name} doesn’t have enough. ${$('c_from')?'Choose a bank to borrow from, or record income first.':'Record income first.'}`;
  const from={};if(f==='many'){let n=need;for(const b of banks().filter(b=>b.id!==bid&&B[b.id]>0).sort((a,b)=>B[b.id]-B[a.id])){const x=Math.min(n,B[b.id]);if(x>0)from[b.id]=x;n-=x}if(n>0)throw'There is not enough in all your banks.'}else{if((B[f]||0)<need)throw bank(f).name+' does not have that much.';from[f]=need}
  return{need,loan:{from,due:val('c_due'),auto:$('c_auto')?$('c_auto').checked:true}}}
const outSplit=(bid,amt,L)=>{const s={[bid]:-amt+(L?.need||0)};for(const k in L?.loan.from||{})s[k]=(s[k]||0)-L.loan.from[k];return s};

function form(o){
  leaveDraft();S.own=null;S.dl=null;S.imp=null;S.form={id:null,kind:'out',date:today(),who:myId(),bank:mainBank().id,cat:'',icat:'work',amt:'',desc:'',place:'',one:'',plan:'',occ:'',rc:[],...o};const f=S.form;f.acc??=accDef(f.kind==='out');if(f.feev==null)Object.assign(f,feeDef(f.acc));drawForm()}
const incOpts=k=>S.plans.filter(p=>p.type==='inc'&&(p.id===k||(!p.closed&&incNext(p)))).sort(byName).map(p=>[p.id,p.name+', '+money(p.amt)]);
const planOpts=k=>S.plans.filter(p=>(p.type==='pledge'||p.type==='rec')&&(!p.closed||p.id===k)).sort(byName).map(p=>[p.id,(p.type==='pledge'?'Pledge: ':'Bill: ')+p.name]);
function drawForm(){
  const f=S.form,out=f.kind==='out',old=f.id,top=catTop(f.cat)?.id||'',gs=plansOf('goal').filter(g=>balances()['g:'+g.id]>0||f.bank==='g:'+g.id),bl=[...banks().map(b=>[b.id,b.name]),...gs.map(g=>['g:'+g.id,'Goal: '+g.name])],po=planOpts(f.plan),io=f.hist?[]:incOpts(f.plan),tl=tops().map(c=>[c.id,c.name]);if(top&&!tl.some(x=>x[0]===top))tl.push([top,cat(top).name+' (removed)']);
  show(old?'Change entry':f.cnt?'Where did it come from?':'Add entry',`${f.cnt?'<p class="note">You counted more than the app knew about. Record it here, and it is shared between your split banks like any other income. The count is saved with it.</p>':`<div class="seg"><button data-act="kind" data-v="out" aria-pressed="${out}">Spent</button><button data-act="kind" data-v="in" aria-pressed="${!out}">Received</button></div>`}
  ${!old&&!f.cnt&&!S.did&&!f.amt&&!f.desc&&!f.rc.length&&drafts().length?`<div class="note row"><span>Not finished yet: ${esc(draftName(drafts()[0]))}</span><button class="fit" data-act="resume" data-id="${esc(drafts()[0].id)}">Continue</button></div>`:''}
  ${out&&!old?shots('Start with the receipt, if you have one'):''}
  ${old||f.cnt?'':fs('f_nat','What kind of money is it?',out?[['','Spent, it is gone'],['owed','Lent, it will come back']]:[['','Income, ~ours~ to keep'],['owe','Borrowed, ~we~ must return it']],'')}
  <label>Amount<input id="f_amt" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(f.amt)}"></label>
  <label>${out?'What was it for?':'Where did it come from?'}<input id="f_desc" list="dls" autocomplete="off" value="${esc(f.desc)}"></label><datalist id="dls">${[...new Set(all().filter(t=>t.kind===f.kind&&!t.feeOf).sort((a,b)=>byDate(b,a)).map(t=>t.desc))].slice(0,60).map(d=>`<option value="${esc(d)}">`).join('')}</datalist>
  ${f.hist?'':payBox('f',f,out,f.id)}${out?`${fs('f_bank','Which split bank is it for?',bl,f.bank)}<div id="cov"></div>${fs('f_top','Category',[['','Choose a category'],...tl],top)}${fs('f_sub','Sub-category',[],'')}${po.length?fs('f_plan','Is it for a pledge or a bill?',[['','No'],...po],f.plan):''}${fi('f_place','Place (if you want)',f.place)}`
  :`${io.length?fs('f_plan','Is it income you were expecting?',[['','No'],...io],f.plan):''}<label class="ck" id="f_more_l" hidden><input type="checkbox" id="f_more" ${f.more?'checked':''}><span id="f_more_t"></span></label>${fs('f_icat','Kind of income',INCATS.map(c=>[c.id,c.name]),f.icat)}${f.hist&&!f.oldSplit?'':`${fs('f_one','Where it goes',[['','Split between the banks'],...banks().map(b=>[b.id,'All into '+b.name])],f.one)}<div class="split" id="fsp"></div>`}`}
  <div class="row">${fi('f_date','Date',f.date,'type="date"')}${many()?fs('f_who','Who',peopleOpts(),f.who):''}</div>
  ${out&&!old?'':shots(out?'Receipt or photo':'Photo or proof')}
  ${out&&!f.hist?`<label class="ck"><input type="checkbox" id="f_keep" ${f.keep?'checked':''}>${f.id&&ownOf(f.id)?'Its guarantee details are kept under Assets':'Keep it as an asset, such as a phone or a fridge'}</label>`:''}
  ${f.hist?`<small>This entry was imported. It counts in the yearly figures${f.oldSplit?' and in the banks':' and does not change what is in the banks'}.</small>`:''}
  ${ERR}<button class="pri" id="fsave" data-act="save">Save</button>${f.occ&&!old?'<button data-act="tick">'+(out?'Already paid, just tick it off':'It is not coming, take it off')+'</button>':''}${old?'<button class="warn" data-act="del">Delete this entry</button>':''}`);
  subs(f.cat);upForm();thumbs();if(old)addTalk('tx:'+old);if(!old&&!f.amt)$('f_amt').focus()}
/* Fills the sub-category list for the chosen category. */
function subs(c){const s=$('f_sub');if(!s)return;const l=kids(val('f_top'));s.innerHTML=opts([['','Not sure'],...l.map(k=>[k.id,k.name])],c)}
function readForm(){const f=S.form;if(!f)return;for(const[k,i]of Object.entries({amt:'f_amt',desc:'f_desc',place:'f_place',date:'f_date',who:'f_who',bank:'f_bank',icat:'f_icat',one:'f_one',plan:'f_plan',acc:'f_acc',feev:'f_feev',feet:'f_feet',ty:'f_ty',taxv:'f_tax'}))if($(i))f[k]=$(i).value;const ch=$('f_chg')?.dataset;if(ch){f.chg=ch.own;f.free=ch.free}if($('f_more'))f.more=$('f_more').checked;if($('f_keep'))f.keep=$('f_keep').checked;if($('f_top'))f.cat=val('f_sub')||val('f_top')}
function formSplit(f,a){if(f.one)return{[f.one]:a};if(f.id&&f.oldKind==='in'&&f.oldAmt===a&&f.oldSplit&&!f.oldOne)return f.oldSplit;return split(a,f.rule||rule())}
/* An income that keeps its amount and its banks keeps what it gave back. */
const formSettle=(f,a,sp)=>f.hist?[]:f.id&&f.oldKind==='in'&&f.oldAmt===a&&(f.one||'')===(f.oldOne?bank(f.oldOne)?.id:'')?f.oldSettle||[]:settling(sp,f.id);
const hasCat=b=>b===mainBank().id||String(b).startsWith('g:');
function upForm(){const f=S.form;readForm();if(f.kind==='out'){hide('f_top',!hasCat(f.bank));hide('f_sub',!hasCat(f.bank)||!kids(val('f_top')).length);const a=cents(f.amt),fee=f.hist?0:payNote('f',a,f.id);if(a>0&&!(f.hist&&!f.oldSplit)&&!sameOut(f,a,fee))coverAll(f.bank,a,fee,f.id,f.oldLoan&&{f:Object.keys(f.oldLoan.from).length>1?'many':Object.keys(f.oldLoan.from)[0],due:f.oldLoan.due,auto:f.oldLoan.auto});else $('cov').innerHTML=$('cov').dataset.k=''}
  if($('f_more')){const p=S.plans.find(p=>p.id===f.plan&&p.type==='inc'),a=cents(f.amt),l=p?incLeft(p,f.occ||incNext(p),f.id)-a:0;hide('f_more',!(a>0&&l>0));$('f_more_t').textContent=`The other ${money(l)} is still coming`}
  if($('fsp')){const a=cents(f.amt),sp=formSplit(f,a>0?a:0),gb=a>0?formSettle(f,a,sp):[];$('fsp').innerHTML=Object.keys(sp).map(k=>`<div><span>${esc(bank(k)?.name)}</span>${M(sp[k])}</div>`).join('')+(gb.length?`<small>Then ${esc(settleText(gb))}, for what was borrowed.</small>`:'')}}
const sameOut=(f,a,fee)=>f.id&&(f.oldFee||0)===(fee||0)&&f.oldKind==='out'&&f.oldAmt===a&&f.oldBank===f.bank;
const thumb=r=>`<a data-rc="${esc(r.id)}" target="_blank" rel="noopener">${/^image/.test(r.type)?'<img alt="Receipt">':'Open receipt file'}</a>`;
const shots=t=>`<div><small>${t}</small><div class="pick" style="margin-top:4px"><label>Take a photo<input id="f_cam" type="file" accept="image/*" capture="environment"></label><label>Choose a file<input id="f_file" type="file" accept="image/*,application/pdf" multiple></label></div></div><div class="thumbs" id="fth"></div><div id="fscan"></div>`;
const holder=()=>S.form||S.own;
function thumbs(){const h=holder();if(!$('fth')||!h)return;$('fth').innerHTML=h.rc.map((r,i)=>`<div>${thumb(r)}<button data-act="rmrc" data-v="${i}" style="padding:4px 8px;margin-top:4px">Remove</button></div>`).join('')+(S.up?'<span>Uploading…</span>':'');
  if(h.photo&&!h.scan&&!h.give&&!$('fscan').innerHTML)$('fscan').innerHTML=`<button data-act="scan" style="width:100%">Fill in from this receipt</button>${localStorage['family-reader']?'':'<small>The first time, the phone downloads the reader, about 5 MB.</small>'}`}
/* Fills only what is still empty, and says what to check. The photo is kept whether or not it can be read. */
async function scanNow(b){
  const h=holder(),box=$('fscan');b.disabled=true;b.textContent='Getting the reader ready';
  try{const r=await scan.read(h.photo,today(),p=>{if(b.isConnected)b.textContent=p==null?'Getting the reader ready':`Reading ${Math.round(p*100)}%`});localStorage['family-reader']=1;if(holder()!==h||!box.isConnected)return;
    h.scan=r;const got=[],put_=(i,v,n)=>{const e=$(i);if(v&&e&&(!e.value||i.endsWith('_date')&&!h.id)){e.value=v;got.push(n)}};
    const own=!S.form;put_(own?'x_amt':'f_amt',r.amt?(r.amt%100?(r.amt/100).toFixed(2):String(r.amt/100)):'','the amount');put_(own?'x_place':'f_place',r.place,'the shop');put_(own?'x_date':'f_date',r.date,'the date');if(own)put_('x_rno',r.no,'the receipt number');
    if(S.form)upForm();note();box.innerHTML=got.length?`<p class="note"><b>Check ${esc(got.length>1?got.slice(0,-1).join(', ')+' and '+got.at(-1):got[0])} against the receipt.</b> The reader can make mistakes.</p>`:'<p class="note">The reader could not make this one out. The photo is kept. Type the details yourself.</p>'}
  catch{if(box.isConnected){b.disabled=false;b.textContent='Try reading it again';toast('The receipt was not read. The photo is still kept.')}}}
/* Photos are made smaller first so they load quickly on mobile data. */
async function shrink(file){if(!/^image\//.test(file.type)||file.type==='image/svg+xml')return file;try{const b=await createImageBitmap(file),k=Math.min(1,1400/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(o=>r(o&&o.size<file.size?o:file),'image/jpeg',.72))}catch{return file}}
/* A photo that finishes after its window was closed still joins the unfinished entry. */
const lateShot=f=>putDrafts(drafts().map(d=>d.id===f.did?{...d,...(d.f?{f:{...d.f,rc:f.rc}}:{rc:f.rc})}:d));
async function addFiles(files){const f=holder();note();f.did=S.did;const ph=files.find(x=>/^image\//.test(x.type));if(ph){f.photo=ph;f.scan=null;$('fscan').innerHTML=''}S.up=(S.up||0)+1;thumbs();$('fsave').disabled=true;try{for(const x of files){const b=await shrink(x),r=await assets.upload(b);f.rc.push({id:r.id,type:r.contentType||b.type});if(holder()===f)note();else lateShot(f)}}catch(e){fail(e?.message||'The photo did not upload. Try again.')}S.up--;if(holder()===f&&$('fsave')){$('fsave').disabled=!!S.up;$('f_file').value=$('f_cam').value='';thumbs()}}
function fail(m){const e=$('ferr');if(e){e.hidden=!m;e.textContent=m||'';if(m)e.scrollIntoView({block:'center'})}else if(m)toast(m)}
let tt;function toast(m){$('toast').textContent=m;clearTimeout(tt);tt=setTimeout(()=>$('toast').textContent='',6000)}
const wmsg=e=>e?.lock?lockMsg(e):e?.code==='quota_exceeded'?'The storage is full. Delete something first.':e?.code==='invalid_argument'?'This was not saved. Check what you typed, then try again.':S.late?'This can’t be changed without a connection. Try again when it is back.':'This was not saved. Check your connection and try again.';
async function histWrite(id,fn){mineOnly([id]);const h=S.hist.find(t=>t.id===id),ref=db.doc('history/'+h.doc),s=await ref.get();if(!s.exists)throw{};await ref.set({...s.data(),rows:s.data().rows.flatMap(r=>r.id===id?fn(r):[r])});dropDraft()}
const repaid=id=>ledger().filter(t=>t.kind==='repay'&&t.loanOf===id),repaidTx=id=>repaid(id).filter(t=>!t.feeOf).map(t=>t.id);
async function save(btn){
  readForm();const f=S.form,a=cents(f.amt),out=f.kind==='out',withCat=hasCat(f.bank);
  if(!(a>0))return fail('Enter the amount.');if(!f.date)return fail('Choose the date.');
  if(out&&withCat&&!f.cat)return fail('Choose a category, so the yearly figures are right.');
  if(!f.desc.trim())f.desc=out?(withCat?cat(f.cat).name:bank(f.bank).name):'Income';
  let L=null,keep=false,pay={};
  if(!f.hist){if(out){try{const same=f.id&&sameOut(f,a,feeIn('f',a))&&f.acc===(f.oldAcc||'');pay=same?{...Object.fromEntries(['acc','fee','ch'].filter(k=>raw(f.id)[k]!=null).map(k=>[k,raw(f.id)[k]])),...payMeta('f',a)}:readPay('f',a,f.id)}catch(m){return fail(m)}}else pay=place(f.acc)?{acc:f.acc,ch:{[f.acc]:a}}:{acc:''}}
  if(!out&&!f.hist&&!f.id&&!pay.acc)return fail('Choose where the money went in.');
  const fee=pay.fee||0;
  if(out&&!(f.hist&&!f.oldSplit)){keep=sameOut(f,a,fee);if(!keep){if(f.oldLoan&&repaid(f.id).length)return fail('Part of this was already put back into the other bank. Delete the entry and add it again to change the amount or the bank.');try{L=spend(f.bank,a,fee,f.id)}catch(m){return fail(m)}}}
  const need=out&&!f.hist&&bank(f.bank).rcp&&!f.rc.length;
  if(need&&!f.okMiss&&assets){f.okMiss=true;btn.textContent='Save now, add the receipt later';return fail(bank(f.bank).name+' needs a receipt. Add a photo of it at the top.')}
  const isp=out?null:formSplit(f,a),gb=out?[]:formSettle(f,a,isp);
  const p=out&&S.plans.find(p=>p.id===f.plan);if(p?.type==='rec'&&!f.occ){const e=events(addDays(today(),-60),addDays(today(),40)).find(e=>e.type==='rec'&&e.id===p.id&&!e.paid);f.occ=e?.date||''}if(p?.type!=='rec'&&out)f.occ='';if(out&&p?.type==='inc')f.plan='';
  const ip=!out&&S.plans.find(p=>p.id===f.plan&&p.type==='inc');if(ip){f.occ||=incNext(ip)||ip.first;f.more=!!f.more&&incLeft(ip,f.occ,f.id)>a}
  go(btn,async()=>{
    const sp=out?keep?{split:f.oldSplit,...(f.oldLoan&&{loan:f.oldLoan}),...(fee&&{feeBank:raw(f.id).feeBank,fsplit:raw(f.id).fsplit})}:L||{split:{[f.bank]:-a}}:{one:f.one,rule:f.rule||rule(),split:isp,...(gb.length&&{settle:gb})};
    if(f.hist){await histWrite(f.id,r=>{const{cat:_,bank:_b,loan:_l,...k}=r;return[{...k,d:f.date,amt:a,desc:f.desc.trim(),place:f.place.trim(),kind:f.kind,who:f.who,rc:f.rc,plan:f.plan,occ:f.occ,...(out?{bank:f.bank,cat:withCat?f.cat:''}:{cat:f.icat}),...(f.oldSplit?sp:{})}]});close();return toast('Saved')}
    const d={kind:f.kind,date:f.date,amt:a,desc:f.desc.trim(),who:f.who,by:f.by||myId(),at:f.at||new Date().toISOString(),rc:f.rc,...sp,...pay};
    if(out)Object.assign(d,{place:f.place.trim(),bank:f.bank,cat:withCat?f.cat:'',plan:f.plan,occ:f.occ},f.dp&&{dp:f.dp});else Object.assign(d,{cat:f.icat},ip&&{plan:f.plan,occ:f.occ},ip&&f.more&&{more:true});
    if(f.id){const gone=f.oldKind==='out'&&!out?repaidTx(f.id):[];mineOnly(gone);await setTx(f.id,d);if(gone.length)await rmTx(gone);const kp=out&&f.keep&&!ownOf(f.id);close();if(kp)win('ownEd','',f.id);toast('Saved')}else{const t=await addTx(d);if(f.cnt){const P=pbal(f.cid),ch=Object.fromEntries(Object.entries(f.cnt).map(([k,v])=>[k,v-(P[k]||0)]).filter(x=>x[1]));if(Object.keys(ch).length)await setTx(f.cid,{who:myId(),by:myId(),at:now(),rc:[],date:today(),count:true,kind:'count',amt:0,ch,desc:'Money counted'})}S.no=f.scan?.no||'';saved({...t,keep:out&&f.keep})}})}
const say=t=>voice(tale(t))+(t.note?` Remark: “${t.note}”`:'');
const remark=(v='')=>fi('x_why','Remark (if you want)',v,'maxlength="200" placeholder="What it is for"');
function tale(t){
  const B=balances(),b=bank(t.bank)?.name,w=person(t.who),A=place(t.acc),via=(A?`, ${t.kind==='in'?'into':'paid with'} ${A.name}`:'')+(t.fee?`, plus a charge of ${chargeText(t)}`:''),L=t.loan?` ${Object.entries(t.loan.from).map(([k,v])=>`${money(v)} of it was borrowed from ${bank(k).name}`).join(' and ')}.`:'';
  if(t.p){const n=pocket(t.p)?.name||'Someone',h=kBal(t.p),left=h<0?`~We~ owe ${n} ${money(-h)}.`:`${n} has ${money(h)} now.`;
    return t.kind==='pocket'?(t.back?`${w} took back ${money(t.amt)} from ${n}. ${left}`:`${w} gave ${n} ${money(t.amt)} from ${b}${t.fee?`, plus a charge of ${chargeText(t)}`:''}.${L} ${left}`):t.count?`${t.kind==='out'?`${money(t.amt)} is missing from ${n}’s cash`:`${n}’s cash was counted`}. ${left}`:`${n} spent ${money(t.amt)} on ${t.desc}. ${left}`}
  if(t.kind==='out')return`${w} spent ${money(t.amt)} on ${t.desc}, from ${b}${via}.${L} ${b} now has ${money(B[t.bank])}.`;
  if(t.kind==='in')return`${w} received ${money(t.amt)} from ${t.desc}${via}. `+Object.entries(t.split).map(([k,v])=>`${bank(k).name} ${money(v)}`).join(', ')+'.'+(t.settle?.length?` Then ${settleText(t.settle)}.`:'');
  if(t.kind==='debt'){const x=debts().find(x=>x.t.id===t.id);return t.debt.dir==='owe'?`~We~ borrowed ${money(t.amt)} from ${t.debt.who}. ~We~ must return ${money(x.left)}.`:`~We~ lent ${money(t.amt)} to ${t.debt.who}.${L} ${money(x.left)} must come back.`}
  if(t.kind==='pay'){const x=debts().find(x=>x.t.id===t.debtId);return t.dir==='owe'?`~We~ paid ${money(t.amt)} back to ${x.d.who}.${L} ${money(x.left)} is left to pay.`:`${x.d.who} paid ~us~ back ${money(t.amt)}. ${money(x.left)} is still to come.`}
  if(t.kind==='goal'){const g=S.plans.find(g=>g.id===t.goal);return`${w} moved ${money(t.amt)} ${t.back?'out of':'into'} the goal ${g.name}. It has ${money(goalGot(g))} of ${money(g.amt)}.`}
  if(t.kind==='xfer')return`${w} moved ${money(t.amt)} from ${A.name} to ${place(t.to)?.name}${t.fee?`. The charge was ${chargeText(t)}`:''}.${L}`;
  if(t.kind==='env'){const P=pbal(),v=envOf(t.bank);return`${w} ${t.out?'took':'put'} ${money(t.amt)} ${t.out?'out of':'into'} the ${b} envelope.${L}${v?` It has ${money(P[v.id])}, and ${money(should(t.bank))} should be there.`:''}`}
  if(t.kind==='count')return`${w} counted the money. ${places().filter(a=>pbal()[a.id]).map(a=>a.name+' '+money(pbal()[a.id])).join(', ')}.`;
  if(t.forgo)return`${w} let go of the ${money(t.amt)} that ${bank(t.lender).name} was short. ${bank(t.lender).name} starts fresh with the next income.`;
  if(t.kind==='repay')return`${bank(t.bank).name} put ${money(t.amt)} back into ${bank(t.lender).name}.`;
  if(t.mv){const f=Object.keys(t.loan.from)[0],x=shorts()[f];return`${w} moved ${money(t.amt)} from ${bank(f).name} to ${b}${t.ask?`, and ${person(t.by)} agreed`:''}.${x?` ${bank(f).name} is now ${money(x)} short of what it should hold.`:''}`}
  if(t.kind==='borrow')return`${b} borrowed ${money(t.amt)} from ${Object.keys(t.loan.from).map(k=>bank(k).name).join(', ')}.`;return t.desc}
function saved(t){
  S.form=null;S.dl=null;render(true);const oth=S.people.filter(p=>p.id!==myId()),txt=say(t),B=balances();
  const ph=oth.length===1?(oth[0].phone||'').replace(/\D/g,''):'',to=oth.length===1?oth[0].name:'the family',L=t.kind==='in'?bankLoans().filter(l=>B[l.to]>0):[];
  const wt=cloud.waits('tx/'+t.id);show(wt?'Saved on this '+dev():'Saved',`<p>${esc(txt)}</p>${wt?'<p class="note">It is sent by itself when the connection is back. Open the app then, so that it can go.</p>':''}${t.mv?`<button data-act="ev" data-v="loan" data-id="${esc(t.id+'|'+Object.keys(t.loan.from)[0])}">Ways to settle the deficit</button>`:''}${L.length?`<h3>You can now put money back</h3><div class="strips" style="background:var(--bg)">${L.map(loanRow).join('')}</div>`:''}${t.keep?`<button class="pri" data-act="owned" data-v="${esc(t.id)}">Keep its guarantee details</button>`:''}${oth.length?`<p id="told" class="dim" style="margin:0">${esc(oth.length===1?to:'They')} will see it as new ${wt?'after it is sent':'when opening this app'}.</p><a class="${t.keep?'':'pri'}" href="https://wa.me/${ph}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener" style="${t.keep?'color:inherit':''}">Tell ${esc(to)} on WhatsApp</a>`:''}${drafts()[0]?`<button data-act="resume" data-id="${esc(drafts()[0].id)}">Continue ${esc(draftName(drafts()[0]))}</button>`:''}<button data-act="add">Add another</button><button data-act="close">Done</button>`);addShare(t);
  if(oth.length)S.told?.then(n=>{if(n&&$('told'))$('told').textContent=`${oth.length===1?to:'The others'} got a notification.`})}
function open(id){
  const t=all().find(t=>t.id===id);if(!t)return;if(t.feeOf)return open(t.feeOf);if(t.p&&t.kind==='out'&&!t.count)return win('ptx',id);if(t.kind==='debt')return win('debt',id);
  if(t.count||(t.kind!=='in'&&t.kind!=='out')){S.form=null;show(t.desc||what(t),`<p class="dim">${esc(nice(t.date))} · ${esc(person(t.who))} · ${esc(what(t))}</p>${t.note?`<p class="note">${esc(t.note)}</p>`:''}${t.forgo?`<p>${esc(say(t))} No money moved.</p>`:t.split||t.ch?`<div class="split">${[...Object.entries(t.split||{}).map(([k,v])=>[bank(k)?.name,v]),...Object.entries(t.ch||{}).map(([k,v])=>[place(k)?.name,v])].filter(x=>x[1]).map(([n,v])=>`<div><span>${esc(n)}</span>${M(v)}</div>`).join('')}</div>${t.fee?`<p>${esc(payName(t.ty,t.acc)||'Transfer')} charge: ${esc(chargeText(t))}</p>`:''}`:`<p>${esc(money(t.amt))}. Money you already had, so it is not counted as income or spending.</p>${theirs(t)?'':`<div class="wrap"><button data-act="conv" data-id="${esc(t.id)}" data-v="in">Count it as income</button><button data-act="conv" data-id="${esc(t.id)}" data-v="out">Count it as spending</button></div>`}`}${theirs(t)?theirNote(t):`${ERR}<button class="warn" data-act="del" data-id="${esc(t.id)}">Delete this entry</button>`}`);return addTalk('tx:'+t.id)}
  if(theirs(t))return viewTx(t);form(fromTx(t))}
/* Someone else's income or spending: everything about it, and nothing to change. */
function viewTx(t){
  S.own=null;S.form=null;S.imp=null;S.dl=null;const out=t.kind==='out',p=S.plans.find(p=>p.id===t.plan),row=(k,v)=>v?`<div><span>${k}</span><span>${esc(v)}</span></div>`:'';
  show(t.desc||catName(t)||what(t),`<div><div class="big">${esc(money(t.amt))}</div><small>${out?'Spent':'Received'} by ${esc(person(t.who))}, ${esc(nice(t.date))}</small></div>
  <div class="split">${row('Category',catName(t))}${row('Place',t.place)}${row(out?'Paid with':'Went into',[place(t.acc)?.name,out&&payName(t.ty,t.acc)].filter(Boolean).join(', '))}${t.fee?row('Charge',chargeText(t)):''}${row('For',p?.name)}${out?row('Split bank',bank(t.bank)?.name)+Object.entries(t.loan?.from||{}).map(([k,v])=>row('Borrowed from '+esc(bank(k)?.name),money(v))).join(''):Object.entries(t.split||{}).filter(x=>x[1]).map(([k,v])=>row(esc(bank(k)?.name),money(v))).join('')}</div>
  ${t.rc?.length?`<h3>${out?'Receipt or photo':'Photo or proof'}</h3><div class="thumbs">${t.rc.map(r=>`<div>${thumb(r)}</div>`).join('')}</div>`:''}${theirNote(t)}`);addTalk('tx:'+t.id)}
const fromTx=t=>({id:t.id,hist:t.hist,kind:t.kind==='in'?'in':'out',date:t.date,who:t.who,by:t.by,at:t.at,bank:t.bank||mainBank().id,cat:t.kind==='out'?t.cat||'':'',icat:t.kind==='in'?t.cat||'work':'work',amt:String(t.amt/100),oldAmt:t.amt,oldKind:t.kind,oldBank:t.bank,oldSplit:t.split,oldLoan:t.loan,oldSettle:t.settle,oldFee:t.fee||0,oldAcc:t.acc||'',acc:t.acc||'',...payFrom(t),oldOne:t.one,one:t.one?bank(t.one)?.id||'':'',rule:t.rule,desc:t.desc||'',place:t.place||'',plan:t.plan||'',occ:t.occ||'',dp:t.dp||'',more:!!t.more,rc:[...(t.rc||[])]});
const EVERY=[['month','Every month, same date'],['end','Every month end'],['week','Every week'],['week2','Every 2 weeks'],['m3','Every 3 months (quarterly)'],['m4','Every 4 months'],['year','Every year']],bankOpts=()=>banks().map(b=>[b.id,b.name]);
const planFields=(d,once)=>`${fs('x_plan','How is it paid?',once,d.plan||once[0][0])}${fi('x_due','Date',d.due||'','type="date"')}<div class="row">${fi('x_n','How many payments',d.n||'','inputmode="numeric"')}${fs('x_every','How often',EVERY,d.every||'month')}</div>${fi('x_first','First payment',d.first||'','type="date"')}`;
const readPlan=()=>{const p={plan:val('x_plan'),due:'',n:0,every:'month',first:''};if(p.plan==='once'){p.due=val('x_due');if(!p.due)throw'Choose the date.'}if(p.plan==='inst'){p.n=Math.round(+val('x_n'));p.every=val('x_every');p.first=val('x_first');if(!(p.n>=1&&p.n<=240))throw'Enter how many payments there will be.';if(!p.first)throw'Choose the date of the first payment.'}if(p.plan==='rep'){p.every=val('x_every');p.first=val('x_first');p.until=val('x_until');if(!p.first)throw'Choose the date of the first payment.'}if(p.every==='end'&&p.first)p.first=step(p.first,0,'end');return p};
/* Starting figures and what was reported about them in Zimbabwe, checked 27 December 2026. All of them can be changed in Settings. */
const WCAP=2,zig=()=>/z/i.test(S.set.currency||''),IMTT0=()=>zig()?'1.5':'2';
const imttTip=()=>`In 2026 IMTT was 2% on US dollars and 1.5% on ZiG. The 2027 budget proposes 1.75% and 1.25%, which is not final. Change this when your bank starts charging a new rate.`;
const TYPICAL={pos:'0.75',wd:'2',tr:'1'},rmPlace=id=>places().filter(a=>!a.env).length>1?`<button class="warn" data-act="accrm" data-id="${esc(id)}">Remove ${esc(place(id).name)}</button>`:'';
const readImtt=()=>{const v=val('x_imtt').replace(',','.');if(v===''||!(+v>=0&&+v<100))throw'Enter the IMTT tax as a percentage, or 0 if there is none.';return v};
const WIN={
  waits(){const q=cloud.queue(),bad=q.some(v=>v.bad);show('Waiting to be sent',q.length?`<p>${bad?'The ones in red were refused. Try again, or remove them from this '+dev()+'.':'These are saved on this '+dev()+'. They go by themselves when there is a connection and the app is open.'}</p><div class="split">${q.map(v=>`<div><span>${esc(waitName(v))}<br><small class="${v.bad?'err':''}">${v.bad?'Could not be sent':v.data?v.base?'Change':'New':'Deleted'} · ${esc(ago(v.at))}</small></span>${v.bad?`<button class="fit" data-act="giveup" data-id="${esc(v.path)}">Remove</button>`:''}</div>`).join('')}</div>${ERR}<button class="pri" data-act="sendnow">${bad?'Try again':'Send now'}</button>`:'<p>Everything is sent.</p>')},
  bank(id){const b=bank(id),bal=balances()[id]||0,l=ledger().filter(t=>t.split[id]).sort((a,c)=>byDate(c,a)),L=bankLoans().filter(x=>x.lender===id||x.to===id);
    show(b.name,`<div class="big ${bal<0?'neg':''}">${esc(money(bal))}</div><small>${b.main?'Keeps what is left after the other banks.':`${esc(b.pct)}% of ${b.of==='all'?'the full income':'what is left after the first share'}`}</small>
    <button class="pri" data-act="pay" data-id="${esc(id)}">Record a payment from ${esc(b.name)}</button>${heldBox(id)}${lockBox(id)}${bal>0&&banks().length>1&&!b.goal?`<button data-act="shift" data-id="${esc(id)}">Move money to another split bank</button>`:''}${shorts()[id]?`<div class="split"><div><span>Should hold, by ~our~ percentages</span>${M(should(id))}</div><div><span>Holds now</span>${M(bal)}</div><div><b class="err">Short</b>${M(shorts()[id])}</div></div>`:''}${bal<0?`<button data-act="cover" data-id="${esc(id)}">Bring it back to zero</button>`:''}${b.goal?'':envBox(id)}
    ${L.length?`<h3>Moved between banks</h3><small>Tap one to put the money back, change the percentages, or let it go.</small><div class="strips" style="background:var(--bg)">${L.map(loanRow).join('')}</div>`:''}
    ${b.inv?`<h3>Invoices</h3>${invoices(id).reverse().map(i=>`<div class="split"><div><span>Invoice ${i.n}</span>${M(i.amt)}</div><div><small>${esc(i.t.desc)}, ${esc(nice(i.t.date))}${i.t.kind==='in'?`, income of ${esc(money(i.t.amt))}`:''}</small></div><div><span class="${i.paid<i.amt?'err':''}">${i.paid>=i.amt?'Paid':i.paid?'Part paid, '+esc(money(i.amt-i.paid))+' to go':'To pay'}</span></div></div>`).join('')||'<p class="dim">An invoice appears here each time income is added.</p>'}`:''}
    <h3>In and out</h3><div class="strips">${l.slice(0,60).map(t=>`<button class="strip" style="background:var(--bg)" data-act="open" data-id="${esc(t.id)}"><span>${esc(t.desc)}</span>${M(t.split[id])}<small>${esc(nice(t.date))} · ${esc(person(t.who))}</small></button>`).join('')||'<p class="dim">Nothing yet.</p>'}</div>`)},
  cover(id){const have=balances()[id]||0;show(bank(id).name+' is below zero',`<p>It stands at ${esc(money(have))}. Borrow the difference from another bank and put it back later, or record the income that paid for it.</p><div id="cov"></div>${ERR}<button class="pri" data-act="docover" data-id="${esc(id)}">Borrow and bring it to zero</button>`);cover(id,0)},
  loan(id){const l=bankLoans().find(l=>l.id===id);if(!l)return close();const have=Math.max(0,balances()[l.to]||0),L=bank(l.lender),T=bank(l.to),part=Math.min(l.left,have);
    show(`${L.name} is ${money(l.left)} short`,`<p>${esc(T.name)} has ${esc(money(l.left))} that belongs to ${esc(L.name)}${l.due?', '+esc(when(l.due).toLowerCase()):''}. ${selfPays(l)?`The next income that ${esc(T.name)} gets a share of pays it back. You can also settle it now.`:'Choose one way to settle it.'}</p>
    <h3>Put it back</h3><small>${esc(T.name)} has ${esc(money(have))} now.</small>${part?`${fi('x_amt','Amount to put back',part/100,DEC)}<button class="pri" data-act="dorepay" data-id="${esc(id)}">Put it back</button>`:''}
    ${T.goal?'':`<h3>Change the percentages</h3><small>Fit the split to how ~we~ really use the money. The deficit then ends.</small><button data-act="fit" data-id="${esc(id)}">Change the percentages</button>`}
    <h3>Let it go</h3><small>${esc(L.name)} stops waiting for this money and starts fresh with the next income. The percentages stay the same.${L.inv?` Invoices for ${esc(L.name)} stay open until they are paid.`:''}</small>${fi('x_fg','Amount to let go',l.left/100,DEC)}${ERR}<button data-act="doforgo" data-id="${esc(id)}">Let it go</button>`)},
  fit(id){const l=bankLoans().find(l=>l.id===id);if(!l)return close();const F=fitPct(l);
    show('Change the percentages',`<p>${esc(bank(l.to).name)} took ${esc(money(l.left))} from ${esc(bank(l.lender).name)}. These percentages would match that. Change them if you like.</p>${Object.entries(F).map(([k,v])=>`${fi('x_p_'+k,`${bank(k).name}, now ${bank(k).pct}%`,v,DEC+` data-p="${esc(k)}"`)}`).join('')}<div id="x_sum"></div><small>New income follows these. The ${esc(money(l.left))} stays where it is and no longer shows as short.</small>${ERR}<button class="pri" data-act="dofit" data-id="${esc(id)}">Save the percentages</button>`)},
  movepick(){show('What do you want to move?',`<button class="choice" data-act="shift"><span>Between split banks<br><small>Change what the money is for</small></span></button><button class="choice" data-act="xfer"><span>Between places<br><small>From an account, wallet or cash place to another</small></span></button>`)},
  shift(from){const B=balances(),l=banks().filter(b=>B[b.id]>0),f=l.find(b=>b.id===from)?.id||l[0]?.id;if(!f)return close();const o=banks();
    show('Move between split banks',`${fs('x_from','From',l.map(b=>[b.id,b.name+', has '+money(B[b.id])]),f)}${fs('x_to','To',o.map(b=>[b.id,b.name]),(o.find(b=>b.main&&b.id!==f)||o.find(b=>b.id!==f)).id)}${fi('x_amt','Amount','',DEC)}<div id="x_sum"></div><label class="ck"><input type="checkbox" id="x_auto">Pay it back from the next income</label>${fi('x_due','Put it back by (if you know)','','type="date"')}${remark()}<p id="x_held" class="note" hidden></p>${ERR}<button class="pri" id="x_go" data-act="doshift">Move it</button>`)},
  debtEd(dir,id,pre={}){const t=id&&all().find(t=>t.id===id),d=t?.debt||{},owe=dir==='owe';
    show(id?'Change debt':owe?'Money ~we~ borrowed':'Money ~we~ lent',`${fi('x_who',owe?'Who did ~we~ borrow from?':'Who did ~we~ lend to?',d.who||pre.who||'')}${fi('x_amt','Amount '+(owe?'borrowed':'lent'),t?t.amt/100:pre.amt||'',DEC)}
    ${fs('x_itype','Interest',[['','No interest'],['pct','A percentage, charged once'],['pctm','A percentage every month'],['val','A fixed amount']],d.itype||'')}${fi('x_int','Interest',d.int||'',DEC)}
    ${planFields(d,[['once','All at once, on a date'],['inst','In instalments'],['open','No date yet']])}
    ${fs('x_bank',owe?'Which bank did the money go into?':'Which bank did the money come from?',[...bankOpts(),['','None, it is from before ~we~ used the app']],t?t.bank||'':S.set.setup?'':mainBank().id)}<div id="x_pay_l" class="stackf">${payBox('x',t?{acc:t.acc||'',...(t.acc?payFrom(t):feeDef(''))}:{acc:accDef(!owe),...feeDef(accDef(!owe),'tr')},!owe,id)}</div><div id="cov"></div>
    ${fi('x_date','Date '+(owe?'borrowed':'lent'),t?.date||today(),'type="date"')}${fi('x_pre','Already paid back before using the app',d.pre?d.pre/100:'',DEC)}
    <div class="split" id="x_sum"></div>${ERR}<button class="pri" data-act="savedebt" data-v="${dir}" data-id="${esc(id||'')}">Save</button>`)},
  debt(id){const x=debts().find(x=>x.t.id===id);if(!x)return close();const owe=x.d.dir==='owe',P=all().filter(p=>p.kind==='pay'&&p.debtId===id).sort((a,b)=>byDate(b,a));
    show(x.d.who,`<div><div class="big">${esc(money(x.left))}</div><small>${owe?'left for ~us~ to pay':'still to come back'}</small></div><div class="split"><div><span>${owe?'Borrowed':'Lent'} ${esc(nice(x.t.date))}</span>${M(x.t.amt)}</div><div><span>Interest: ${esc(intText(x.d))}</span>${M(x.int)}</div><div><span>Paid back so far</span>${M(x.paid)}</div></div>
    ${x.left?`<button class="pri" data-act="paydebt" data-id="${esc(id)}">${owe?'Record a payment':'Record money coming back'}</button>`:''}
    ${x.list.length?`<h3>Dates</h3><div class="split">${x.list.map(i=>`<div><span>${esc(nice(i.date))}</span><span class="${i.left&&i.date<today()?'err':''}">${i.left?esc(money(i.left))+(i.date<today()?', late':''):'Paid'}</span></div>`).join('')}</div>`:''}
    ${P.length?`<h3>Payments</h3><div class="strips">${P.map(t=>`<button class="strip" style="background:var(--bg)" data-act="open" data-id="${esc(t.id)}"><span>${esc(nice(t.date))}</span>${M(t.amt)}</button>`).join('')}</div>`:''}${theirs(x.t)?theirNote(x.t):`${ERR}
    <button data-act="eddebt" data-v="${x.d.dir}" data-id="${esc(id)}">Change the details</button>${x.left?`<button data-act="settle" data-id="${esc(id)}">Mark as settled</button>`:''}${delBtn('del',id,'Delete this debt'+(P.length?' and its payments':''))}`}`);addTalk('tx:'+id)},
  payDebt(id,amt){const x=debts().find(x=>x.t.id===id);if(!x)return close();const owe=x.d.dir==='owe',nx=x.list.find(i=>i.left);show(owe?'Pay '+x.d.who:x.d.who+' pays ~us~ back',`${fi('x_amt','Amount',(amt||nx?.left||x.left)/100,DEC)}${fs('x_bank',owe?'Take it from':'Put it into',bankOpts(),x.t.bank||mainBank().id)}${payBox('x',{acc:accDef(owe),...feeDef(accDef(owe),'tr')},owe)}<div id="cov"></div>${fi('x_date','Date',today(),'type="date"')}${ERR}<button class="pri" data-act="dopay" data-id="${esc(id)}">Save</button>`)},
  plan(type,id,pre={}){const p=id?S.plans.find(p=>p.id===id)||{}:pre,del=id?delBtn('rmplan',id,'Delete'):'';
    if(type==='rec')show(id?'Change bill':'Add a bill',`${fi('x_name','What is it?',p.name||'','placeholder="Rentals"')}${fi('x_amt','Amount',p.amt?p.amt/100:'',DEC)}${fs('x_bank','Paid from',bankOpts(),bank(p.bank)?.id||mainBank().id)}${fs('x_cat','Category',[['','Choose a category'],...catList()],cat(p.cat)?.id||'')}${fs('x_every','How often',[...EVERY,['once','Only once']],p.every||'month')}${fi('x_first',id?'Counted from':'Next date it is due',p.first||'','type="date"')}${fi('x_until','Last date (if it ends)',p.until||'','type="date"')}`+foot);
    if(type==='inc'){const nx=id&&incNext(p);show(id?'Income coming':'Add income coming',`${nx?`<button class="pri" data-act="ev" data-v="inc" data-id="${esc(id)}" data-d="${nx}">It has arrived</button>`:''}${fi('x_name','Where will it come from?',p.name||'','placeholder="Salary, or a customer’s name"')}${fi('x_amt','Amount you expect',p.amt?p.amt/100:'',DEC)}${fi('x_first',id&&p.every!=='once'?'Counted from':'When do you expect it?',p.first||'','type="date"')}${fs('x_every','How often',[['once','Only once'],...EVERY],p.every||'once')}${fi('x_until','Last date (if it ends)',p.until||'','type="date"')}${many()?fs('x_who','Whose income is it?',peopleOpts(),p.who||myId()):''}${fs('x_icat','Kind of income',INCATS.map(c=>[c.id,c.name]),p.icat||'work')}<small>It is not added to your banks or earnings until you mark it as received.</small>`+foot)}
    if(type==='pledge')show(id?'Change pledge':'Add a pledge',`${fi('x_name','What did ~we~ pledge for?',p.name||'','placeholder="Partnership"')}${planFields(p,[['rep','It repeats, with no set number'],['inst','A total, given in parts'],['once','A total, given on one date']])}${fi('x_until','Last date (if it ends)',p.until||'','type="date"')}${fi('x_amt','Amount',p.amt?p.amt/100:'',DEC)}${fi('x_pre','Already given before today’s app entries',p.pre?p.pre/100:'',DEC)}${fs('x_bank','Paid from',bankOpts(),bank(p.bank)?.id||bank('seeds')?.id||mainBank().id)}`+foot);
    if(type==='goal')show(id?'Change goal':'Add a goal',`${fi('x_name','What are ~we~ saving for?',p.name||'','placeholder="Vehicle"')}${fi('x_amt','How much does it cost?',p.amt?p.amt/100:'',DEC)}${fi('x_place','Where will ~we~ buy it? (if you know)',p.place||'','placeholder="Shop, person or web link"')}${fi('x_due','When do ~we~ want it?',p.due||'','type="date"')}${fs('x_bank','Usually take the money from',bankOpts(),bank(p.bank)?.id||bank('savings')?.id||mainBank().id)}<p id="x_sum"></p>`+foot);
    if(id)$('dlg').querySelector('.db').insertAdjacentHTML('beforeend',del);if(id&&/^(rec|inc)$/.test(type))addTalk('plan:'+id)},
  pledge(id){const p=S.plans.find(p=>p.id===id);if(!p)return close();const s=pledgeSum(p),L=pledgeList(p).filter(x=>p.plan!=='rep'||x.left).slice(0,p.plan==='rep'?6:240),P=planPaid(id).sort((a,b)=>byDate(b,a));show(p.name,`<div><div class="big">${esc(pledgeState(s))}</div><small>${esc(pledgeText(p,s))}</small></div>${s.nx?`<button class="pri" data-act="ev" data-v="pledge" data-id="${esc(id)}">Give towards it</button>`:''}${p.plan==='rep'&&L.length?'<h3>Next dates</h3>':''}<div class="split">${L.map(i=>`<div><span>${esc(nice(i.date))}</span><span class="${i.left&&i.date<today()?'err':''}">${i.left?esc(money(i.left))+(i.date<today()?', late':''):'Given'}</span></div>`).join('')}</div>${P.length?`<h3>Given so far</h3><div class="strips">${P.map(entry).join('')}</div>`:''}<button data-act="plan" data-v="pledge" data-id="${esc(id)}">Change the details</button>`);addTalk('plan:'+id)},
  goal(id){const g=S.plans.find(g=>g.id===id);if(!g)return close();const p=goalPace(g),got=goalGot(g),has=balances()['g:'+id]||0,B=balances();
    show(g.name,`<div><div class="big">${esc(money(got))}</div><small>of ${esc(money(g.amt))}, wanted by ${esc(nice(g.due))}</small>${g.place?`<p style="margin:8px 0 0;overflow-wrap:anywhere">Where to buy: ${/^https?:\/\//i.test(g.place)?`<a href="${esc(g.place)}" target="_blank" rel="noopener" style="color:inherit">${esc(g.place)}</a>`:esc(g.place)}</p>`:''}</div><div class="strips"><div class="strip" style="padding:0">${prog(got,g.amt)}</div></div>
    ${p.left?`<p>${esc(money(p.left))} to go. Put in ${esc(money(p.per))} a month to reach it on time.${p.still?` This month still needs ${esc(money(p.still))}.`:' This month is done.'}</p>${fi('x_amt','Amount to put in',p.still?p.still/100:'',DEC)}${fs('x_bank','Take it from',banks().map(b=>[b.id,b.name+', has '+money(B[b.id])]),bank(g.bank).id)}${ERR}<button class="pri" data-act="goalput" data-id="${esc(id)}">Put money into this goal</button>`:`<p>You have reached this goal.</p>${ERR}`}
    ${has?`<button data-act="goalbuy" data-id="${esc(id)}">Spend it: ~we are~ buying it</button><button data-act="goalback" data-id="${esc(id)}">Return ${esc(money(has))} to ${esc(bank(g.bank).name)}</button>`:''}<button data-act="plan" data-v="goal" data-id="${esc(id)}">Change the details</button><button data-act="goalend" data-id="${esc(id)}">Finish this goal</button>`);addTalk('plan:'+id)},
  catd(id,per){const c=cat(id),O=all().filter(t=>t.kind==='out'&&t.date.startsWith(per)),l=O.filter(t=>isExp(t)&&(catTop(t.cat)?.id||'other')===id),T=sum(l);show(c?.name||'Other',`<div><div class="big">${esc(money(T))}</div><small>${pct(T/Math.max(1,sum(O))*100)} of all spending in ${esc(per.length>4?MON[+per.slice(5)-1]+' ':'')}${per.slice(0,4)}</small></div>${new Set(l.map(t=>t.cat)).size>1||kids(id).length?`<h3>By sub-category</h3><div style="background:var(--bg);border-radius:10px;padding:2px">${bars(group(l,t=>t.cat),k=>k===id?(kids(id).length?'Not sorted yet':c?.name||'Other'):cat(k)?.name||'Other')}</div>`:'<small>It has no sub-categories yet. Add them in Settings.</small>'}<button data-act="cat" data-id="${esc(id)}" data-v="${esc(per)}">See the entries</button>`)},
  acc(id){const a=place(id),b=pbal()[id]||0,l=all().filter(t=>t.ch?.[id]).sort((x,y)=>byDate(y,x)),m=accFee(id);
    show(a.name,`<div><div class="big ${b<0?'neg':''}">${esc(money(b))}</div><small>${PT[a.type]} · ${esc(feeText(a))}</small></div>${a.type!=='cash'&&b>0?`<div class="split"><small>The most you can take out, after the charge</small>${PAY.map(([ty])=>`<div><span>${esc(payName(ty,id))}</span>${payCost(0,id,ty)==null?'<span class="dim">Charge not set</span>':M(usable(a,b,ty))}</div>`).join('')}</div>`:''}${m?`<p>Monthly fee: ${esc(money(m.amt))} from Expenses.</p>`:''}
    ${heldBox('p:'+id)}<button class="pri" data-act="xfer" data-id="${esc(id)}">Move money out of here</button><button data-act="acced" data-id="${esc(id)}">Change the details</button>${rmPlace(id)}
    <h3>In and out</h3><div class="strips">${l.slice(0,60).map(t=>`<button class="strip" style="background:var(--bg)" data-act="open" data-id="${esc(t.id)}"><span>${esc(t.desc)}</span>${M(t.ch[id])}<small>${esc(nice(t.date))} · ${esc(person(t.who))}${t.fee?' · Charge '+esc(money(t.fee))+' included':''}</small></button>`).join('')||'<p class="dim">Nothing yet.</p>'}</div>`)},
  xfer(from){const P=pbal(),f=from||[...places()].sort((a,b)=>outside('p:'+a.id).length-outside('p:'+b.id).length||P[b.id]-P[a.id])[0].id,l=places(),to=l.find(a=>a.id!==f);show('Move money',`${payBox('x',{acc:f,...feeDef(f,to?.type==='cash'?'wd':'tr')},true).replace('Paid with','From')}${fs('x_to','To',l.map(a=>[a.id,a.name]),to?.id||'')}${fi('x_amt','Amount that arrives','',DEC)}<div id="cov"></div>${fi('x_date','Date',today(),'type="date"')}${remark()}<p class="note" id="x_held" hidden></p>${ERR}<button class="pri" id="x_go" data-act="doxfer">Move it</button>`)},
  count(){const P=pbal();show('Count the money',`<p>Type what is really in each place now. The app compares it with your split banks, which add up to ${esc(money(total(balances())-inPockets()))}${inPockets()?', without what is in pockets':''}.</p>${places().map(a=>`<label>${esc(a.name)}, app says ${esc(money(P[a.id]))}<input id="n_${esc(a.id)}" data-n="${esc(a.id)}" inputmode="decimal" value="${P[a.id]/100}"></label>`).join('')}<button data-act="acced" data-id="">Add a bank account, wallet or cash place</button><p id="x_sum"></p>${fs('x_diff','What should happen to the difference?',[],'')}${ERR}<button class="pri" id="x_go" data-act="docount">Save the count</button>`)},
  accEd(id){const a=id?place(id):{type:'bank'},m=id&&accFee(id),row=([ty,n])=>{const r=rate(a,ty),v=r.v===''&&a.type==='bank'?TYPICAL[ty]:r.v;return`<div class="row">${fi('x_r'+ty,n,v,'inputmode="decimal" placeholder="0 if none"')}${fs('x_u'+ty,'Charged as',[['%','Percent (%)'],['$','Amount']],r.u)}</div>`};
    show(id?'Change place':'Add a place',`${fs('x_type','What is it?',Object.entries(PT),a.type)}${fi('x_name','Name',a.name||'')}${heldEd(id&&'p:'+id,'Who is this place bound to?')}<div id="x_nc_l" class="stackf"><h3>What it charges</h3>${PAY.map(row).join('')}<small id="x_cap"></small><small>0.75% for a swipe and 1% for a transfer are typical bank figures. Check them with your own bank. The app fills in the right one when you choose how you paid.</small>
    ${fi('x_imtt','IMTT tax on every transfer, %',imtt()||IMTT0(),'inputmode="decimal" placeholder="0 if none"')}<small>Added on top of the transfer charge. One setting for all your banks and wallets, so changing it here changes it everywhere. Past entries stay as they are.</small><small>${imttTip()}</small>
    <h3>Monthly fee</h3><div class="row">${fi('x_mon','Amount (if known)',m?m.amt/100:'',DEC)}${fs('x_every','Taken',EVERY.slice(0,2),m?.every||'end')}</div>${fi('x_first','Next date it is taken',m?.first||step(today(),0,'end'),'type="date"')}</div>${ERR}<button class="pri" data-act="saveacc" data-id="${esc(id)}">Save</button>${id?rmPlace(id):''}`)},
  accRm(id){const a=place(id),P=pbal()[id]||0,l=places().filter(x=>x.id!==id&&!x.env).map(x=>[x.id,x.name]);
    show('Remove '+a.name,`<p>${P?`It holds ${esc(money(P))}. If you have already moved that money, choose where it is now.`:'It holds no money.'} Its past entries stay, and will show the place you choose here.</p>${fs('x_to2',P?`Its ${money(P)} and past entries go to`:'Its past entries go to',l,l[0][0])}${ERR}${delBtn('rmacc',id,'Remove '+esc(a.name))}`)},
  imtt(){show('IMTT tax',`<p>The government tax on money you transfer. The app adds it on top of the transfer charge of every bank and wallet. Swipes and cash withdrawals don’t have it.</p>${fi('x_imtt','IMTT tax on every transfer, %',imtt()||IMTT0(),'inputmode="decimal" placeholder="0 if none"')}<small>${imttTip()}</small><small>Past entries stay as they are.</small>${ERR}<button class="pri" data-act="saveimtt">Save</button>`)},
  nofee(){show('Small amounts without charges',`<p>Payments up to this amount get no bank or wallet charge and no IMTT.</p>${fi('x_nofee','No charges up to and including',noFeeSet(),DEC)}<label class="ck"><input type="checkbox" id="x_nowd" ${S.set.nofeewd?'checked':''}>Cash withdrawals too</label><small>In 2026, swipes, transfers and IMTT were reported to be free up to US$5, but taking out cash was not. Check with your own bank or wallet. Type 0 to charge every payment.</small><small>Past entries stay as they are.</small>${ERR}<button class="pri" data-act="savenofee">Save</button>`)},
  bankEd(id){const b=id?S.set.banks.find(b=>b.id===id):{pct:0,of:'rest'},bal=id?balances()[id]:0;
    show(id?'Change bank':'Add a bank',`${fi('x_name','Name',b.name||'')}${b.main?'<small>This bank keeps whatever is left after the others.</small>':`${fi('x_pct','Percent',b.pct,DEC)}${fs('x_of','Taken from',[['all','The full income'],['rest','What is left after the first share']],b.of)}<label class="ck"><input type="checkbox" id="x_inv" ${b.inv?'checked':''}>Make an invoice for each income</label>`}<label class="ck"><input type="checkbox" id="x_rcp" ${b.rcp?'checked':''}>Payments need a receipt</label>${heldEd(id)}<div id="x_sum"></div>${ERR}<button class="pri" data-act="savebank" data-id="${esc(id)}">Save</button>
    ${id&&!b.main?`<h3>Remove this bank</h3>${fs('x_to',`Its ${esc(money(bal))} and past entries go to`,bankOpts().filter(x=>x[0]!==id),mainBank().id)}${delBtn('rmbank',id,'Remove '+esc(b.name))}`:''}`)},
  catEd(id,par=''){const c=id?S.set.cats.find(c=>c.id===id):{parent:par},hasK=id&&kids(id).length,n=id?all().filter(t=>t.kind==='out'&&(t.cat===id||catTop(t.cat)?.id===id)).length:0,to=[...(c.off?tops().map(t=>['under:'+t.id,'Keep it, under '+t.name]):[]),...catList().filter(x=>x[0]!==id&&cat(x[0]).parent!==id).map(x=>[x[0],(c.off?'Join them into ':'')+x[1]])];
    show(!id?(par?'Add a sub-category':'Add a category'):c.off?'Sort old entries':'Change category',`${c.off?'':`${fi('x_name','Name',c.name||'')}${hasK?'<small>It has sub-categories, so it stays a main category.</small>':fs('x_par','Where does it belong?',[['','It is a main category'],...tops().filter(t=>t.id!==id).map(t=>[t.id,'Under '+t.name])],c.parent||'')}${ERR}<button class="pri" data-act="savecat" data-id="${esc(id)}">Save</button>`}
    ${id&&!c.off&&!c.parent?`<h3>Sub-categories</h3><div class="wrap">${kids(id).map(k=>`<button data-act="cated" data-id="${esc(k.id)}">${esc(k.name)}</button>`).join('')}<button data-act="addsub" data-id="${esc(id)}">Add one</button></div>`:''}
    ${id&&id!=='other'?`${c.off?`<p>${n} old entries still say “${esc(c.name)}”.</p>`:'<h3>Remove this category</h3>'}${fs('x_to',n?`Its ${n} past entries go to`:'Anything left goes to',to,c.parent||'other')}${c.off?ERR+`<button class="pri" data-act="rmcat" data-id="${esc(id)}">Move them</button><button data-act="uncat" data-id="${esc(id)}">Bring the category back</button>`:delBtn('rmcat',id,'Remove '+esc(c.name))}`:''}`)}
};
WIN.lock=id=>{const f=floor(id),b=balances()[id]||0,n=bank(id).name;
  if(!joined().length)return show('Lock '+n,`<p>A lock needs two people: one asks, and the other one agrees. ${S.people.length>1?`${esc(names(others()))} has not joined yet.`:''}</p><button class="pri" data-act="sect" data-v="people">Invite someone in ~our~ family</button>`);
  show(f?'Change the lock':'Lock '+n,`<p>${esc(n)} holds ${esc(money(b))}. Set the least it must keep. Nobody can spend or move money below that until ${many()&&joined().length===1?`the other one of you agrees`:'someone else agrees'}.</p>${fi('x_amt','Must always keep',f?f/100:b>0?b/100:'',DEC)}${f?`<small>You can raise it now. To lower it or take it off (0), ${esc(names(joined()))} has to agree.</small>`:'<small>It can be more than the bank holds now, as a target to fill.</small>'}${ERR}<button class="pri" data-act="savelock" data-id="${esc(id)}">Save</button>`)};
WIN.asklock=(id,a)=>outside(id).length?show('Ask to take money out',`<p>${esc(bank(id).name)} holds ${esc(money(holds(id)))}. ${esc(names(outside(id)))} gets your request and can allow it or say no. After a yes, record the payment as usual.</p>${fi('x_amt','How much do you need?',a?a/100:'',DEC)}${fi('x_why','What is it for?','')}${ERR}<button class="pri" data-act="doask" data-id="${esc(id)}">Send the request</button>`):show('Ask to use locked money',`<p>${esc(bank(id).name)} holds ${esc(money(balances()[id]||0))}, and ${esc(money(floor(id)))} of it is locked. ${esc(names(joined()))} gets your request and can allow it or say no.</p>${fi('x_amt','How much locked money do you need?',a?a/100:'',DEC)}${fi('x_why','What is it for?','')}${ERR}<button class="pri" data-act="doask" data-id="${esc(id)}">Send the request</button>`);
WIN.day=id=>{const d=S.days.find(d=>d.id===id);if(!d)return close();const mine=d.by===myId(),T=sum(d.items),s=sum(d.items,i=>daySpent(d,i));
  show(`${mine?'Your':person(d.by)+'’s'} plan for ${dayName(d.date)}`,`<div><div class="big">${esc(money(T))}</div><small>${s?`${esc(money(s))} spent of what was planned`:'planned'}</small></div>${d.note?`<p class="note">${esc(d.note)}</p>`:''}<div class="strips">${d.items.map(i=>{const x=daySpent(d,i);return`<${mine&&!x?'button':'div'} class="strip" style="background:var(--bg)" ${mine&&!x?`data-act="dayrec" data-id="${esc(id)}" data-v="${esc(i.id)}"`:''}><span>${esc(i.what||'Other')}</span>${M(i.amt)}<small>${x?'Spent '+esc(money(x)):mine?'Tap when you have spent it':'Not spent yet'}</small></${mine&&!x?'button':'div'}>`}).join('')}</div>${mine?`<button data-act="dayed" data-id="${esc(id)}">Change this plan</button>`:''}`);addTalk('day:'+id)};
WIN.dayEd=id=>{const d=S.days.find(d=>d.id===id),free=[0,1,2,3,4,5,6,7].map(n=>addDays(today(),n)).find(x=>!S.days.some(d=>d.id===dayId(x,myId())))||today();
  show(d?`Your plan for ${dayName(d.date)}`:'Plan a day',`${d?'':fi('x_date','Which day?',free,`type="date" min="${today()}"`)}<div><small>What do you expect to spend on?</small><div id="dls2" class="stackf" style="gap:8px;margin-top:4px">${(d?d.items:[{},{},{}]).map(dayLine).join('')}</div></div><button data-act="dayline">Add another line</button><p id="x_sum" style="margin:0"></p>${fi('x_note','Note (if you want)',d?.note||'')}${many()?`<small>${esc(names(others()))} will see it and can like it or comment. No money moves until you record it.</small>`:'<small>No money moves until you record it.</small>'}${ERR}<button class="pri" data-act="saveday" data-id="${esc(id||'')}">Save the plan</button>${d?delBtn('rmday',id,'Delete this plan'):''}`);daySum()};
WIN.days=()=>show('Day plans',`<div class="strips">${[...S.days].sort((a,b)=>a.date<b.date?1:-1).slice(0,90).map(d=>dayRow(d).replace('class="strip"','class="strip" style="background:var(--bg)"')).join('')||'<p class="dim">None yet.</p>'}</div>`);
WIN.addfam=()=>show('Add a family member',`<p>They get their own sign-in and see the same records as you. You send them a link that works once.</p>${fi('x_name','Their name','')}${fi('x_tel','WhatsApp number (if you want)','','inputmode="tel" placeholder="263…"')}${ERR}<button class="pri" data-act="dofam">Make the invitation</button>`);
const GU=[['','No guarantee, or not known'],['3m','3 months'],['6m','6 months'],['12m','1 year'],['24m','2 years'],['36m','3 years'],['60m','5 years'],['d','Until a date I choose']];
WIN.ownEd=(id,tx)=>{const p=id?S.plans.find(p=>p.id===id):{},t=tx&&all().find(t=>t.id===tx)||{},d={date:today(),...(t.id&&{name:t.desc,amt:t.amt,place:t.place,date:t.date,rc:t.rc}),...p};
  S.own={id,rc:[...(d.rc||[])],tx:p.tx||tx||''};
  show(id?'Change asset':'Add an asset',`${shots('Receipt, guarantee card, or a photo of the item')}${fi('x_name','What is it?',d.name||'','placeholder="Samsung fridge"')}<div class="row">${fi('x_amt','Price',d.amt?d.amt/100:'',DEC)}${fi('x_date','Date bought',d.date||'','type="date"')}</div>${fi('x_place','Shop or seller',d.place||'')}${fi('x_tel','Shop’s phone number or address',d.tel||'')}
  <div class="row">${fi('x_rno','Receipt number',d.rno||S.no||'')}${fi('x_serial','Serial number or IMEI',d.serial||'')}</div>${fs('x_gu','How long is the guarantee?',GU,d.gu||(d.until?'d':''))}${fi('x_until','Guarantee ends on',d.until||'','type="date"')}${fi('x_note','Notes, such as what the guarantee covers',d.note||'')}${ERR}<button class="pri" id="fsave" data-act="saveown" data-id="${esc(id||'')}">Save</button>${S.own.tx||id?'':'<small>This does not take money from your banks. To record the payment too, use Add and tick “Keep it as an asset”.</small>'}${id?delBtn('rmown',id,'Delete this asset'):''}`);S.no='';thumbs()};
/* During setup the pages behind Settings are not there yet, so the answers open in a window over the step. */
WIN.help=()=>show('Help and questions',qaBox());
WIN.give=()=>{const c=FAMILY.support;S.own={rc:[],give:true};
  show('I have sent something',`<p style="margin:0">Thank you! Add the message or a screenshot that shows the payment, so it can be found and thanked properly.</p>${fi('x_name','Your name',me()?.name||'','maxlength="60"')}<div class="row">${fi('x_amt','Amount',"",DEC)}${fs('x_way','Sent with',c.ways.map(w=>[w,w]),c.ways[0])}</div>${shots('Proof of payment')}${fi('x_note','A message (if you like)','','maxlength="400"')}
  <p class="note">Only the developer sees this: your name, the amount, the proof and your message. None of your money records are shared.</p>${ERR}<button class="pri" id="fsave" data-act="dogive">Send it</button>`)};
WIN.leave=()=>{const o=S.people.filter(p=>p.uid&&p.uid!==S.uid),l=!o.length;
  show('Remove my account',cloud.owner&&l?'<p>You run this copy of Trac€. Without your account nobody could invite new people, so it can’t be removed here. You can clear your records under Settings, Reset the app.</p>':
  `<p>${l?'You are the only one here, so this deletes everything for good: all entries, plans, receipts and copies, and your sign-in. It can’t be undone.':`${esc(o.map(p=>p.name).join(' and '))} will keep the records you share, with your name on what you added. Your sign-in is deleted and you can’t open the records any more. ${o.length>1?'They':esc(o[0].name)} can invite you back.`}</p>${l?'<button data-act="fullcopy">Save a full copy first</button>':''}
  <label>Your password<input id="x_pw" type="password" autocomplete="current-password"></label><label class="ck"><input id="x_ok" type="checkbox">${l?'Delete all my records for good':'I understand that I will lose access'}</label>${ERR}<button class="warn" data-act="doleave" data-v="${l?1:''}">Remove my account</button>`)};
WIN.own=id=>{const p=S.plans.find(p=>p.id===id);if(!p)return close();const f=[['Price',p.amt?money(p.amt):''],['Bought',p.date?nice(p.date):''],['Shop',p.place],['Shop contact',p.tel],['Receipt number',p.rno],['Serial number',p.serial],['Notes',p.note]].filter(x=>x[1]);
  show(p.name,`${p.until?`<p class="${p.until<today()?'dim':''}" style="margin:0;font-weight:600">${esc(guar(p))}</p>`:''}<dl class="facts">${f.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl><div class="proof stackf">${(p.rc||[]).map(thumb).join('')||'<p class="note">No receipt photo yet. Shops usually ask for the receipt, so add a photo while you still have it.</p>'}</div>${ERR}
  <button class="pri" data-act="shareown" data-id="${esc(id)}">Send the details and receipt</button>${p.tx&&S.tx.some(t=>t.id===p.tx)?`<button data-act="open" data-id="${esc(p.tx)}">See the payment</button>`:''}<button data-act="owned" data-id="${esc(id)}">Change the details</button>${p.closed?`<button data-act="ownend" data-id="${esc(id)}">Put it back in the list</button>`:`<button data-act="ownend" data-id="${esc(id)}">Sold, given away or thrown out</button>`}`)};
const ownText=p=>[p.name,p.place&&'Bought from '+p.place+(p.date?' on '+nice(p.date):''),p.amt&&'Price '+money(p.amt),p.rno&&'Receipt number '+p.rno,p.serial&&'Serial number '+p.serial,p.until&&'Guarantee until '+nice(p.until)].filter(Boolean).join('\n');
async function saveOwn(id){const o=S.own,p=id?planDoc(id):{},n=val('x_name'),a=val('x_amt')?amtOf('x_amt'):0,gu=val('x_gu'),date=val('x_date');
  if(!n)throw'Type what it is.';if(!(a>=0))throw'Enter the price as a number.';if(gu&&!date)throw'Choose the date it was bought.';if(gu==='d'&&!val('x_until'))throw'Choose the date the guarantee ends.';
  const until=!gu?'':gu==='d'?val('x_until'):step(date,parseInt(gu),'month');
  await savePlan(id,{...p,type:'own',name:n,amt:a,date,place:val('x_place'),tel:val('x_tel'),rno:val('x_rno'),serial:val('x_serial'),gu,until,note:val('x_note'),rc:o.rc,tx:o.tx,by:p.by||myId()})}
const shareOwn=p=>sendOut(ownText(p),p.rc,p.name);
/* The saved entry in a few lines. What the banks hold stays out, because it may go to someone outside the home. */
const txText=t=>{const w=person(t.who),a=money(t.amt),on=' on '+nice(t.date);return[t.kind==='out'?`${w} spent ${a} on ${t.desc||catName(t)}${on}`:t.kind==='in'?`${w} received ${a} from ${t.desc||catName(t)}${on}`:`${t.desc||what(t)}, ${a}${on}`,t.place&&'Place: '+t.place,place(t.acc)&&(t.kind==='in'?'Into: ':'Paid with: ')+[place(t.acc).name,payName(t.ty,t.acc)].filter(Boolean).join(', '),t.fee&&'Charge: '+chargeText(t),t.note&&'Remark: '+t.note,t.kind==='out'&&catName(t)&&'Category: '+catName(t)].filter(Boolean).join('\n')};
function shareTx(id,b){const t=all().find(t=>t.id===id);if(!t)return;b.disabled=true;if(t.rc?.length)toast('Getting the receipt');sendOut(txText(t),t.rc,t.desc||'receipt').then(()=>toast('')).catch(e=>toast(e?.name==='NotAllowedError'?'The receipt is ready now. Tap share again.':'It could not be shared. Check your connection and try again.')).finally(()=>{b.disabled=false})}
/* Phones allow sharing only shortly after a tap, so receipts that took long to arrive are kept for the next tap. */
const got_={};
async function sendOut(text,rc,name){const files=[];for(const r of rc||[])files.push(got_[r.id]??=await cloud.file(r.id,name.replace(/[^\w-]+/g,'-')||'receipt'));const d={text,...(files.length&&{files})};
  if(navigator.canShare?.(d))return navigator.share(d).catch(e=>{if(e.name!=='AbortError')throw e});window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener')}
WIN.reset=k=>{const ck=(i,t,on)=>`<label class="ck"><input type="checkbox" id="x_${i}" ${on?'checked':''}>${t}</label>`,h=S.hist.length,d=debts().filter(x=>x.left).length,p=S.plans.filter(p=>!p.closed&&p.type!=='own'&&!p.id.startsWith('fee-')).length;
  show(k==='all'?'Start from scratch':'Reset figures only',(k==='all'?`<p>This clears all ${S.tx.length+h} entries, and your banks, percentages, places, categories, bills, expected income, pledges, goals, debts, assets, budgets, comments, chat, locks and day plans.${pockets().length?' Pockets and their sign-ins stay, with nothing in them.':''} You then set the app up again, with tips on each step.</p>`
  :`<p>This clears the ${S.tx.length} entries recorded in the app and sets every bank and place to zero. Day plans and requests go too, and locks stay.${pockets().length?' Pockets stay, with nothing in them.':''} Tick what else to clear.</p><div>${h?ck('hist',`${h} past records, from the old sheet and CSV files`,1):''}${d?ck('debts',d===1?'1 open debt':d+' open debts',1):''}${p?ck('plans',`${p} bills, pledges, goals and expected income`):''}${Object.keys(S.bud).length?ck('bud','Yearly budgets'):''}</div><small>Anything you leave unticked stays. Bills go on from their next date, and pledges remember what was already given.</small>`)
  +`<p>This changes the app for ${many()?esc(S.people.map(p=>p.name).join(' and ')):'you'}. A copy is kept first, so you can bring everything back from this page.</p>${ERR}<button class="warn" data-act="doreset" data-v="${k}">${k==='all'?'Clear everything':'Clear the figures'}</button>`)};
const payFrom_=()=>{const a=accDef(true);return`${payBox('x',{acc:a,...feeDef(a,'tr')},true).replace('Paid with','Where do you take the money from?')}<div id="cov"></div>`};
WIN.pocket=id=>{const p=pocket(id);if(!p)return close();const b=kBal(id),l=pocketTx(id),W=openWants().filter(w=>w.p===id),c=lastCount(id),off=c?countOff(c):0,n=esc(p.name),spent=sum(l.filter(t=>t.kind==='out'&&thisM(t)));
  show(pocketName(id),`<div><div class="big ${b<0?'neg':''}">${esc(money(Math.abs(b)))}</div><small>${b<0?`~We~ owe ${n}, who used their own money`:`${n} has this now`}${spent?` · ${esc(money(spent))} spent this month`:''}</small></div>
  ${W.map(w=>`<div class="due" style="margin:0"><div class="row"><span>${esc(wantText(w))}</span><button class="fit" data-act="want" data-id="${esc(w.id)}">Answer</button></div></div>`).join('')}
  ${c&&off&&!c.done?`<div class="note stackf"><span>${n} counted ${esc(money(c.amt))} ${esc(ago(c.at).toLowerCase())}. The app said ${esc(money(Math.max(0,c.said)))}, so ${esc(money(Math.abs(off)))} is ${off<0?'missing':'extra'}.</span><div class="row"><button data-act="pcount" data-id="${esc(c.id)}">${off<0?'Record it as missing':'Add it to the pocket'}</button><button data-act="pcountno" data-id="${esc(c.id)}">Leave it</button></div></div>`:c&&!off?`<small>${n} counted the cash ${esc(ago(c.at).toLowerCase())}, and it agreed.</small>`:''}
  ${p.closed?`<p>This pocket is closed.</p>${ERR}<button data-act="pocketopen" data-id="${esc(id)}">Open it again</button>`:`<button class="pri" data-act="pgive" data-id="${esc(id)}">${b<0?'Pay back or give more':'Give money'}</button><div class="wrap"><button data-act="pbuy" data-id="${esc(id)}">Record a purchase for ${n}</button>${b>0?`<button data-act="pback" data-id="${esc(id)}">Take money back</button>`:''}</div>
  <h3>Sign-in</h3>${p.joined?`<small>${n} can sign in and sees only this pocket.</small><div class="wrap"><button data-act="pinvite" data-v="password" data-id="${esc(id)}">New password link</button><button class="warn" data-act="pocketoff" data-id="${esc(id)}">Switch off access</button></div>`:`<small>${n} can’t sign in yet. Without a phone, you can record the purchases yourself.</small><button data-act="pinvite" data-v="pocket" data-id="${esc(id)}">Invite ${n}</button><button class="link" data-act="pocketoff" data-id="${esc(id)}">Cancel links that were sent</button>`}`}
  <h3>Given and spent</h3><div class="strips">${l.slice(0,80).map(pocketLine).join('')||'<p class="dim">Nothing yet.</p>'}</div>${l.length>80?`<button data-act="pentries" data-id="${esc(id)}">See all purchases</button>`:''}${p.closed?'':`${ERR}<button data-act="pocketed" data-id="${esc(id)}">Change the details</button><button class="warn" data-act="pocketend" data-id="${esc(id)}">Close this pocket</button>`}`)};
WIN.pocketEd=id=>{const p=id?pocket(id):{own:true,tell:'all',cats:PCATS},on=new Set((p.cats||[]).map(c=>cat(c)?.id));
  show(id?'Change the pocket':'Add a pocket',`${fi('x_name','Who is it for?',p.name||'','maxlength="40"')}${fi('x_tel','WhatsApp number (if you want)',p.phone||'','inputmode="tel" placeholder="263…"')}${banks().length>1?fs('x_bank','Which split bank does the money come from?',bankOpts(),id?pocketBank(p):mainBank().id):''}
  <div><small>What can they choose when they buy something?</small>${tops().map(c=>`<label class="ck"><input type="checkbox" data-pc="${esc(c.id)}" ${on.has(c.id)?'checked':''}>${esc(c.name)}</label>`).join('')}<small>They see only the names you tick. Anything else is saved under Other.</small></div>
  <label class="ck"><input type="checkbox" id="x_own" ${p.own===false?'':'checked'}>They can spend more than they have, using their own money</label><small>The app then shows what ~we~ owe them. Leave it unticked for a child who is learning to stay within their money.</small>
  ${fs('x_tell','Phone notifications',[['all','Each purchase and request'],['ask','Requests and messages only']],p.tell||'all')}${ERR}<button class="pri" data-act="savepocket" data-id="${esc(id||'')}">Save</button>`)};
WIN.pgive=id=>{const p=pocket(id);if(!p)return close();const b=kBal(id);
  show('Give money to '+p.name,`<p>${b<0?`~We~ owe ${esc(p.name)} ${esc(money(-b))}. What you give pays that back first.`:`${esc(p.name)} has ${esc(money(b))}.`} It comes from ${esc(bank(pocketBank(p)).name)}, and counts as spent only when ${esc(p.name)} buys something.</p>${fi('x_amt','Amount',b<0?-b/100:'',DEC)}${payFrom_()}${ERR}<button class="pri" data-act="dopgive" data-id="${esc(id)}">Save</button><small>The app only records it. Hand over the cash or send it yourself.</small>`)};
WIN.pback=id=>{const p=pocket(id),b=kBal(id);show('Take money back',`<p>${esc(p.name)} has ${esc(money(b))}. It goes back to ${esc(bank(pocketBank(p)).name)}.</p>${fi('x_amt','Amount',b/100,DEC)}${fs('x_to','Where did the money go in?',places().map(a=>[a.id,a.name]),accDef())}${ERR}<button class="pri" data-act="dopback" data-id="${esc(id)}">Save</button>`)};
WIN.pbuy=id=>{const p=pocket(id),l=[['','Choose a category'],...(p.cats||[]).map(cat).filter((c,i,l)=>c&&!c.off&&c.id!=='other'&&l.indexOf(c)===i).map(c=>[c.id,c.name]),['other','Something else']];show('Record a purchase for '+p.name,`${fi('x_amt','Amount','',DEC)}${fi('x_what','What was it?','')}${fs('x_cat','Category',l,'')}${fi('x_date','Date',today(),'type="date"')}${ERR}<button class="pri" data-act="dopbuy" data-id="${esc(id)}">Save</button>`)};
WIN.want=id=>{const w=S.wants.find(w=>w.id===id),p=w&&pocket(w.p);if(!p)return close();const b=kBal(p.id);
  if(w.ans||w.closed||p.closed)return show(wantText(w),`<p>${w.ans?(w.ans==='no'?`${esc(person(w.ansBy))} said no.`:`${esc(person(w.ansBy))} gave ${esc(money(w.got))}.`)+(w.note?` “${esc(w.note)}”`:''):'This request was cancelled.'}</p><button data-act="pocket" data-id="${esc(p.id)}">Open the pocket</button>`);
  show(wantText(w),`<p>${b<0?`~We~ owe ${esc(p.name)} ${esc(money(-b))}.`:`${esc(p.name)} has ${esc(money(b))} now.`} To give only part of it, change the amount.</p>${fi('x_amt','Amount to give',w.amt/100,DEC)}${payFrom_()}${fi('x_say','A message to '+esc(p.name)+' (if you want)','','maxlength="200"')}${ERR}<button class="pri" data-act="wantyes" data-id="${esc(id)}">Give the money</button><button data-act="wantno" data-id="${esc(id)}">Say no</button><small>The app only records it. Hand over the cash or send it yourself.</small>`)};
WIN.ptx=id=>{const t=all().find(t=>t.id===id);if(!t)return close();const p=pocket(t.p)||{name:'Someone'},row=(k,v)=>v?`<div><span>${k}</span><span>${esc(v)}</span></div>`:'';
  show(t.desc,`<div><div class="big">${esc(money(t.amt))}</div><small>Spent by ${esc(p.name)}, ${esc(nice(t.date))}</small></div><div class="split">${row('Place',t.place)}${row('Split bank',bank(t.bank)?.name)}${t.own?row('Their own money in it',money(t.own)):''}${t.by===t.who?'':row('Recorded by',person(t.by))}</div>
  ${t.rc?.length?`<h3>Receipt or photo</h3><div class="thumbs">${t.rc.map(r=>`<div>${thumb(r)}</div>`).join('')}</div>`:''}${theirs(t)?theirNote(t):`${fs('x_cat','Category',catList(),t.cat)}${ERR}<button data-act="ptxcat" data-id="${esc(id)}">Save the category</button>${delBtn('del',id,'Delete this entry')}<small>Deleting it puts ${esc(money(t.amt))} back in the pocket.</small>`}`);addTalk('tx:'+id)};
const foot=ERR+'<button class="pri" data-act="saveplan">Save</button>';
/* Keeps the open window in step with what is typed. */
function refresh(){
  const n=S.dl?.[0];if(!n)return;
  if($('x_plan')){const p=val('x_plan');hide('x_due',p!=='once');hide('x_n',p!=='inst');for(const i of['x_every','x_first'])hide(i,p!=='inst'&&p!=='rep');if(n==='plan'){const r=p==='rep';hide('x_until',!r);hide('x_pre',r);$('x_amt_l').firstChild.textContent=r?'Amount each time':'Total pledged'}}
  if(n==='ownEd')hide('x_until',val('x_gu')!=='d');
  if(n==='plan'&&S.dl[1][0]==='inc')hide('x_until',val('x_every')==='once');
  if($('x_pay_l'))hide('x_pay',!val('x_bank'));
  if(n==='pgive'||n==='want'){const a=amtOf('x_amt'),p=pocket(n==='want'?S.wants.find(w=>w.id===S.dl[1][0])?.p:S.dl[1][0]);if(p&&$('cov')){if(a>0)coverAll(pocketBank(p),a,feeIn('x',a));else $('cov').innerHTML=$('cov').dataset.k=''}}
  if($('x_note'))payNote('x',amtOf('x_amt')||0,n==='debtEd'?S.dl[1][1]:'');
  if(n==='xfer'){const H=outside('p:'+val('x_acc'));$('x_held').hidden=!H.length;$('x_held').textContent=H.length?`${place(val('x_acc')).name} is bound to ${names(H)}, who gets your request and can allow it or say no.`:'';$('x_go').textContent=H.length?'Send the request':'Move it';const a=amtOf('x_amt'),f=a>0?feeIn('x',a):0;if(f>0)coverAll(mainBank().id,0,f);else $('cov').innerHTML=$('cov').dataset.k=''}
  if(n==='accEd'){const t=val('x_type');hide('x_nc',t==='cash');if(!S.dl[1][0])for(const[ty]of PAY){const e=$('x_r'+ty);if(t==='wallet'&&e.value===TYPICAL[ty])e.value='';if(t==='bank'&&!e.value)e.value=TYPICAL[ty]}PAY.forEach(([ty,n])=>$('x_r'+ty+'_l').firstChild.textContent=t==='wallet'?WNAME[ty]:n);const over=val('x_uwd')==='%'&&+val('x_rwd').replace(',','.')>WCAP;$('x_cap').hidden=t!=='bank';$('x_cap').className=over?'err':'';$('x_cap').textContent=over?`Your withdrawal charge is above ${WCAP}%, the most banks were reported to be allowed to charge for a withdrawal since May 2026. Ask your bank about it.`:`Banks were reported to be allowed at most ${WCAP}% for a cash withdrawal since May 2026.`;$('x_name').placeholder={cash:'Cash at home',bank:'CBZ',wallet:'EcoCash'}[t]}
  if(n==='fit'){const l=fitBanks(),e=badPct(l);$('x_sum').innerHTML=e?`<p class="err">${esc(e)}</p>`:'<small>How 1,000 of income would split</small>'+splitBox(l)}
  if(n==='shift'){const f=val('x_from'),to=val('x_to'),a=amtOf('x_amt'),B=balances(),back=owesBack(f,to),H=outside(f),ck=$('x_auto');if(ck.dataset.f!==f){ck.dataset.f=f;ck.checked=!!bank(f).main}
    $('x_held').hidden=!H.length;$('x_held').textContent=H.length?`${bank(f).name} is bound to ${names(H)}, who gets your request and can allow it or say no.`:'';$('x_go').textContent=H.length?'Send the request':'Move it';
    $('x_sum').innerHTML=voice(f===to?'<p class="err">Choose two different banks.</p>':back?`<p>${esc(bank(f).name)} still has ${esc(money(back.left))} that belongs to ${esc(bank(to).name)}, so put that back first.</p><button data-act="ev" data-v="loan" data-id="${esc(back.id)}">Put it back</button>`:a>B[f]?`<p class="err">${esc(bank(f).name)} has only ${esc(money(B[f]))}.</p>`:a>0?`<div class="split"><div><span>${esc(bank(f).name)} will hold</span>${M(B[f]-a)}</div><div><span>It should hold, by ~our~ percentages</span>${M(should(f,B))}</div><div><b class="err">Short</b>${M((shorts()[f]||0)+a)}</div></div>`:'')}
  if(n==='envput'){const id=S.dl[1][0],a=amtOf('x_amt'),v=envOf(id),has=v?pbal()[v.id]||0:0,o=a>0?envOver(id,a):0;$('x_sum').innerHTML=a>0?`<div><span>The envelope will have</span>${M(has+a)}</div><div><span>Should be in it</span>${M(should(id))}</div>`:'';$('x_sum').hidden=!(a>0);if(o>0)cover(id,(balances()[id]||0)+o);else $('cov').innerHTML=$('cov').dataset.k=''}
  if(n==='count'){const r=nRead(),v=Object.values(r);if(v.some(isNaN)){$('x_sum').textContent='Enter a number for every place.';hide('x_diff',true)}else{const d=total(r)-total(balances())+inPockets(),was=val('x_diff'),k=String(Math.sign(d));$('x_sum').className=d?'err':'';$('x_sum').textContent=`You counted ${money(total(r))}. `+(d?`That is ${money(Math.abs(d))} ${d<0?'less':'more'} than your split banks hold.`:'That agrees with your split banks.');hide('x_diff',!d);if($('x_diff').dataset.k!==k){$('x_diff').dataset.k=k;$('x_diff').innerHTML=opts(d<0?[['','Leave it as not sorted yet'],['lost','Record it as missing cash, from '+mainBank().name]]:[['income','It is income, record it now'],['','Leave it, I will record the income later'],['extra','Add it to '+mainBank().name+', not as income']],d<0?was:'income')}const inc=d>0&&val('x_diff')==='income';$('x_go').textContent=inc?`Next: say where the ${money(d)} came from`:'Save the count'}}
  if(n==='debtEd'){const it=val('x_itype');hide('x_int',!it);$('x_int_l').firstChild.textContent=it==='val'?'Interest amount':'Interest %';const P=amtOf('x_amt'),dir=S.dl[1][0],id=S.dl[1][1];
    if(P>0){const d={itype:it,int:val('x_int'),plan:val('x_plan'),due:val('x_due'),n:val('x_n'),every:val('x_every'),first:val('x_first')},i=interest(P,d,val('x_date')||today()),l=sched(P+i,d);$('x_sum').innerHTML=voice(`<div><span>Interest</span>${M(i)}</div><div><b>${dir==='owe'?'~We~ must return':'Must come back'}</b>${M(P+i)}</div>${d.plan==='inst'&&l.length>1?`<small>${l.length} payments of ${esc(money(l[0].amt))}</small>`:''}`)}else $('x_sum').innerHTML='';
    if(dir==='owed'&&val('x_bank')&&P>0&&!(id&&all().find(t=>t.id===id)?.amt===P&&all().find(t=>t.id===id)?.bank===val('x_bank')))coverAll(val('x_bank'),P,feeIn('x',P),id);else $('cov').innerHTML=$('cov').dataset.k=''}
  if(n==='payDebt'){const a=amtOf('x_amt');if(debts().find(x=>x.t.id===S.dl[1][0])?.d.dir==='owe'&&a>0)coverAll(val('x_bank'),a,feeIn('x',a));else $('cov').innerHTML=$('cov').dataset.k=''}
  if(n==='plan'&&S.dl[1][0]==='rec')hide('x_cat',!hasCat(val('x_bank')));
  if(n==='plan'&&S.dl[1][0]==='goal'){const a=amtOf('x_amt'),d=val('x_due');$('x_sum').textContent=a>0&&d>=today()?`That is about ${money(pace(a,0,0,d).per)} a month.`:''}
  if(n==='bankEd'){const l=draftBanks();$('x_sum').innerHTML=badPct(l)?`<p class="err">${esc(badPct(l))}</p>`:'<small>How 1,000 of income would split</small>'+splitBox(l)}}
/* ---------- envelopes: the cash put aside for a split bank, compared with what the bank should hold ---------- */
/* An envelope is a cash place that belongs to a split bank (`env`), so it can be counted, paid from and moved like any other cash. */
const envName=n=>n+' envelope',envBank=p=>{const a=place(p);return a?.env?bank(a.env)?.id:undefined},envOf=id=>places().find(a=>a.env&&bank(a.env)?.id===id);
/* How much of an amount going in is more than the bank holds, so it has to be borrowed. */
const envOver=(id,a)=>{const v=envOf(id);return Math.min(a,(v?pbal()[v.id]||0:0)+a-(balances()[id]||0))};
const envLine=(id,B)=>{const v=envOf(id),P=v&&(pbal()[v.id]||0),s=should(id,B);return!v?'':`<small>Envelope: ${esc(money(P))} in it${P===s?', as it should be':`, ${esc(money(s))} should be`}</small>`};
function envBox(id){
  const v=envOf(id),n=bank(id).name;if(!v)return`<button data-act="envput" data-id="${esc(id)}">Put cash in an envelope</button>`;
  const P=pbal()[v.id]||0,b=balances()[id]||0,L=bankLoans(),l=all().filter(t=>t.ch?.[v.id]).sort((x,y)=>byDate(y,x));
  return`<h3>Envelope</h3><div class="split"><div><b>In the envelope</b>${M(P)}</div><div><span>Should be in it</span>${M(should(id))}</div>${Object.entries(group(L.filter(x=>x.to===id).map(x=>({k:x.lender,amt:x.left})),x=>x.k)).map(([k,x])=>`<div><span>Owed to ${esc(bank(k).name)}</span>${M(x)}</div>`).join('')}${Object.entries(group(L.filter(x=>x.lender===id).map(x=>({k:x.to,amt:x.left})),x=>x.k)).map(([k,x])=>`<div><span>Lent to ${esc(bank(k).name)}</span>${M(x)}</div>`).join('')}</div>
  ${P>b?`<p class="note">The envelope has ${esc(money(P-b))} more than ${esc(n)} holds.</p><button data-act="envfix" data-id="${esc(id)}">Borrow the difference</button>`:P<b?`<small>${esc(money(b-P))} of ${esc(n)} is not in the envelope. It is with your other money.</small>`:''}
  <div class="row"><button data-act="envput" data-id="${esc(id)}">Put money in</button>${P>0?`<button data-act="envout" data-id="${esc(id)}">Take money out</button>`:`<button data-act="envoff" data-id="${esc(id)}">Stop using it</button>`}</div>
  ${l.length?`<details><summary>In and out of the envelope</summary><div class="strips" style="margin-top:10px">${l.slice(0,30).map(t=>`<button class="strip" style="background:var(--bg)" data-act="open" data-id="${esc(t.id)}"><span>${esc(t.desc)}</span>${M(t.ch[v.id])}<small>${esc(nice(t.date))} · ${esc(person(t.who))}</small></button>`).join('')}</div></details>`:''}`}
const cashFrom=()=>places().filter(a=>a.type==='cash'&&!a.env);
WIN.envput=id=>{const P=pbal(),u=loose(),b=bank(id),l=[...cashFrom().filter(a=>P[a.id]>0).sort((x,y)=>P[y.id]-P[x.id]).map(a=>[a.id,a.name+', has '+money(P[a.id])]),...(u>0?[['','Not sorted yet, '+money(u)]]:[])];
  show('Put money in the '+b.name+' envelope',l.length?`<p>${esc(b.name)} holds ${esc(money(balances()[id]||0))}. Type what you really put in, such as a 20 note. If that is more than ${esc(b.name)} holds, it borrows the rest.</p>${fi('x_amt','Amount','',DEC)}${fs('x_src','Which cash is it?',l,l[0][0])}<div class="split" id="x_sum" hidden></div><div id="cov"></div>${remark()}${ERR}<button class="pri" data-act="doenvput" data-id="${esc(id)}">Put it in</button>`:`<p>No cash is recorded yet, and an envelope holds cash. Move money from an account or wallet to a cash place first.</p><button class="pri" data-act="xfer">Move money</button>`)};
WIN.envout=id=>{const v=envOf(id);if(!v)return close();const P=pbal()[v.id]||0;show('Take money out of the '+bank(id).name+' envelope',`<p>It has ${esc(money(P))}. The money still belongs to ${esc(bank(id).name)}, and only its place changes. If you are spending it, record a payment instead.</p>${fi('x_amt','Amount','',DEC)}${fs('x_to','Where does it go?',cashFrom().map(a=>[a.id,a.name]),accDef())}${remark()}${ERR}<button class="pri" data-act="doenvout" data-id="${esc(id)}">Take it out</button><button data-act="pay" data-id="${esc(id)}">Record a payment</button>`)};
WIN.envfix=id=>{const v=envOf(id);if(!v)return close();const P=pbal()[v.id]||0;if(P<=(balances()[id]||0))return close();show('Borrow the difference',`<p>The ${esc(bank(id).name)} envelope has ${esc(money(P))}.</p><div id="cov"></div>${ERR}<button class="pri" data-act="doenvfix" data-id="${esc(id)}">Borrow it</button>`);cover(id,P)};
/* Makes the envelope the first time money goes in, or brings back one that was put away. */
async function envMake(id){const v=envOf(id);if(v)return v.id;const k='e_'+id;await setWrite(s=>{s.places??=rawPlaces().map(a=>({...a}));s.places=s.places.filter(a=>a.id!==k);s.places.push({id:k,type:'cash',name:envName(bank(id).name),env:id})});return k}

/* ---------- a bank that is bound to someone ---------- */
const moveDoc=(f,to,a,{due='',auto=false}={},note='')=>({kind:'borrow',mv:true,date:today(),amt:a,bank:to,desc:`${bank(f).name} to ${bank(to).name}`,split:{[f]:-a,[to]:a},loan:{from:{[f]:a},due,auto},...(note&&{note})});
/* The answer is read again first, and the move is saved under the request's own id, so it can't happen twice. */
async function moveAsked(a){
  const s=await db.doc('asks/'+a.id).get(),w=s.exists&&s.data();if(!w||w.closed)throw'This request was cancelled.';if(w.ans)throw`${person(w.ansBy)} already answered this.`;
  if(isSpot(a.bank))return spotMoved(w,'m'+a.id,a.id);
  const id='m'+a.id,f=bank(a.bank).id,to=bank(a.to)?.id,h=balances(id)[f]||0,k=owesBack(f,to);if(!to||f===to)throw'One of these banks was removed, so say no to this one.';if(a.amt>h)throw`${bank(f).name} has only ${money(h)} now.`;if(k&&k.t.id!==id)throw`${bank(f).name} first has to put back the ${money(k.left)} that belongs to ${bank(to).name}.`;
  S.ref=db.collection('tx').doc(id);try{await addTx({...moveDoc(f,to,a.amt,a,a.why),who:a.by,ask:a.id})}finally{S.ref=null}}
/* The same for a move between places. The whole entry waits in the request, charge included. */
async function spotMoved(w,id,ask){
  const d=w.tx,f=place(d.acc),to=place(d.to),n=d.amt+(d.fee||0),B=balances(id),T=takes(d);if(!f||!to||f.id===to.id)throw'One of these places was removed, so say no to this one.';
  if(n>(pbal(id)[f.id]||0))throw`${f.name} has only ${money(pbal(id)[f.id]||0)} now.`;
  for(const k in T)if(T[k]<0&&(B[k]||0)+T[k]<0)throw`${bank(k).name} can’t pay the charge of ${money(d.fee)} now.`;
  S.ref=db.collection('tx').doc(id);try{await addTx({...d,who:w.by,ask})}finally{S.ref=null}}
function heldBox(id){
  const H=holders(id),O=outside(id);if(!H.length)return'';
  return`<p class="note">${O.length?`Bound to ${esc(names(H))}. To take money out, ask first.`:`Bound to ${esc(H.map(p=>p.id===myId()?'you':p.name).join(' and '))}. Others must ask before they take money out.`}</p>${O.length?granted(id).map(a=>`<p class="note">${esc(person(a.ansBy))} said you can take out ${esc(money(askLeft(a)))}. Record it as usual. <button class="link" data-act="askend" data-id="${esc(a.id)}">I don’t need it any more</button></p>`).join('')+`<button data-act="asklock" data-id="${esc(id)}">Ask to take money out</button>`:''}`}
function heldEd(id,w='Who is this bank bound to?'){
  if(!many())return'';const b=id?bank(id):{},O=id?outside(id):[];if(O.length)return`<p class="note">Bound to ${esc(names(O))}, who can change that.</p>`;
  return`<div><small>${w}</small>${S.people.map(p=>`<label class="ck"><input type="checkbox" data-bw="${esc(p.id)}" ${(b.who||[]).includes(p.id)?'checked':''}>${esc(p.name)}${p.uid?'':', has not joined yet'}</label>`).join('')}<small>Only the people you tick can take money out. Others send a request, and one of them answers. With nobody ticked, everyone can.</small></div>`}
const fitBanks=()=>S.set.banks.map(b=>{const e=$('x_p_'+b.id);return e?{...b,pct:e.value.trim()===''?NaN:+e.value.replace(',','.')}:b}),owesBack=(f,to)=>bankLoans().find(l=>l.to===f&&l.lender===to);
const nRead=()=>{const r={};for(const e of document.querySelectorAll('[data-n]'))r[e.dataset.n]=cents(e.value);return r};
function draftBanks(){const id=S.dl[1][0],l=S.set.banks.map(b=>({...b})),b=id?l.find(b=>b.id===id):{id:'b'+Date.now().toString(36)};b.name=val('x_name')||'New bank';b.rcp=$('x_rcp').checked;const W=[...document.querySelectorAll('[data-bw]')];if(W.length){const who=W.filter(c=>c.checked).map(c=>c.dataset.bw);if(who.length)b.who=who;else delete b.who}if(!b.main){b.pct=val('x_pct')===''?NaN:+val('x_pct');b.of=val('x_of');b.inv=$('x_inv').checked}if(!id)l.splice(l.findIndex(x=>x.main),0,b);return l}
function recon(note){
  const B=balances(),l=banks();S.dl=null;S.form=null;S.rec={B,l};
  show('Reconcile banks',`<p>${esc(note||'Type what each bank should hold. The app records the difference.')}</p>${l.map(b=>`<label>${esc(b.name)}, now ${esc(money(B[b.id]))}<input id="r_${esc(b.id)}" data-r="${esc(b.id)}" inputmode="decimal" value="${B[b.id]/100}"></label>`).join('')}
  <button data-act="reshare">Share the total by ~our~ percentages</button><p id="rsum"></p>${bankLoans().length?`<label class="ck"><input type="checkbox" id="x_clr">Also end the ${esc(money(total(shorts())))} that shows as short</label>`:''}${ERR}<button class="pri" data-act="saverec">Save bank amounts</button>`);recSum()}
function recRead(){const r={};for(const e of document.querySelectorAll('[data-r]'))r[e.dataset.r]=cents(e.value);return r}
function recSum(){const r=recRead(),v=Object.values(r);if(v.some(isNaN))return $('rsum').textContent='Enter a number in every bank.';const n=v.reduce((a,b)=>a+b,0),o=S.rec.l.reduce((a,b)=>a+S.rec.B[b.id],0);$('rsum').textContent=n===o?`Total stays ${money(n)}.`:`Total goes from ${money(o)} to ${money(n)}.`}
function saveRec(btn){
  const r=recRead(),sp={};if(Object.values(r).some(isNaN))return fail('Enter a number in every bank.');if(Object.values(r).some(v=>v<0))return fail('A bank can’t hold less than zero.');
  const B=balances();for(const k in r)if(r[k]!==B[k])sp[k]=r[k]-B[k];
  const end=$('x_clr')?.checked?bankLoans():[],any=Object.keys(sp).length;if(!any&&!end.length)return close();
  go(btn,async()=>{if(any)await addTx({kind:'move',date:today(),amt:0,desc:'Banks reconciled',split:sp});for(const[i,l]of end.entries())await setTx('f'+Date.now().toString(36)+i,{who:myId(),by:myId(),at:new Date().toISOString(),rc:[],...forgo(l,l.left)});close();toast('Bank amounts saved')})}
function gate(){
  const as=cloud.as();if(as&&ready()&&S.uid&&!me()){cloud.asDone();const p=S.people.find(p=>p.id===as&&!p.uid);if(p){const x={uid:S.uid,seen:now(),joined:now()};tellAll(`${p.name} joined`);put('people',S.people.map(o=>o.id===as?{...o,...x}:o));db.doc('people/'+as).update(x).catch(()=>{});toast(`Welcome, ${p.name}`);return render(true)}}
  if(!ready()||!S.uid||me()||$('dlg').open||S.skip)return;const free=S.people.filter(p=>!p.uid);
  show('Who is using this?',`<p>Choose once. The app then knows whose income and spending it is.</p><label>I am<select id="g_p">${opts([...free.map(p=>[p.id,p.name]),['','Someone else']],free[0]?.id||'')}</select></label><label>Name to show<input id="g_n" value="${esc(free[0]?.name||'')}"></label>${ERR}<button class="pri" data-act="iam">Continue</button>`)}

/* ---------- import ---------- */
const COLS=['Date','What','Place','Type','Bank','Category','Sub category','Who','Out','In'];
const q=v=>{v=String(v??'');if(/^[=+\-@]/.test(v)&&isNaN(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};
const low=s=>String(s??'').trim().toLowerCase();
const HEAD={date:['date','day'],desc:['what','description','details','item'],place:['place','shop','where'],type:['type','kind'],bank:['bank'],sub:['sub category','subcategory'],cat:['category'],who:['who','person','name'],out:['out','spent','expense','expenses','money out','paid','debit'],in:['in','received','income','receipt','money in','credit'],amt:['amount']};
function batches(docs){const r={};for(const d of docs){const m=d.id.match(/^imp-([a-z0-9]+)-/);if(!m)continue;const x=d.data(),b=r[m[1]]??={id:m[1],at:x.at,file:x.file,n:0,docs:[]};b.n+=x.rows.length;b.docs.push(d.id)}return Object.values(r)}
function parseCSV(t){
  t=t.replace(/^\ufeff/,'');const first=t.slice(0,2000).split(/\r?\n/).find(l=>/date/i.test(l))||'',D=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
  const rows=[];let r=[],c='',in_=false;
  for(let i=0;i<t.length;i++){const x=t[i];if(in_){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else in_=false}else c+=x}else if(x==='"'&&!c.trim()){c='';in_=true}else if(x===D){r.push(c);c=''}else if(x==='\n'){r.push(c.replace(/\r$/,''));rows.push(r);r=[];c=''}else c+=x}
  if(c||r.length){r.push(c);rows.push(r)}return rows}
/* 1,250.50 and 12,50 are both read correctly. */
function amount(v){v=String(v??'').trim();if(!v)return 0;if(/^[^\d-]*-?[^\d]*\d+,\d{1,2}$/.test(v))v=v.replace(',','.');if(!/^[^\d.-]*-?[^\d.-]*[\d, ]*\.?\d*$/.test(v)||!/\d/.test(v))return NaN;return cents(v)}
function readDate(v,order,year){
  v=String(v??'').trim().toLowerCase();let y,m,d,x;const mon=n=>MON.findIndex(k=>k.toLowerCase()===n.slice(0,3))+1;
  if(x=v.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[t ].*)?$/))[,y,m,d]=x;
  else if(x=v.match(/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{4}|\d{2})$/)){y=x[3];[d,m]=order==='mdy'?[x[2],x[1]]:[x[1],x[2]]}
  else if(x=v.match(/^(\d{1,2})[\s,.-]*([a-z]{3,9})[\s,.-]*(\d{4}|\d{2})?$/)){d=x[1];m=mon(x[2]);y=x[3]||year}
  else if(x=v.match(/^([a-z]{3,9})[\s.-]*(\d{1,2})(?:[\s,-]+(\d{4}))?$/)){m=mon(x[1]);d=x[2];y=x[3]||year}
  else return'';
  y=+y<100?2000+ +y:+y;const t=new Date(y,m-1,+d);return+m&&y>=2000&&t.getMonth()===m-1&&t.getDate()===+d?iso(t):''}
const slash=v=>String(v??'').trim().match(/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](?:\d{4}|\d{2})$/),noYear=v=>/[a-z]/i.test(v)&&!/\d{4}|\d{2}\s*$|t\d\d:/i.test(String(v).trim().replace(/^\d{1,2}/,'').replace(/^([a-z]+)[\s.-]*\d{1,2}$/i,'$1'));
async function readFile(inp){
  const f=inp.files[0];inp.value='';if(f.size>5e6)return toast('That file is too large. Split it into smaller files.');
  const buf=await f.arrayBuffer(),h=new Uint8Array(buf.slice(0,2));if(h[0]===0x50&&h[1]===0x4b)return toast('That is an Excel file. Open it and save it as CSV first.');
  let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{t=new TextDecoder('windows-1252').decode(buf)}
  const rows=parseCSV(t),hi=rows.slice(0,20).findIndex(r=>{const l=r.map(low);return l.some(x=>HEAD.date.includes(x))&&l.some(x=>[...HEAD.out,...HEAD.in,...HEAD.amt].includes(x))});
  if(hi<0)return toast('This file needs a row of headings with Date, What, Out and In. The template has them.');
  if(rows.length>5000)return toast('That is more than 5,000 rows. Split it into smaller files.');
  const l=rows[hi].map(low),col={};for(const k in HEAD)col[k]=l.findIndex(x=>HEAD[k].includes(x));
  const body=rows.slice(hi+1),sl=body.map(r=>slash(r[col.date])).filter(Boolean);
  S.imp={id:Date.now().toString(36),file:f.name.slice(0,80),rows:body,start:hi+2,col,order:sl.some(x=>+x[2]>12)&&!sl.some(x=>+x[1]>12)?'mdy':'dmy',hasSlash:sl.length>0,noYear:body.some(r=>noYear(r[col.date]||'')),year:today().slice(0,4),mode:'hist',dups:false,map:{bank:{},cat:{},icat:{},who:{}}};drawImp()}
const cats_=id=>cat(id);
function analyse(I){
  const A={ok:[],err:[],dup:0,moved:0,ex:0,carried:0,nosub:0,unk:{bank:new Map,cat:new Map,icat:new Map,who:new Map}},have={};let last='';
  const find=(l,n)=>{const m=l.filter(x=>low(x.name)===low(n)),x=m.find(x=>!x.off&&!x.parent)||m.find(x=>!x.off)||(m[0]&&follow(l,m[0].id));return x?.off?undefined:x},key=t=>[t.date,t.kind,t.amt,low(t.desc)].join('|');
  for(const t of all())have[key(t)]=(have[key(t)]||0)+1;
  const resolve=(k,list,name,def)=>{const x=find(list,name);if(x)return x.id;A.unk[k].set(low(name),name.trim());return I.map[k][low(name)]??def};
  I.rows.forEach((r,i)=>{
    const g=k=>I.col[k]<0?'':String(r[I.col[k]]??'').trim().replace(/^'(?=[=+\-@])/,''),n=I.start+i,bad=w=>A.err.push([n,w]);
    const type=low(g('type'));let desc=g('desc'),o=amount(g('out')),inn=amount(g('in'));const am=amount(g('amt'));
    const raw=g('date'),d=raw?readDate(raw,I.order,I.year):last;if(raw&&d)last=d;
    if(!r.some(x=>String(x).trim()))return;
    if(/^example\b/i.test(desc)){A.ex++;return}
    if(/^(between|moved)/.test(type)){A.moved++;return}
    if(!desc&&!g('out')&&!g('in')&&!g('amt'))return;
    if([o,inn,am].some(isNaN))return bad('the amount is not a number');
    if(!o&&!inn&&am){if(/^(in|rec)/.test(type)||(!type&&am>0))inn=Math.abs(am);else o=Math.abs(am)}
    if(o<0||inn<0)return bad('the amount is below zero');
    if(o&&inn)return bad('it has both an Out and an In amount');if(!o&&!inn)return bad('it has no amount');
    if(raw&&!d)return bad(`the date “${raw}” was not understood`);if(!d)return bad('it has no date');
    if(d>today())return bad('the date is in the future');
    const t={date:d,kind:o?'out':'in',amt:o||inn},mb=mainBank().id;let cat=g('cat'),bk=g('bank');
    if(g('sub')&&o&&(!cat||low(cat)==='expense'))cat=g('sub');
    if(o){
      if(low(cat)==='expense')cat='';if(!bk&&cat&&!find(S.set.cats,cat)){const b=find(S.set.banks,cat);if(b){bk=b.name;cat=''}}
      t.bank=bk?resolve('bank',S.set.banks,bk,mb):mb;t.cat='';
      if(t.bank===mb){t.cat=cat?resolve('cat',S.set.cats,cat,'new'):S.set.cats.find(c=>c.id==='other')?.id||resolve('cat',S.set.cats,'Other','new');
        const ks=g('sub')&&low(g('sub'))!==low(cat)&&t.cat!=='new'?kids(t.cat).find(k=>low(k.name)===low(g('sub'))):0;if(ks)t.cat=ks.id;else if(ks===undefined)A.nosub++;
        if(t.cat==='new')t.newCat=low(cat||'Other');else if(t.cat.startsWith('bank:')){t.bank=t.cat.slice(5);t.cat=''}}
    }else{t.cat=!cat||low(cat)==='income'?'work':resolve('icat',INCATS,cat,'side');t.one=bk?resolve('bank',S.set.banks,bk,''):''}
    t.who=g('who')?resolve('who',S.people,g('who'),(me()||S.people[0]).id):(me()||S.people[0]).id;
    t.desc=desc||(o?(t.cat&&cats_(t.cat)?.name)||bank(t.bank).name:'Income');t.place=g('place');
    if(!raw){t.approx=true;A.carried++}
    if(have[key(t)]>0){have[key(t)]--;A.dup++;if(!I.dups)return}
    A.ok.push(t)});
  return A}
function drawImp(){
  const I=S.imp,A=analyse(I),n=A.ok.length,ds=A.ok.map(t=>t.date).sort(),i=A.ok.filter(t=>t.kind==='in'),o=A.ok.filter(t=>t.kind==='out');
  const sel=(k,name,def,list)=>`<label>“${esc(name)}”<select id="${esc('m_'+k+'_'+low(name))}" data-i="${esc(k+':'+low(name))}">${opts(list,I.map[k][low(name)]??def)}</select></label>`;
  const act_=catList(),bk=banks().map(b=>[b.id,b.name]);let maps='';
  const sec=(k,title,def,list)=>{if(A.unk[k].size)maps+=`<h3>${title}</h3>${[...A.unk[k].values()].map(v=>sel(k,v,def,list)).join('')}`};
  sec('cat','Categories the app doesn’t have yet','new',[['new','Add as a new category'],...act_,...bk.filter(b=>b[0]!==mainBank().id).map(b=>['bank:'+b[0],'Bank: '+b[1]])]);
  sec('bank','Banks the app doesn’t know',mainBank().id,bk);sec('icat','Kinds of income the app doesn’t know','side',INCATS.map(c=>[c.id,c.name]));sec('who','Names the app doesn’t know',(me()||S.people[0]).id,peopleOpts());
  const notes=[A.carried&&`Rows without a date, given the date of the row above: ${A.carried}.`,A.nosub&&`Sub-categories the app doesn’t have, kept under their main category: ${A.nosub}.`,A.moved&&`Moves between banks, left out: ${A.moved}.`,A.ex&&`Example rows, left out: ${A.ex}.`].filter(Boolean);
  show('Check before importing',`<div><div class="big" style="font-size:44px">${n}</div><small>${n===1?'entry':'entries'} ready from ${esc(I.file)}${n?`, ${esc(nice(ds[0]))} to ${esc(nice(ds[n-1]))}`:''}</small></div>
  <div class="split"><div><span>Income</span>${M(sum(i))}</div><div><span>Spent</span>${M(sum(o))}</div></div>
  ${notes.length?`<p style="margin:0">${notes.join(' ')}</p>`:''}
  ${A.err.length?`<div><p class="err" style="margin-bottom:4px">${A.err.length} ${A.err.length===1?'row':'rows'} will be left out:</p>${A.err.slice(0,8).map(e=>`<small style="display:block">Row ${e[0]}: ${esc(e[1])}</small>`).join('')}${A.err.length>8?`<small>and ${A.err.length-8} more</small>`:''}</div>`:''}
  ${A.dup?`<label class="ck"><input type="checkbox" id="i_dups" data-i="dups" ${I.dups?'checked':''}>${A.dup} look the same as entries already in the app. Import them too</label>`:''}
  ${I.hasSlash?`<label>Dates such as 04/06 are written as<select id="i_order" data-i="order">${opts([['dmy','Day first (4 June)'],['mdy','Month first (April 6)']],I.order)}</select></label>`:''}
  ${I.noYear?`<label>Year for dates without one<select id="i_year" data-i="year">${opts([0,1,2,3].map(k=>String(+today().slice(0,4)-k)).map(y=>[y,y]),I.year)}</select></label>`:''}${maps}
  <label>What should these entries change?<select id="i_mode" data-i="mode">${opts([['hist','Yearly figures only'],['bank','Yearly figures and bank balances']],I.mode)}</select></label>
  <small>${I.mode==='hist'?'Best for most people. After this you type in what each bank holds today.':'Income is split by your current percentages and spending comes off each bank. Leave this off if you have already typed in what the banks hold, or that money counts twice.'}</small>
  ${ERR}<button class="pri" data-act="doimp" ${n?'':'disabled'}>Import ${n} ${n===1?'entry':'entries'}</button>`)}
async function doImport(btn){
  const I=S.imp,A=analyse(I),b=I.mode==='bank',ru=rule(),by=me()?.id||S.people[0].id,at=new Date().toISOString();btn.disabled=true;btn.textContent='Importing…';
  try{
    const names=[...new Set(A.ok.map(t=>t.newCat).filter(Boolean))],ids={};
    if(names.length){const add=names.map((k,i)=>({id:'c'+I.id+i,name:A.unk.cat.get(k)||'Other'}));add.forEach((c,i)=>ids[names[i]]=c.id);const s=await db.doc('settings/main').get(),old=s.data().cats,cats=[...old,...add.filter(c=>!old.some(o=>o.id===c.id))];await db.doc('settings/main').update({cats});put('set',{...S.set,cats})}
    const rows=A.ok.map((t,i)=>{const{date,newCat,one,...r}=t;return{...r,id:'i'+I.id+'_'+i,d:date,...(newCat?{cat:ids[newCat]}:{}),...(b?(t.kind==='out'?{split:{[t.bank]:-t.amt}}:{one,rule:ru,split:one?{[one]:t.amt}:split(t.amt,ru)}):{})}});
    for(let k=0;k*250<rows.length;k++)await db.doc(`history/imp-${I.id}-${pad(k)}`).set({rows:rows.slice(k*250,k*250+250),file:I.file,at,by});
    S.imp=null;S.dirty=false;render(true);
    show('Imported',`<p>${rows.length} entries are in. See them under Entries and Year.</p>${b?'':'<button class="pri" data-act="recon">Enter what ~we~ hold now</button>'}<small>Made a mistake? Remove this import in Settings and try again.</small><button data-act="close">Done</button>`)
  }catch(e){btn.disabled=false;btn.textContent='Try again';fail(wmsg(e))}}

/* ---------- actions ---------- */
const jump=f=>{S.f={q:'',who:S.tab==='year'?S.yw:'',bank:'',cat:'',m:S.ym||S.y||today().slice(0,4),miss:false,n:80,...f};S.tab='list';scrollTo(0,0);if($('dlg').open)close();render(true)};
const inPay=(p,a)=>{const id=val(p+'_acc');return place(id)?{acc:id,ch:{[id]:a}}:{acc:''}};
const redo=()=>{S.dirty=false;close();render(true)};
async function savePlan(id,d){const ref=id?db.doc('plans/'+id):S.ref??=db.collection('plans').doc();await ref.set(d);put('plans',[...S.plans.filter(p=>p.id!==ref.id),{...d,id:ref.id}]);dropDraft()}
const planDoc=id=>{const{id:_,...d}=S.plans.find(p=>p.id===id);return d};
async function rmPlan(id){await db.doc('plans/'+id).delete();put('plans',S.plans.filter(p=>p.id!==id));dropDraft()}
const link=async(b,kind,x,text)=>{b.disabled=true;const was=b.textContent;b.textContent='Making the link';try{const u=await cloud.invite(kind,x);S.link=text+'\n'+u;show('Your link is ready',`<p>${esc(x.for)} It works once, for one week.</p><p class="note" style="overflow-wrap:anywhere">${esc(u)}</p><a class="pri" href="https://wa.me/${x.phone||''}?text=${encodeURIComponent(S.link)}" target="_blank" rel="noopener">Send on WhatsApp</a><button data-act="copylink">Copy the link</button>`);return true}catch{toast('The link was not made. Check your connection and try again.')}finally{b.disabled=false;b.textContent=was}};
const pushState=()=>cloud.push.isOn().then(v=>{if(S.pushOn!==v){S.pushOn=v;if(S.tab==='news'||(S.tab==='set'&&S.sp==='phone'))render(true)}});
const newPerson=()=>{const p={name:'',phone:'',order:S.people.length+1},id='p'+Date.now().toString(36);return db.doc('people/'+id).set(p).then(()=>put('people',[...S.people.filter(x=>x.id!==id),{...p,id}]))};
const keepNames=()=>{const v=S.people.map(p=>[p.id,$('pn_'+p.id)?.value,$('pp_'+p.id)?.value]),c=val('s_cur');return()=>{for(const[i,n,h]of v){if($('pn_'+i)&&n!=null)$('pn_'+i).value=n;if($('pp_'+i)&&h!=null)$('pp_'+i).value=h}if($('s_cur')&&c)$('s_cur').value=c}};
const wizTpl=k=>setWrite(d=>{d.banks=SPLITS[k][1]()}).then(()=>render(true),x=>toast(wmsg(x)));
const act={
  begin:(e,b)=>go(b,async()=>{await db.doc('people/p1').set({name:'',phone:'',order:1,uid:S.uid,seen:new Date().toISOString()});await db.doc('settings/main').set(START())}),
  alone:async(e,b)=>{const back=keepNames();b.disabled=true;try{for(const p of S.people.filter(p=>!p.uid))if(!S.tx.some(t=>t.who===p.id)){await db.doc('people/'+p.id).delete();put('people',S.people.filter(x=>x.id!==p.id))}}catch(x){toast(wmsg(x))}render(true);back();if(many())toast('Someone has already joined, so this stays a family.')},
  addp:async(e,b)=>{if(e.v&&many())return;const back=keepNames();b.disabled=true;try{await newPerson()}catch(x){toast(wmsg(x))}render(true);back()},
  rmp:async(e,b)=>{const back=keepNames();if(!sure(b,'Tap again to remove'))return;b.disabled=true;try{await db.doc('people/'+e.id).delete();put('people',S.people.filter(p=>p.id!==e.id))}catch(x){toast(wmsg(x))}render(true);back()},
  invite:async(e,b)=>{if(e.v==='new')return link(b,'new',{for:'Send it to one person. They set up their own space, and can invite their family from there.'},'You are invited to use Trac€ to keep your own money records. Open this link to start:');
    try{await savePeople()}catch(x){return toast(typeof x==='string'?x:wmsg(x))}const p=S.people.find(p=>p.id===e.id);
    if(e.v==='join')return link(b,'join',{as:p.id,phone:p.phone,for:`Send it only to ${p.name}. It lets them into your family’s records.`},`${p.name}, open this link to join our family on Trac€:`);
    return link(b,'password',{user:p.uid,phone:p.phone,for:`Send it only to ${p.name}. It lets them choose a new password.`},`${p.name}, open this link to choose a new password for Trac€:`)},
  waits:()=>win('waits'),
  sendnow:(e,b)=>{if(!navigator.onLine)return fail('There is no connection yet.');b.disabled=true;b.textContent='Sending';cloud.again()},
  giveup:(e,b)=>{if(sure(b,'Tap again to remove it'))go(b,()=>cloud.giveUp(e.id))},
  copylink:async(e,b)=>{try{await navigator.clipboard.writeText(S.link);b.textContent='Copied'}catch{toast('Press and hold the link to copy it.')}},
  install:()=>cloud.install().then(()=>render(true)),
  pushon:async(e,b)=>{b.disabled=true;b.textContent='Turning on';try{await cloud.push.on();toast('Notifications are on')}catch(x){toast(typeof x==='string'?x:'Notifications were not turned on. Check your connection and try again.')}S.pushOn=await cloud.push.isOn();render(true)},
  pushoff:async(e,b)=>{b.disabled=true;await cloud.push.off().catch(()=>{});S.pushOn=await cloud.push.isOn();render(true)},
  pushtest:async(e,b)=>{b.disabled=true;try{const r=await cloud.push.test();toast(r.sent?'Sent. It should show in a moment.':'It could not be sent. Turn notifications off and on again.')}catch{toast('It could not be sent. Check your connection.')}b.disabled=false},
  newpw:async(e,b)=>{const p=$('s_pw').value;if(p.length<8)return toast('Use at least 8 characters.');b.disabled=true;try{await cloud.password(p);$('s_pw').value='';toast('Password changed')}catch(x){toast(x)}b.disabled=false},
  signout:(e,b)=>{const n=cloud.queue().length;if(sure(b,n?`${waitN()} not sent yet. Tap again to lose ${n===1?'it':'them'} and sign out`:'Tap again to sign out')){b.disabled=true;cloud.signOut()}},
  fullcopy:async(e,b)=>{b.disabled=true;try{await fullCopy();toast('Copy saved to your downloads')}catch(x){toast(typeof x==='string'?x:'The copy was not saved. Check your connection and try again.')}render(true)},
  scan:(e,b)=>scanNow(b),
  tipgo:e=>{const t=tipList().find(t=>t.key===e.id);for(const[a,v,id]of t?.go||[])act[a]({v,id})},tipnext:()=>{S.ti=(S.ti||0)+1;render(true)},
  tipok:e=>{localStorage[HID]=JSON.stringify({...tipsHid(),[e.id]:addDays(today(),14)});S.ti=0;render(true)},
  help:e=>{S.hb={tab:S.tab,sp:S.sp,pv:S.pv};S.hq='';S.hg=TRACE.TOPIC[e.v]||'about';S.tab='set';S.sp='help';S.dirty=false;scrollTo(0,0);render(true)},
  /* From an answer to the page or window it is about. Back in the list of settings pages works as usual. */
  helpgo:e=>{let[k,v]=e.v.split(':');if(v==='chat'&&!chatOn())[k,v]=['set','people'];if($('dlg').open)close();S.hb=null;S.dirty=false;
    if(k==='set')return act.sect({v});if(k==='act'){if(!/^(news|recon)$/.test(v)){S.sp='';act.tab({v:'home'})}return act[v]({})}
    if(v==='need')return act.need();if(k==='plans')S.pv=v;if(k==='year')S.plan=v;act.tab({v:k})},
  wizhelp:()=>{S.hq='';S.hg='start';win('help')},
  hback:()=>{Object.assign(S,S.hb);S.hb=null;scrollTo(0,0);render(true)},
  copynum:async(e,b)=>{try{await navigator.clipboard.writeText(FAMILY.support.number);b.textContent='Copied'}catch{toast('Press and hold the number to copy it.')}},
  give:()=>win('give'),
  dogive:(e,b)=>{const a=amtOf('x_amt'),o=S.own;if(!(a>0))return fail('Enter the amount.');if(!o.rc.length)return fail('Add a screenshot or photo that shows the payment.');
    go(b,async()=>{let r;try{r=await cloud.support({name:val('x_name'),amt:a,cur:S.set.currency,way:val('x_way'),note:val('x_note'),rc:o.rc.slice(0,3)})}catch{throw'It was not sent. Check your connection and try again.'}if(r.problem)throw r.problem;close();render(true);toast('Delivered. Thank you for keeping Trac€ going!')})},
  thank:async(e,b)=>{const t=val('ty_'+e.id);if(!t)return toast('Write a few words first.');b.disabled=true;try{const r=await cloud.thank(e.id,t,me()?.name||'');if(r.problem)throw r.problem;S.dirty=false;render(true);toast('Your thank-you is on its way')}catch(x){b.disabled=false;toast(typeof x==='string'?x:'It was not sent. Check your connection and try again.')}},
  leave:()=>win('leave'),
  doleave:(e,b)=>{if(!val('x_pw'))return fail('Type your password.');if(!$('x_ok').checked)return fail('Tick the box to confirm.');if(!sure(b,'Tap again to remove it for good'))return;go(b,async()=>{await cloud.leave($('x_pw').value,!!e.v);S.form=S.dl=S.did=null;$('dlg').close()})},
  own:e=>win('own',e.id),owned:e=>win('ownEd',e.id||'',e.v||''),
  saveown:(e,b)=>go(b,async()=>{const id=e.id;await saveOwn(id);if(!id){S.tab='plans';S.pv='own'}close();render(true);toast('Saved')}),
  rmown:(e,b)=>{if(sure(b,'Tap again to delete for good'))go(b,async()=>{await rmPlan(e.id);close();toast('Deleted')})},
  ownend:(e,b)=>go(b,async()=>{const d=planDoc(e.id);if(d.closed)delete d.closed;else d.closed=true;await savePlan(e.id,d);close();toast(d.closed?'Moved to the end of the list':'Back in the list')}),
  shareown:(e,b)=>{b.disabled=true;b.textContent='Getting the receipt';const p=S.plans.find(p=>p.id===e.id);shareOwn(p).catch(()=>toast('The receipt could not be sent. Check your connection and try again.')).finally(()=>{b.disabled=false;b.textContent='Send the details and receipt'})},
  news:()=>{S.newFrom=me()?.seen||'';S.nn=30;S.sp='';S.dirty=false;S.tab='news';markSeen();pushState();if($('dlg').open)close();scrollTo(0,0);render(true)},morenews:()=>{S.nn+=50;render(true)},
  goto:e=>{const i=e.v.indexOf(':'),k=e.v.slice(0,i),v=e.v.slice(i+1);if(k==='bank'&&isSpot(v))return win('acc',v.slice(2));if(k==='bank'||k==='pocket'||k==='want')return win(k,v);if(k==='tab')return act.tab({v});if(k==='sect')return act.sect({v});const a=about(e.v);if(!a)return toast('It is not there any more.');a.open();if(e.t)$('dlg').querySelector('.talk')?.scrollIntoView({block:'center'})},
  talk:(e,b)=>talking(b,async(on,el)=>{const i=el.querySelector('#tk'),text=i.value.trim();if(!text)return i.focus();const pk=el.querySelector('#tkp')?.checked&&pocketOf(on);await keep('talk',newId('c'),{on,by:myId(),at:now(),text,...(pk&&{pk:pk.id})});i.value='';const a=about(on,reader());if(pk)cloud.pocketTell(pk.id,`${person(myId())} on ${a?.name}: “${text}”`);tellAll(`${person(myId())} on ${a?.name||'an entry'}: “${text}”`)}),
  chat:openChat,chatx:()=>$('chat').close(),chatend:()=>drawChat(true),
  chatsend:async(e,b)=>{const i=$('chi'),m=$('cherr'),text=i.value.trim();if(b.disabled)return;if(!text)return i.focus();b.disabled=true;m.hidden=true;try{await keep('chat',newId('m'),{by:myId(),at:now(),text});if(i.value.trim()===text)i.value='';tellAll(`💬 ${person(myId())}: ${text}`);drawChat(true)}catch(x){m.hidden=false;m.textContent='This was not sent. Check your connection and try again.'}b.disabled=false;i.focus()},
  unchat:async(e,b)=>{if(!sure(b,'Tap again to delete'))return;b.disabled=true;$('cherr').hidden=true;try{await drop('chat',e.id)}catch(x){$('cherr').hidden=false;$('cherr').textContent='This was not deleted. Check your connection and try again.'}drawChat()},
  faces:e=>{S.rx=S.rx===e.id?'':e.id;drawChat();const m=chatMsg(e.id),p=m?.nextElementSibling;if(p?.classList.contains('fpick'))p.scrollIntoView({block:'nearest'});m?.scrollIntoView({block:'nearest'})},
  face:async e=>{const c=S.chat.find(c=>c.id===e.id),k='r_'+myId();if(!c||facing.has(e.id))return;const f=faceOf(c,myId())===e.v?'':e.v,m=$('cherr');facing.add(c.id);S.rx='';m.hidden=true;
    const show=v=>{put('chat',S.chat.map(x=>x.id===c.id?{...x,[k]:v}:x));drawChat()};show(f);
    try{await db.doc('chat/'+c.id).update({[k]:f});if(f&&c.by!==myId()&&!FACED.has(c.id)){FACED.add(c.id);tellAll(`💬 ${person(myId())} reacted ${f} to “${short(c.text)}”`)}}catch(x){show(c[k]||'');m.hidden=false;m.textContent='Your reaction was not saved. Check your connection and try again.'}facing.delete(c.id)},
  chatmore:async(e,b)=>{b.disabled=true;$('cherr').hidden=true;try{await cloud.earlier()}catch{$('cherr').hidden=false;$('cherr').textContent='The earlier messages can’t be reached. Check your connection and try again.'}drawChat()},
  untalk:(e,b)=>{if(sure(b,'Tap again to delete'))talking(b,()=>drop('talk',e.id))},
  like:(e,b)=>talking(b,async on=>{const id='like_'+on+'_'+myId();if(S.talk.some(c=>c.id===id))return drop('talk',id);await keep('talk',id,{on,by:myId(),at:now(),like:true});tellAll(`${person(myId())} likes ${about(on,reader())?.name||'an entry'}`)}),
  lock:e=>win('lock',e.id),asklock:e=>win('asklock',e.id),
  savelock:(e,b)=>{const a=amtOf('x_amt'),f=floor(e.id),n=bank(e.id).name;if(!(a>=0))return fail('Enter the amount, or 0 for no lock.');if(a===f)return close();
    go(b,async()=>{if(a<f){await sendAsk('lower',e.id,a,'');close();return toast(`${names(joined())} has to agree first. The lock stays until then.`)}await keep('locks',e.id,{amt:a,by:myId(),at:now()});tellAll(`${person(myId())} locked ${money(a)} in ${n}. Using it needs a yes from both of you.`);close();toast(`${money(a)} is locked in ${n}`)})},
  doask:(e,b)=>{const H=outside(e.id),a=amtOf('x_amt'),t=H.length?holds(e.id):Math.min(floor(e.id),balances()[e.id]||0);if(!(a>0))return fail('Enter the amount.');if(a>t)return fail(`Only ${money(Math.max(0,t))}${H.length?'':' of locked money'} is there.`);go(b,async()=>{await sendAsk('use',e.id,a,val('x_why'));close();toast('Request sent to '+names(H.length?H:joined()))})},
  askfor:async(e,b)=>{b.disabled=true;try{await sendAsk('use',e.id,+e.amt,val('f_desc')||val('x_why')||val('x_name')||'');b.textContent=`Asked. Save this again when ${names(askees({kind:'use',bank:e.id,by:myId()}))} agrees.`}catch(x){b.disabled=false;b.textContent=typeof x==='string'?x:wmsg(x)}},
  ans:async(e,b)=>{const a=S.asks.find(a=>a.id===e.id);if(!a||a.ans||a.closed||!mayAnswer(a))return render(true);b.disabled=true;try{const mv=a.kind==='move'&&e.v==='yes';if(mv)await moveAsked(a);await change('asks',a.id,{ans:e.v,ansBy:myId(),ansAt:now()});if(!mv)tellAll(`${person(myId())} said ${e.v} to ${person(a.by)}, who ${askText(a)}.`);toast(mv?'Moved':e.v==='yes'?'Allowed':'You said no')}catch(x){b.disabled=false;toast(typeof x==='string'?x:wmsg(x))}render(true)},
  askend:async(e,b)=>{b.disabled=true;try{await change('asks',e.id,{closed:true});if($('dlg').open)close();toast('Cancelled')}catch(x){b.disabled=false;toast(wmsg(x))}render(true)},
  dayv:e=>win('day',e.id),dayed:e=>win('dayEd',e.id||''),daysall:()=>win('days'),
  dayline:()=>{$('dls2').insertAdjacentHTML('beforeend',dayLine());$('dls2').lastElementChild.querySelector('input').focus()},
  dayrec:e=>{const i=S.days.find(d=>d.id===e.id)?.items.find(i=>i.id===e.v);if(i)form({desc:i.what,amt:i.amt?String(i.amt/100):'',dp:e.id+':'+i.id})},
  saveday:(e,b)=>{const items=dayRead(),old=S.days.find(d=>d.id===e.id),date=old?.date||val('x_date');if(!date)return fail('Choose the day.');if(!old&&date<today())return fail('Choose today or a later day.');if(!items.length)return fail('Add at least one thing you expect to spend on.');if(items.some(i=>!(i.amt>=0)))return fail('Enter each amount as a number.');if(items.some(i=>!i.what))return fail('Say what each amount is for.');const id=e.id||dayId(date,myId());if(!old&&S.days.some(d=>d.id===id))return fail('You already have a plan for that day. Open it to change it.');
    go(b,async()=>{await keep('days',id,{date,by:myId(),at:old?.at||now(),upd:now(),items,note:val('x_note')});tellAll(`${person(myId())} ${old?'changed the plan':'plans'} to spend ${money(sum(items))} ${dayOn(date)}: ${items.map(i=>i.what).join(', ')}.`);close();toast('Plan saved')})},
  rmday:(e,b)=>{if(!sure(b))return;go(b,async()=>{await drop('days',e.id);await dropTalk('day:'+e.id);close();toast('Deleted')})},
  pocket:e=>win('pocket',e.id),pocketed:e=>win('pocketEd',e.id||''),pgive:e=>win('pgive',e.id),pback:e=>win('pback',e.id),pbuy:e=>win('pbuy',e.id),want:e=>win('want',e.id),pentries:e=>jump({who:'k:'+e.id,m:''}),
  savepocket:(e,b)=>{const name=val('x_name'),d={name,phone:val('x_tel').replace(/\D/g,''),bank:$('x_bank')?val('x_bank'):e.id?pocket(e.id).bank:mainBank().id,cats:[...document.querySelectorAll('[data-pc]')].filter(c=>c.checked).map(c=>c.dataset.pc),own:$('x_own').checked,tell:val('x_tell')};
    if(!name)return fail('Type their name.');if([...pockets(),...S.people].some(p=>p.id!==e.id&&low(p.name)===low(name)))return fail('Someone with this name is already in the app.');
    go(b,async()=>{const id=e.id||newId('k');if(e.id)await change('pockets',id,d);else await keep('pockets',id,{...d,by:myId(),at:now()});render(true);win('pocket',id);toast('Saved')})},
  dopgive:(e,b)=>{const a=amtOf('x_amt'),p=pocket(e.id);if(!(a>0))return fail('Enter the amount.');let d;try{d=pocketGive(p,a)}catch(m){return fail(m)}go(b,async()=>{await addTx(d);pocketTold(p,`${person(myId())} gave you ${money(a)}.`);render(true);win('pocket',p.id);toast('Saved')})},
  dopback:(e,b)=>{const a=amtOf('x_amt'),p=pocket(e.id),h=kBal(e.id),to=val('x_to'),k=pocketBank(p);if(!(a>0))return fail('Enter the amount.');if(a>h)return fail(`${p.name} has only ${money(h)}.`);
    go(b,async()=>{const m=pocketMove(p,-a);await addTx({kind:'pocket',back:true,p:p.id,date:today(),amt:a,bank:k,desc:'From '+pocketName(p.id),acc:to,split:{[k]:a,...m.split},ch:{[to]:a,...m.ch}});pocketTold(p,`${person(myId())} took back ${money(a)}.`);render(true);win('pocket',p.id);toast('Saved')})},
  dopbuy:(e,b)=>{const a=amtOf('x_amt'),p=pocket(e.id),h=Math.max(0,kBal(e.id)),x=val('x_what');if(!(a>0))return fail('Enter the amount.');if(!x)return fail('Say what it was.');if(!val('x_cat'))return fail('Choose a category.');if(!val('x_date'))return fail('Choose the date.');if(a>h&&p.own===false)return fail(`${p.name} has only ${money(h)}.`);
    go(b,async()=>{await addTx({kind:'out',p:p.id,who:'k:'+p.id,date:val('x_date'),amt:a,desc:x,place:'',bank:pocketBank(p),cat:val('x_cat'),plan:'',occ:'',acc:'k_'+p.id,...pocketMove(p,-a),...(a>h&&{own:a-h})});render(true);win('pocket',p.id);toast('Saved')})},
  /* Both parents may answer at the same moment. The answer is read again first, and the money is saved under the request's own id, so it can't be given twice. */
  wantyes:(e,b)=>{const w=S.wants.find(w=>w.id===e.id),p=pocket(w.p),a=amtOf('x_amt'),note=val('x_say');if(!(a>0))return fail('Enter the amount, or say no.');let d;try{d=pocketGive(p,a)}catch(m){return fail(m)}
    go(b,async()=>{await stillOpen(e.id);S.ref=db.collection('tx').doc('w'+e.id);await addTx({...d,want:e.id});await change('wants',e.id,{ans:a<w.amt?'part':'yes',got:a,note,ansBy:myId(),ansAt:now()});pocketTold(p,`${person(myId())} ${a<w.amt?`gave you ${money(a)} of the ${money(w.amt)} you asked for`:`gave you ${money(a)}`}${w.why?` for ${w.why}`:''}.${note?` “${note}”`:''}`);close();render(true);toast('Given to '+p.name)})},
  wantno:(e,b)=>{const w=S.wants.find(w=>w.id===e.id),note=val('x_say');go(b,async()=>{await stillOpen(e.id);await change('wants',e.id,{ans:'no',got:0,note,ansBy:myId(),ansAt:now()});cloud.pocketTell(w.p,`${person(myId())} said no to ${money(w.amt)}${w.why?` for ${w.why}`:''}.${note?` “${note}”`:''}`);close();render(true);toast('You said no')})},
  pcount:(e,b)=>{const w=S.wants.find(w=>w.id===e.id),p=pocket(w.p),x=countOff(w);if(b.disabled)return;go(b,async()=>{await addTx({count:true,p:p.id,who:'k:'+p.id,date:today(),bank:pocketBank(p),...pocketMove(p,x),...(x<0?{kind:'out',amt:-x,cat:cat('unexp')?.id||'other',desc:'Missing cash'}:{kind:'count',amt:0,desc:'Money counted'})});await change('wants',w.id,{done:true});win('pocket',p.id)})},
  pcountno:(e,b)=>go(b,async()=>{const w=S.wants.find(w=>w.id===e.id);await change('wants',w.id,{done:true});win('pocket',w.p)}),
  ptxcat:(e,b)=>go(b,async()=>{await setTx(e.id,{...raw(e.id),cat:val('x_cat')});close();toast('Saved')}),
  pinvite:async(e,b)=>{const p=pocket(e.id);await link(b,e.v,{pocket:p.id,phone:p.phone,for:`Send it only to ${p.name}. It ${e.v==='pocket'?'lets them into their pocket and nothing else':'lets them choose a new password'}.`},`${p.name}, open this link to ${e.v==='pocket'?'see your money on Trac€':'choose a new password for Trac€'}:`)},
  pocketoff:(e,b)=>{const p=pocket(e.id);if(!sure(b,'Tap again to confirm'))return;go(b,async()=>{try{await cloud.pocketEnd(p.id)}catch(x){throw typeof x==='string'?x:'Access was not switched off. Check your connection and try again.'}const{joined:_,...r}=pocket(p.id);put('pockets',S.pockets.map(x=>x.id===p.id?r:x));win('pocket',p.id);toast(p.joined?`${p.name} can’t sign in any more`:'Links that were not used no longer work')})},
  pocketend:(e,b)=>{const p=pocket(e.id),h=kBal(e.id);if(h)return fail(h>0?`${p.name} still has ${money(h)}. Take it back first.`:`Pay back the ${money(-h)} first.`);if(!sure(b,'Tap again to close it'))return;go(b,async()=>{try{await cloud.pocketEnd(p.id)}catch{throw'The pocket was not closed. Check your connection and try again.'}await change('pockets',p.id,{closed:true});close();toast('Closed. Its history stays.')})},
  pocketopen:(e,b)=>go(b,async()=>{await change('pockets',e.id,{closed:false});win('pocket',e.id)}),
  addfam:()=>win('addfam'),
  dofam:(e,b)=>{const name=val('x_name'),phone=val('x_tel').replace(/\D/g,'');if(!name)return fail('Type their name.');if(S.people.some(p=>low(p.name)===low(name)))return fail('Someone with this name is already on the list.');
    go(b,async()=>{const id=newId('p');await keep('people',id,{name,phone,order:S.people.length+1});S.tab='set';S.sp='people';S.dirty=false;render(true);if(!await act.invite({v:'join',id},b))close()})},
  theme:e=>{THEME.set(e.v);render(true)},
  sect:e=>{if($('dlg').open)close();S.sp=e.v;S.tab='set';S.hb=null;if(e.v==='help')S.hq='';if(e.v==='phone')pushState();S.dirty=false;scrollTo(0,0);if(e.v==='reset'){S.baks=null;S.ops=null;loadCopies()}render(true)},
  reset:e=>{S.ops=null;win('reset',e.v)},doreset:(e,b)=>{if(!pending(e.v)&&!sure(b,'Tap again to clear'))return;go(b,()=>doReset(e.v,b))},
  unreset:(e,b)=>{if(!pending(e.id)&&!sure(b,'Tap again to bring it back'))return;go(b,()=>bringBack(e.id,b))},
  rmcopy:(e,b)=>{if(!sure(b,'Tap again to delete for good'))return;go(b,async()=>{await dropCopy(e.id);await loadCopies();toast('Copy deleted')})},
  undo:async(e,b)=>{b.disabled=true;await loadCopies();const c=S.baks[0];b.disabled=false;if(!c)return toast(S.baks.err?'The copy can’t be reached. Check your connection.':'There is no copy to bring back.');if(!sure(b,'Tap again to bring everything back'))return;go(b,()=>bringBack(c.id,b))},
  wnext:(e,b)=>wizGo(b,S.set.guide?STEPS[STEPS.findIndex(s=>s[0]===S.set.setup)+1]?.[0]:''),wback:(e,b)=>wizGo(b,STEPS[STEPS.findIndex(s=>s[0]===S.set.setup)-1][0]),
  bill:e=>{const[name,c,every='month']=BILLS[+e.v];win('plan','rec','',{name,cat:cat(c)?.id||'other',bank:mainBank().id,every,first:addDays(today(),1)})},addsub:e=>win('catEd','',e.id),
  tab:e=>{if(S.tab==='news')markSeen();if(S.tab!==e.v||e.v==='set')S.dirty=false;S.sp='';if(S.pv==='need')S.pv='cal';S.tab=e.v;scrollTo(0,0);render(true)},
  add:()=>form({}),income:()=>form({kind:'in'}),pay:e=>{const o=bank(e.id).inv?sum(invoices(e.id),i=>i.amt-i.paid):0;const v=envOf(e.id);form({...(v&&pbal()[v.id]>0&&{acc:v.id}),bank:e.id,desc:bank(e.id).main?'':bank(e.id).name,amt:o>0?String(o/100):''})},
  close,open:e=>open(e.id),bank:e=>win('bank',e.id),cover:e=>win('cover',e.id),kind:e=>{readForm();const f=S.form;if(f.kind!==e.v&&!f.id){f.acc=accDef(e.v==='out');Object.assign(f,feeDef(f.acc),{chg:'',free:''})}if(f.kind!==e.v){f.plan='';f.occ='';f.more=false}f.kind=e.v;drawForm();if(S.did)note()},resume:e=>resume(e.id),discard:(e,b)=>{if(!sure(b,'Tap again to discard it'))return;dropDraft(e.id);render(true)},sharetx:(e,b)=>shareTx(e.id,b),save:(e,b)=>save(b),
  rmrc:e=>{holder().rc.splice(+e.v,1);thumbs();note()},
  conv:e=>{const t=all().find(t=>t.id===e.id);form({...fromTx(t),kind:e.v})},
  del:(e,b)=>{if(!sure(b,'Tap again to delete for good'))return;const id=e.id||S.form.id,t=all().find(t=>t.id===id);go(b,async()=>{if(t.hist){await histWrite(id,()=>[]);await dropTalk('tx:'+id)}else await rmTx([...(t.kind==='debt'?all().filter(p=>p.kind==='pay'&&p.debtId===id).map(p=>p.id):[]),...repaidTx(id),id]);close();toast('Deleted')})},
  more:()=>{S.f.n+=120;$('rows').innerHTML=rows()},
  per:e=>{S.per=e.v;render(true)},mv:e=>{S.mv=e.v;render(true)},movepick:()=>banks().length>1&&places().length>1?win('movepick'):act[places().length>1?'xfer':'shift']({}),plan2:e=>{S.plan=e.v;S.dirty=false;render(true)},ym:e=>{S.ym=S.ym===e.v?'':e.v;render(true)},
  need:()=>{S.pv='need';S.tab='plans';scrollTo(0,0);render(true)},nd:e=>{S.nd=e.v;render(true)},
  pv:e=>{S.pv=e.v;S.tab='plans';scrollTo(0,0);render(true)},pcal:()=>{S.pv='cal';S.ct='pledge';scrollTo(0,0);render(true)},
  cm:e=>{const[y,m]=S.cm.split('-').map(Number),d=new Date(y,m-1+ +e.v,1);S.cm=iso(d).slice(0,7);S.cd='';render(true)},day:e=>{S.cd=S.cd===e.v?'':e.v;render(true)},
  cat:e=>jump({cat:e.id,m:e.v||S.ym||S.y}),fbank:e=>jump({bank:e.id}),catd:e=>win('catd',e.id,e.v),
  ev:e=>{const p=S.plans.find(p=>p.id===e.id),a=+e.amt||0;if(e.v==='rec')form({plan:p.id,occ:e.d,...(place(p.acc)&&{acc:place(p.acc).id,ty:'x',feev:'0',feet:'$'}),desc:p.name,bank:bank(p.bank).id,cat:cat(p.cat)?.id||'',amt:String(p.amt/100)});
    else if(e.v==='pledge')form({plan:p.id,desc:p.name,bank:bank(p.bank).id,cat:cat('church')?.id||'',amt:String((a||pledgeList(p).find(x=>x.left)?.left||0)/100||'')});
    else if(e.v==='inc')form({kind:'in',plan:p.id,occ:e.d,desc:p.name,who:p.who||myId(),icat:p.icat||'work',amt:String(incLeft(p,e.d)/100)});
    else if(e.v==='debt')win('payDebt',e.id,a);else win(e.v,e.id)},
  tick:(e,b)=>{const f=S.form;if(!f.occ||!f.plan)return close();go(b,async()=>{const d=planDoc(f.plan);await savePlan(f.plan,{...d,done:{...d.done,[f.occ]:true}});const inc=f.kind==='in';close();toast(inc?'Taken off':'Ticked off')})},
  plan:e=>win('plan',e.v,e.id||''),pledge:e=>win('pledge',e.id),goal:e=>win('goal',e.id),
  sug:e=>{const s=suggest()[+e.v],t=today();let d=t.slice(0,8)+pad(Math.min(s.day,28));if(d<t)d=step(d,1,'month');const end=s.day>=28;win('plan','rec','',{...s,every:end?'end':'month',first:end?step(t,0,'end'):d})},
  saveplan:(e,b)=>{const[type,id]=S.dl[1],old=id?planDoc(id):{},a=amtOf('x_amt'),name=val('x_name');if(!name)return fail('Give it a name.');if(!(a>0))return fail('Enter the amount.');
    let d={...old,type,name,amt:a,bank:val('x_bank')};try{if(type==='rec'){d={...d,every:val('x_every'),first:val('x_first'),until:val('x_until'),cat:hasCat(d.bank)?val('x_cat'):''};if(!d.first)throw'Choose the next date it is due.';if(hasCat(d.bank)&&!d.cat)throw'Choose a category.';
        /* A new rhythm starts from the next date that is not paid yet. */
        if(id&&old.every!==d.every&&old.first===d.first){const pd=new Set(planPaid(id).map(t=>t.occ));d.first=occ(old,old.first,addDays(today(),800)).find(x=>!pd.has(x)&&!old.done?.[x])||d.first}if(d.every==='end')d.first=step(d.first,0,'end')}
      if(type==='inc'){delete d.bank;Object.assign(d,{every:val('x_every'),first:val('x_first'),who:val('x_who')||myId(),icat:val('x_icat')});d.until=d.every==='once'?'':val('x_until');if(!d.first)throw'Choose the date you expect it.';
        if(id&&d.every!=='once'&&old.every!==d.every&&old.first===d.first)d.first=incNext({...old,id})||d.first;if(d.every==='end')d.first=step(d.first,0,'end')}
      if(type==='pledge'){const raw_=val('x_first');d={...d,...readPlan()};d.pre=d.plan==='rep'?0:amtOf('x_pre')||0;if(d.plan!=='rep')delete d.skip;
        /* When a repeating pledge changes, dates already given for stay settled. */
        if(d.plan==='rep'&&old.plan==='rep'){const o={...old,id},paid=sum(planPaid(id));if(raw_!==old.first)d.skip=sum(planPaid(id).filter(t=>t.date<d.first));else if(old.amt!==a||old.every!==d.every){const nx=pledgeList(o).find(x=>x.left);if(nx){d.first=d.every==='end'?step(nx.date,0,'end'):nx.date;d.skip=paid-(nx.amt-nx.left)}}}}if(type==='goal'){d.place=val('x_place');d.due=val('x_due');if(!d.due)throw'Choose the date.'}}catch(m){return fail(m)}
    go(b,async()=>{await savePlan(id,d);close();toast('Saved')})},
  rmplan:(e,b)=>{if(balances()['g:'+e.id]>0)return fail('This goal still holds money. Return it to a bank first.');if(!sure(b,'Tap again to delete'))return;go(b,async()=>{await db.doc('plans/'+e.id).delete();put('plans',S.plans.filter(p=>p.id!==e.id));await dropTalk('plan:'+e.id);close();toast('Deleted')})},
  goalput:(e,b)=>{const a=amtOf('x_amt'),f=val('x_bank'),B=balances();if(!(a>0))return fail('Enter the amount.');if(a>(B[f]||0))return fail(`${bank(f).name} has only ${money(B[f])}. Choose another bank or a smaller amount.`);go(b,async()=>saved(await addTx({kind:'goal',goal:e.id,date:today(),amt:a,bank:f,desc:'To goal: '+S.plans.find(g=>g.id===e.id).name,split:{[f]:-a,['g:'+e.id]:a}})))},
  goalback:(e,b)=>{if(!sure(b))return;const g=S.plans.find(g=>g.id===e.id),a=balances()['g:'+e.id],t=bank(g.bank).id;go(b,async()=>{await addTx({kind:'goal',back:true,goal:e.id,date:today(),amt:a,bank:t,desc:'Back from goal: '+g.name,split:{[t]:a,['g:'+e.id]:-a}});close();toast('Returned to '+bank(t).name)})},
  goalbuy:e=>{const g=S.plans.find(g=>g.id===e.id);form({bank:'g:'+e.id,desc:g.name,place:g.place||'',keep:true,amt:String(balances()['g:'+e.id]/100)})},
  goalend:(e,b)=>{if(balances()['g:'+e.id]>0)return fail('This goal still holds money. Spend it or return it first.');if(!sure(b))return;go(b,async()=>{await savePlan(e.id,{...planDoc(e.id),closed:true});close()})},
  newdebt:e=>win('debtEd',e.v,''),eddebt:e=>win('debtEd',e.v,e.id),debt:e=>win('debt',e.id),paydebt:e=>win('payDebt',e.id),
  acc:e=>envBank(e.id)?win('bank',envBank(e.id)):win('acc',e.id),acced:e=>e.id&&envBank(e.id)?win('bank',envBank(e.id)):win('accEd',e.id||''),xfer:e=>win('xfer',e.id||''),count:()=>win('count'),
  saveacc:(e,b)=>{const id=e.id||'a'+Date.now().toString(36),type=val('x_type'),name=val('x_name'),nc=type!=='cash',mon=nc?amtOf('x_mon')||0:0;if(!name)return fail('Give it a name.');if(places().some(a=>a.id!==e.id&&low(a.name)===low(name)))return fail('That name is already there.');const c={};let tax;if(nc){for(const[ty]of PAY){const[k,u]=RATE[ty],v=val('x_r'+ty).replace(',','.');c[k]=v;c[u]=val('x_u'+ty);if(v&&!(+v>=0&&+v<(c[u]==='%'?100:1e6)))return fail('Enter each charge as a number.')}try{tax=readImtt()}catch(m){return fail(m)}}if(mon&&!val('x_first'))return fail('Choose the date of the monthly fee.');
    const W=[...document.querySelectorAll('[data-bw]')],who=W.length?W.filter(c=>c.checked).map(c=>c.dataset.bw):place(e.id)?.who||[];
    go(b,async()=>{const d={id,type,name,...c,...(who.length&&{who})};await setWrite(s=>{if(nc)s.imtt=tax;s.places??=rawPlaces().map(a=>({...a}));const i=s.places.findIndex(a=>a.id===id);if(i<0)s.places.push(d);else s.places[i]=d;if(nc&&!s.cats.some(c=>c.id==='fees'))s.cats.push({id:'fees',name:'Bank and transfer charges'})});
      const old=accFee(id),ev=val('x_every');let first=val('x_first');if(mon){if(ev==='end')first=step(first,0,'end');await savePlan('fee-'+id,{...(old?planDoc('fee-'+id):{}),type:'rec',name:name+' monthly fee',amt:mon,bank:mainBank().id,cat:'fees',every:ev,first,until:'',acc:id})}else if(old)await rmPlan('fee-'+id);
      redo();toast('Saved everywhere')})},
  accrm:e=>win('accRm',e.id),imtt:()=>win('imtt'),saveimtt:(e,b)=>{let v;try{v=readImtt()}catch(m){return fail(m)}go(b,async()=>{await setWrite(s=>{s.imtt=v});redo();toast('Saved everywhere')})},
  nofee:()=>win('nofee'),savenofee:(e,b)=>{const v=val('x_nofee').replace(',','.')||'0',wd=$('x_nowd').checked;if(!(+v>=0))return fail('Enter an amount, or 0 to turn it off.');go(b,async()=>{await setWrite(s=>{s.nofee=v;s.nofeewd=wd});redo();toast('Saved everywhere')})},
  rmacc:(e,b)=>{const H=outside('p:'+e.id);if(H.length)return fail(`Only ${names(H)} can remove this place.`);if(!sure(b))return;const to=val('x_to2');go(b,async()=>{await setWrite(s=>{s.places??=rawPlaces().map(a=>({...a}));Object.assign(s.places.find(a=>a.id===e.id),{off:true,to})});if(accFee(e.id))await rmPlan('fee-'+e.id);redo();toast('Removed. Its money is now in '+place(to).name)})},
  doxfer:(e,b)=>{const a=amtOf('x_amt'),f=val('x_acc'),to=val('x_to');if(!(a>0))return fail('Enter the amount.');if(f===to)return fail('Choose two different places.');if(!val('x_date'))return fail('Choose the date.');let p,s={};
    try{p=readPay('x',a);if(!p.acc)p.ch={};if(p.fee)s=spend(mainBank().id,0,p.fee)}catch(m){return fail(m)}
    const d={kind:'xfer',date:val('x_date'),amt:a,bank:mainBank().id,desc:`${place(f)?.name||'Not sorted'} to ${place(to).name}`,to,...p,ch:{...p.ch,[to]:a},...s,...(val('x_why')&&{note:val('x_why')})},H=f?outside('p:'+f):[];
    if(H.length)return go(b,async()=>{await sendAsk('move','p:'+f,a,val('x_why'),{to:'p:'+to,tx:guard(d,'',true)});dropDraft();close();toast('Request sent to '+names(H))});
    go(b,async()=>saved(await addTx(d)))},
  docount:(e,b)=>{const r=nRead(),P=pbal(),ch={},v=Object.values(r);if(v.some(isNaN))return fail('Enter a number for every place.');if(v.some(x=>x<0))return fail('A place can’t hold less than zero.');for(const k in r)if(r[k]!==(P[k]||0))ch[k]=r[k]-(P[k]||0);
    const d=total(r)-total(balances())+inPockets(),h=d?val('x_diff'):'',mb=mainBank().id;if(!Object.keys(ch).length&&!h)return close();if(h==='lost'&&-d>balances()[mb])return fail(`${bank(mb).name} has only ${money(balances()[mb])}, so it can’t cover this. Leave the difference as not sorted.`);
    /* The income form opens with the count kept beside it, and both are saved together. Closing it saves neither. */
    if(h==='income'){const up=Object.entries(ch).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1])[0];return form({kind:'in',amt:String(d/100),cnt:r,cid:newId('c'),...(up&&{acc:up[0]})})}
    go(b,async()=>{await addTx({date:today(),count:true,ch,desc:h==='lost'?'Missing cash':'Money counted',...(h==='lost'?{kind:'out',amt:-d,bank:mb,cat:'unexp',split:{[mb]:d}}:{kind:'count',amt:0,...(h==='extra'&&{split:{[mb]:d}})})});close();toast('Count saved')})},
  settle:(e,b)=>{if(!sure(b))return;go(b,async()=>{const d=raw(e.id);await setTx(e.id,{...d,debt:{...d.debt,closed:true}});close();toast('Settled')})},
  savedebt:(e,b)=>{
    const dir=e.v,id=e.id,old=id?all().find(t=>t.id===id):null,a=amtOf('x_amt'),who=val('x_who'),bk=val('x_bank'),it=val('x_itype');
    if(!who)return fail('Type the name.');if(!(a>0))return fail('Enter the amount.');if(it&&!(+val('x_int')>=0&&val('x_int')))return fail('Enter the interest.');if(!val('x_date'))return fail('Choose the date.');
    let d,sp={},same=old&&old.amt===a&&(old.bank||'')===bk&&(!bk||((old.acc||'')===val('x_acc')&&(old.fee||0)===feeIn('x',a)));
    try{d={dir,who,itype:it,int:it?+val('x_int'):0,pre:amtOf('x_pre')||0,...readPlan()};if(old?.loan&&!same&&repaid(id).length)throw'Part of this was already put back into the other bank, so the amount and bank can’t change.';
      if(same){const r=raw(id);for(const k of['split','loan','acc','fee','ch','feeBank','fsplit'])if(r[k]!=null)sp[k]=r[k];Object.assign(sp,payMeta('x',a))}else if(bk&&dir==='owe')sp={split:{[bk]:a},...inPay('x',a)};else if(bk){const p=readPay('x',a,id);sp={...spend(bk,a,p.fee,id),...p}}}catch(m){return fail(m)}
    const x={kind:'debt',date:val('x_date'),amt:a,bank:bk,desc:(dir==='owe'?'Borrowed from ':'Lent to ')+who,debt:d,...sp};
    go(b,async()=>{if(id){const r=raw(id);await setTx(id,{who:r.who,by:r.by,at:r.at,rc:r.rc||[],...x});close();toast('Saved')}else saved(await addTx(x))})},
  dopay:(e,b)=>{const x=debts().find(x=>x.t.id===e.id),a=amtOf('x_amt'),bk=val('x_bank'),owe=x.d.dir==='owe';if(!(a>0))return fail('Enter the amount.');if(a>x.left)return fail(`Only ${money(x.left)} is left.`);if(!val('x_date'))return fail('Choose the date.');
    let s;try{if(owe){const p=readPay('x',a);s={...spend(bk,a,p.fee),...p}}else s={split:{[bk]:a},...inPay('x',a)}}catch(m){return fail(m)}
    go(b,async()=>saved(await addTx({kind:'pay',debtId:e.id,dir:x.d.dir,date:val('x_date'),amt:a,bank:bk,desc:owe?'Paid back to '+x.d.who:x.d.who+' paid back',...s})))},
  docover:(e,b)=>{let L;try{L=getLoan(e.id,0)}catch(m){return fail(m)}if(!L)return close();go(b,async()=>saved(await addTx({kind:'borrow',date:today(),amt:L.need,bank:e.id,desc:'Bring '+bank(e.id).name+' back to zero',split:outSplit(e.id,0,L),loan:L.loan})))},
  envput:e=>win('envput',e.id),envout:e=>win('envout',e.id),envfix:e=>win('envfix',e.id),
  doenvput:(e,b)=>{const id=e.id,a=amtOf('x_amt'),src=val('x_src'),h=src?pbal()[src]||0:loose(),note=val('x_why');if(!(a>0))return fail('Enter the amount.');if(a>h)return fail(`${src?place(src).name:'The money that is not sorted yet'} has only ${money(h)}.`);
    const o=envOver(id,a);let L=null;if(o>0)try{L=getLoan(id,(balances()[id]||0)+o)}catch(m){return fail(m)}
    go(b,async()=>{const k=await envMake(id);await addTx({kind:'env',date:today(),amt:a,bank:id,acc:src,to:k,desc:'Into the '+envName(bank(id).name),ch:{...(src&&{[src]:-a}),[k]:a},...(L&&{split:outSplit(id,0,L),loan:L.loan}),...(note&&{note})});render(true);win('bank',id);toast('Saved')})},
  doenvout:(e,b)=>{const id=e.id,v=envOf(id),a=amtOf('x_amt'),to=val('x_to'),P=pbal()[v.id]||0,note=val('x_why');if(!(a>0))return fail('Enter the amount.');if(a>P)return fail(`The envelope has only ${money(P)}.`);
    go(b,async()=>{await addTx({kind:'env',out:true,date:today(),amt:a,bank:id,acc:v.id,to,desc:'Out of the '+envName(bank(id).name),ch:{[v.id]:-a,[to]:a},...(note&&{note})});render(true);win('bank',id);toast('Saved')})},
  doenvfix:(e,b)=>{const v=envOf(e.id);let L;try{L=getLoan(e.id,pbal()[v.id]||0)}catch(m){return fail(m)}if(!L)return close();go(b,async()=>{await addTx({kind:'borrow',date:today(),amt:L.need,bank:e.id,desc:'For the '+envName(bank(e.id).name),split:outSplit(e.id,0,L),loan:L.loan});render(true);win('bank',e.id);toast('Saved')})},
  envoff:(e,b)=>{if(!sure(b))return;go(b,async()=>{const v=envOf(e.id);await setWrite(s=>{Object.assign(s.places.find(a=>a.id===v.id),{off:true,to:cashFrom()[0]?.id||''})});render(true);win('bank',e.id);toast('Put away')})},
  shift:e=>win('shift',e.id||''),fit:e=>win('fit',e.id),
  doshift:(e,b)=>{const f=val('x_from'),to=val('x_to'),a=amtOf('x_amt'),h=balances()[f]||0,k=owesBack(f,to);if(f===to)return fail('Choose two different banks.');if(k)return fail(`Put back the ${money(k.left)} that belongs to ${bank(to).name} first.`);if(!(a>0))return fail('Enter the amount.');if(a>h)return fail(`${bank(f).name} has only ${money(h)}.`);
const x={due:val('x_due'),auto:$('x_auto').checked},why=val('x_why'),H=outside(f);
    if(H.length)return go(b,async()=>{await sendAsk('move',f,a,why,{to,...x});dropDraft();close();toast('Request sent to '+names(H))});
    go(b,async()=>saved(await addTx(moveDoc(f,to,a,x,why))))},
  doforgo:(e,b)=>{const l=bankLoans().find(l=>l.id===e.id),a=amtOf('x_fg');if(!(a>0))return fail('Enter the amount.');if(a>l.left)return fail(`Only ${money(l.left)} is short.`);go(b,async()=>saved(await addTx(forgo(l,a))))},
  dofit:(e,b)=>{const l=bankLoans().find(l=>l.id===e.id),B=fitBanks(),er=badPct(B);if(!l)return close();if(er)return fail(er);go(b,async()=>{await setWrite(d=>{for(const x of B){const y=d.banks.find(y=>y.id===x.id);if(y&&!y.main)y.pct=x.pct}});const t=await addTx(forgo(l,l.left));S.dirty=false;saved(t)})},
  dorepay:(e,b)=>{const l=bankLoans().find(l=>l.id===e.id),a=amtOf('x_amt'),h=balances()[l.to]||0;if(!(a>0))return fail('Enter the amount.');if(a>l.left)return fail(`Only ${money(l.left)} is owed.`);if(a>h)return fail(`${bank(l.to).name} has only ${money(h)}. Record income first, or put back a smaller amount.`);
    go(b,async()=>saved(await addTx({kind:'repay',loanOf:l.t.id,lender:l.lender,bank:l.to,date:today(),amt:a,desc:`${bank(l.to).name} paid back ${bank(l.lender).name}`,split:{[l.to]:-a,[l.lender]:a}})))},
  trim:()=>{for(const e of document.querySelectorAll('[data-cat]'))e.value=Math.round((cents(e.value)||0)*.95/100);S.dirty=true;budSum()},
  avg:()=>{const x=base(S.by);for(const e of document.querySelectorAll('[data-cat]'))e.value=e.dataset.cat==='unexp'?0:Math.round((x.g[e.dataset.cat]||0)/100);S.dirty=true;budSum()},
  savebud:async(e,b)=>{const cats={};for(const i of document.querySelectorAll('[data-cat]'))cats[i.dataset.cat]=cents(i.value)||0;const d={income:cents($('b_inc').value)||0,cats};b.disabled=true;try{await db.doc('budgets/'+S.by).set(d);put('bud',{...S.bud,[S.by]:d});S.dirty=false;render(true);toast('Budget saved')}catch(x){b.disabled=false;toast(wmsg(x))}},
  banked:e=>win('bankEd',e.id||''),cated:e=>win('catEd',e.id||''),
  savebank:(e,b)=>{const l=draftBanks(),n=val('x_name'),sig=l=>JSON.stringify(l.filter(b=>!b.off).map(b=>[b.id,b.pct,b.of]));if(!n)return fail('Give the bank a name.');if(banks().some(x=>x.id!==e.id&&low(x.name)===low(n)))return fail('Another bank already has this name.');const er=badPct(l);if(er)return fail(er);const ch=sig(l)!==sig(S.set.banks),was=S.set.banks.find(b=>b.id===e.id),is=e.id?l.find(b=>b.id===e.id):l.find(b=>!S.set.banks.some(o=>o.id===b.id)),hw=JSON.stringify(was?.who||[])!==JSON.stringify(is?.who||[]);
    if(hw&&was&&outside(was.id).length)return fail(`Only ${names(outside(was.id))} can change who this bank is bound to.`);
    go(b,async()=>{await setWrite(d=>{d.banks=l;const v=was&&d.places?.find(a=>a.env===was.id);if(v)v.name=envName(n)});if(hw)tellAll(is.who?`${person(myId())} bound ${n} to ${is.who.map(person).join(' and ')}. Others ask before taking money out.`:`${person(myId())} opened ${n} to everyone in the home.`);redo();toast('Saved everywhere');if(ch&&banks().some(b=>balances()[b.id]))recon('New income follows the new percentages. The money already in the banks has not moved. Close this to leave it, share it again, or type the amounts.')})},
  rmbank:(e,b)=>{if(floor(e.id))return fail('This bank is locked. Take the lock off first.');if(outside(e.id).length)return fail(`Only ${names(outside(e.id))} can remove this bank.`);if(!sure(b))return;const to=val('x_to');go(b,async()=>{await setWrite(d=>{Object.assign(d.banks.find(x=>x.id===e.id),{off:true,to});for(const a of d.places||[])if(a.env===e.id)delete a.env});redo();toast('Removed. Its money and entries are now in '+bank(to).name)})},
  savecat:(e,b)=>{const n=val('x_name'),par=val('x_par');if(!n)return fail('Give the category a name.');if(S.set.cats.some(c=>!c.off&&c.id!==e.id&&low(c.name)===low(n)&&(c.parent||'')===par))return fail('That name is already there.');
    go(b,async()=>{const nid='c'+Date.now().toString(36);await setWrite(d=>{let c=d.cats.find(c=>c.id===e.id);if(!c)d.cats.push(c={id:nid});c.name=n;if(par)c.parent=par;else delete c.parent});redo();toast('Saved everywhere')})},
  rmcat:(e,b)=>{const off=S.set.cats.find(c=>c.id===e.id).off;if(!off&&!sure(b))return;const to=val('x_to');go(b,async()=>{await setWrite(d=>{const c=d.cats.find(c=>c.id===e.id);if(to.startsWith('under:')){delete c.off;delete c.to;c.parent=to.slice(6)}else{c.off=true;c.to=to;const t=d.cats.find(x=>x.id===to);for(const k of d.cats)if(k.parent===c.id)k.parent=t.parent||t.id}});redo();toast('Done. Past entries have moved too')})},
  uncat:(e,b)=>go(b,async()=>{await setWrite(d=>{const c=d.cats.find(c=>c.id===e.id);delete c.off;delete c.to});redo();toast('Category is back')}),
  savepeople:async(e,b)=>{b.disabled=true;try{await savePeople();S.dirty=false;toast('Saved everywhere')}catch(x){toast(wmsg(x))}b.disabled=false;render()},
  recon:()=>recon(),reshare:()=>{const t=S.rec.l.reduce((a,b)=>a+S.rec.B[b.id],0);if(t<=0)return fail('There is no money to share. The total is '+money(t)+'.');const s=split(t,banks());for(const e of document.querySelectorAll('[data-r]'))e.value=(s[e.dataset.r]||0)/100;if($('x_clr'))$('x_clr').checked=true;recSum()},
  saverec:(e,b)=>saveRec(b),
  iam:async(e,b)=>{const id=$('g_p').value||'p'+Date.now().toString(36),name=$('g_n').value.trim();if(!name)return fail('Type a name.');b.disabled=true;const now=new Date().toISOString();try{const o=S.people.find(p=>p.id===id);if(o)await db.doc('people/'+id).update({name,uid:S.uid,seen:now});else await db.doc('people/'+id).set({name,uid:S.uid,seen:now,order:9});put('people',[...S.people.filter(p=>p.id!==id),{...o,id,name,uid:S.uid,seen:now}]);close()}catch(x){b.disabled=false;S.skip=true;fail(wmsg(x))}},
  tmpl:async()=>{const y=today().slice(0,4),o=S.set.banks.find(b=>!b.main&&!b.off),c=tops()[0],w=(me()||S.people[0]).name;
    const t=[COLS,[y+'-01-05','EXAMPLE salary','','Income','','Work and business','',w,'','500'],[y+'-01-06','EXAMPLE '+c.name.toLowerCase(),'Name of shop','Spent',mainBank().name,c.name,kids(c.id)[0]?.name||'',w,'20',''],...(o?[[y+'-01-07','EXAMPLE '+o.name.toLowerCase()+' payment','','Spent',o.name,'','',w,'50','']]:[])];
    try{await dl.save({filename:'trace-template.csv',data:t.map(r=>r.map(q).join(',')).join('\n')})}catch(x){toast('The file was not saved.')}},
  doimp:(e,b)=>doImport(b),
  rmimp:async(e,b)=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to remove';return}b.disabled=true;const m=S.imps.find(x=>x.id===e.id);try{for(const d of m.docs)await db.doc('history/'+d).delete();if($('dlg').open)close();else render(true);toast('Import removed')}catch(x){b.disabled=false;toast(wmsg(x))}},
  csv:async()=>{const t=[[...COLS,'Kept in or paid with','Remark'],...all().sort(byDate).map(t=>[t.date,t.desc,t.place,TYPE[t.kind],bank(t.bank)?.name,t.kind==='out'?catTop(t.cat)?.name:catName(t),t.kind==='out'&&cat(t.cat)?.parent?cat(t.cat).name:'',person(t.who),t.kind==='out'?t.amt/100:'',t.kind==='in'?t.amt/100:'',place(t.acc)?.name,t.note])].map(r=>r.map(q).join(',')).join('\n');try{await dl.save({filename:'trace-'+today()+'.csv',data:t})}catch(x){toast('The file was not saved.')}}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)act[b.dataset.act]?.(b.dataset,b)});
/* Leaving the camera or the file list without a picture sends the same event from the photo button. Only the window's own one closes the window. */
$('dlg').addEventListener('cancel',e=>{if(e.target!==e.currentTarget)return;e.preventDefault();close()});
$('dlg').addEventListener('close',()=>{if(!$('dlg').open&&(S.form||S.dl))close()});
document.addEventListener('input',e=>{const t=e.target,i=t.id;
  if(/^[fx]_(feev|feet|tax)$/.test(i)&&$(i[0]+'_chg'))$(i[0]+'_chg').dataset.own=1;
  if(/^[fx]_acc$/.test(i)&&$(i[0]+'_feev')){const d=feeDef(t.value);$(i[0]+'_feev').value=d.feev;$(i[0]+'_feet').value=d.feet}
  if(i==='hq'){S.hq=t.value;$('hg_l').hidden=!!t.value.trim();$('qa').innerHTML=voice(qaList())}
  else if('ty' in t.dataset)S.dirty=true;
  else if(i==='oq'){S.oq=t.value;$('ownl').innerHTML=ownRows()}
  if(/^[fx]_(acc|ty)$/.test(i)&&$(i[0]+'_feev'))payFill(i[0],i.endsWith('ty')?t.value:!S.dl?undefined:S.dl[0]==='xfer'?moveTy():'tr');else if(i==='x_to'&&S.dl?.[0]==='xfer')payFill('x',moveTy());
  if(t.closest('.dl'))return daySum();
  if(i==='oq'){S.oq=t.value;$('ownl').innerHTML=ownRows()}
  else if(i==='q'){S.f.q=t.value;S.f.n=80;$('rows').innerHTML=rows()}
  else if(t.dataset.cat||i==='b_inc'){S.dirty=true;budSum()}
  else if(/^(p[np]_|s_cur)/.test(i))S.dirty=true;
  else if(i==='m_how'||t.dataset.o||t.dataset.m){S.dirty=true;if(t.dataset.m)$('m_how').value='type';monSum()}
  else if(t.dataset.r)recSum();
  else if(i==='f_desc'&&S.form.kind==='out'&&!S.form.touched){const m=all().filter(x=>x.kind==='out'&&low(x.desc)===low(t.value)).sort((a,b)=>byDate(b,a))[0];if(m&&S.form.bank===mainBank().id){if(banks().some(b=>b.id===m.bank))$('f_bank').value=m.bank;const c=cat(m.cat);if(c&&!c.off){$('f_top').value=catTop(c.id).id;subs(c.id)}}upForm()}
  else if(i==='f_nat'){if(t.value){readForm();dropDraft();win('debtEd',t.value,'',{amt:S.form.amt,who:S.form.desc})}}
  else if(S.form&&/^f_/.test(i)&&!/^f_(file|cam|keep)$/.test(i)){if(/^f_(top|sub|bank)$/.test(i))S.form.touched=true;if(i==='f_top')subs('');if(i==='f_plan'&&S.form.kind==='in'){const p=S.plans.find(p=>p.id===t.value),f=S.form;f.occ='';if(p){$('f_icat').value=p.icat||'work';$('f_who').value=p.who||$('f_who').value;if(!val('f_desc'))$('f_desc').value=p.name;if(!val('f_amt'))$('f_amt').value=incLeft(p,incNext(p)||p.first)/100}}else if(i==='f_plan'){const p=S.plans.find(p=>p.id===t.value);S.form.occ='';if(p){S.form.touched=true;$('f_bank').value=bank(p.bank).id;const c=cat(p.cat);if(c){$('f_top').value=catTop(c.id).id;subs(c.id)}}}upForm()}
  else if(S.dl&&(/^x_/.test(i)||t.dataset.n))refresh();
  else if(i==='g_p')$('g_n').value=S.people.find(p=>p.id===t.value)?.name||'';
});
document.addEventListener('input',e=>{if(/^[fxc]_/.test(e.target.id)&&!/^f_(file|cam)$/.test(e.target.id)&&$('dlg').open&&(S.form||S.dl))note()});
document.addEventListener('change',e=>{const t=e.target,k={fm:'m',fw:'who',fb:'bank',fc:'cat'}[t.id];
  if(k){S.f[k]=t.value;S.f.n=80;$('rows').innerHTML=rows()}
  else if(t.id==='fx'){S.f.miss=t.checked;$('rows').innerHTML=rows()}
  else if(t.id==='nm'){if(t.value){S.nd=t.value;render(true)}}
  else if(t.id==='ndate'){if(t.value&&t.value<today())toast('Choose today or a later date.');else if(t.value){S.nd='d:'+t.value;render(true)}}
  else if(t.id==='nx'){S.nx=t.checked;render(true)}
  else if(t.id==='hg'){S.hg=t.value;$('qa').innerHTML=voice(qaList())}
  else if(t.id==='htips'){if(t.checked)localStorage.removeItem(NOTIPS);else localStorage[NOTIPS]=1}
  else if(t.id==='ct'){S.ct=t.value;render(true)}
  else if(t.id==='yy'){S.y=t.value;S.ym='';render(true)}else if(t.id==='yw'){S.yw=t.value;render(true)}
  else if(t.id==='by'){S.by=t.value;S.dirty=false;render(true)}
  else if(t.id==='i_file'&&t.files.length)readFile(t)
  else if(t.dataset.i){const[k,...n]=t.dataset.i.split(':');if(n.length)S.imp.map[k][n.join(':')]=t.value;else S.imp[k]=t.type==='checkbox'?t.checked:t.value;const y=$('dlg').scrollTop;drawImp();$('dlg').scrollTop=y}
  else if(/^f_(file|cam)$/.test(t.id)&&t.files.length)addFiles([...t.files]);
  else if(t.id==='tpl'&&t.value)wizTpl(t.value);
  else if(t.id==='full'&&t.files.length){const f=t.files[0];t.value='';fail('');firstCopy(f).catch(x=>{$('ferr').className='err';fail(typeof x==='string'?x:'The connection stopped partway. Choose the file again to carry on.')})}
  else if(t.id==='copyf'&&t.files.length){const f=t.files[0];t.value='';toast('Reading the copy…');laterCopy(f).catch(x=>toast(typeof x==='string'?x:wmsg(x)))}});

document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='tk'){e.preventDefault();e.target.parentNode.querySelector('[data-act=talk]').click()}});
/* A phone notification opens the page that lists them all. */
navigator.serviceWorker?.addEventListener('message',e=>{if(!ready()||S.set.setup)return;if(e.data==='news'){if(chatOpen())$('chat').close();act.news()}else if(e.data==='chat')openChat()});

/* ---------- saved data ---------- */
async function start(){
  cloud.onlate=v=>{S.late=v;render()};
  let wn=0,wt=0;cloud.onqueue=()=>{clearTimeout(wt);wt=setTimeout(()=>{const n=cloud.queue().length;if(wn&&!n)toast('Everything is sent');wn=n;if(S.dl?.[0]==='waits'&&$('dlg').open)WIN.waits();render()},300)};
  cloud.onlost=()=>toast('Something you changed without a connection had been deleted by then, so the change is gone.');cloud.oninstall=()=>{if(S.tab==='set'&&S.sp==='phone')render(true)};
  const use=cloud.use;
  const[d,u,a,x]=await Promise.all([use('db'),use('user'),use('assets'),use('downloads')]);db=d;assets=a;dl=x;
  S.uid=await u.id();wn=cloud.queue().length;
  const timer=setTimeout(()=>{S.late=true;render()},10000);let once=false,back=false,toNews=/^#(news|chat)$/.test(location.hash)&&location.hash.slice(1),heard=null;const opened=now();if(toNews)history.replaceState(null,'',location.pathname);
  const got=s=>{if(!s.metadata.fromCache&&ready()){clearTimeout(timer);S.late=false}
    render(!once&&ready());
    if(ready())once=true;
    if(toNews&&ready()&&me()&&!s.metadata.fromCache){const to=toNews;toNews=false;if(!S.set.setup)act[to]()}
    if(!s.metadata.fromCache){if(ready()&&S.people.length)hear();gate();
      /* The phone stopped the app in the middle of an entry, often while the camera was open. */
      if(ready()&&me()&&!back){back=true;const d=drafts().find(d=>d.open&&Date.now()-Date.parse(d.at)<36e5);if(d&&!toNews&&!S.set.setup&&!$('dlg').open&&!chatOpen()){resume(d.id);if(S.did)toast('Here is the entry you were busy with.')}}}};
  const bad=e=>{clearTimeout(timer);S.err='The connection to your records stopped. Close this page and open it again.';if(ready())toast(S.err);else render()};
  const docs=s=>s.docs.map(d=>({...d.data(),id:d.id}));
  db.doc('settings/main').onSnapshot(s=>{if(s.exists)put('set',s.data());else if(!s.metadata.fromCache)S.set=false;got(s)},bad);
  db.collection('people').onSnapshot(s=>{put('people',docs(s).sort((a,b)=>(a.order||9)-(b.order||9)));got(s)},bad);
  db.collection('budgets').onSnapshot(s=>{put('bud',Object.fromEntries(docs(s).map(b=>[b.id,b])));got(s)},bad);
  db.collection('gifts').onSnapshot(s=>{S.gifts=docs(s);if(ready())render()},()=>{});
  db.collection('plans').onSnapshot(s=>{put('plans',docs(s));got(s)},bad);
  db.collection('history').onSnapshot(s=>{S.imps=batches(s.docs);put('hist',s.docs.flatMap(d=>(d.data().rows||[]).map(r=>({who:'p1',...r,date:r.d,hist:true,doc:d.id}))));got(s)},bad);
  /* Says what others just did while the app is open. New entries have their own message below. */
  const hear=()=>{const F=feed().filter(x=>!x.tx&&x.at>opened),had=heard;heard=new Set(F.map(x=>x.key+x.at));if(had&&me()){const l=F.filter(x=>!had.has(x.key+x.at));if(l.length&&l.length<4)toast(l[0].text)}};
  for(const c of['talk','locks','asks','days','notices','pockets','wants'])db.collection(c).onSnapshot(s=>{put(c,docs(s));if(c==='talk'&&$('dlg').open)reTalk();got(s)},bad);
  let heardChat=null,heardFace=null;
  db.collection('chat').onSnapshot(s=>{put('chat',docs(s));chatBtn();drawChat();if(s.metadata.fromCache)return;
    const had=heardChat;heardChat=new Set(S.chat.map(c=>c.id));if(had&&!chatOpen()&&chatOn()){const l=chatNew().filter(c=>!had.has(c.id)&&(c.came||c.at)>opened);if(l.length&&l.length<4){const c=l.at(-1);toast(`${person(c.by)}: ${short(c.text)}`)}}
    const F=S.chat.filter(c=>c.by===myId()).flatMap(c=>facesOf(c).filter(([p])=>p!==myId()).map(([p,f])=>({k:c.id+p+f,p,f,c}))),felt=heardFace;heardFace=new Set(F.map(x=>x.k));
    if(felt&&!chatOpen()&&chatOn()){const l=F.filter(x=>!felt.has(x.k));if(l.length&&l.length<4){const x=l.at(-1);toast(`${person(x.p)} reacted ${x.f} to “${short(x.c.text)}”`)}}},bad);
  db.collection('tx').onSnapshot(s=>{put('tx',docs(s));
    if(!s.metadata.fromCache){const m=me()?.id;if(known&&m&&S.tx.filter(t=>!known.has(t.id)).length<4)for(const t of S.tx)if(!known.has(t.id)&&t.by!==m&&ready())toast(t.kind==='move'?'The banks were reconciled':say(norm(t)));known=new Set(S.tx.map(t=>t.id))}
    got(s)},bad)}
start();
}