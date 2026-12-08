// When Lambo Vova - cum tuong tac bai bao (react + binh luan Firebase).
// Gan vao trang bai viet (#/tin/<id>), moi bai mot luong rieng: articles/<id>/{reactions,comments}.
import {getApp,initializeApp} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {getFirestore,collection,doc,setDoc,deleteDoc,addDoc,query,orderBy,limit,onSnapshot,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
const CFG={"apiKey":"AIzaSyAurSe_S3ldxuW3mOGb0ZN0WF38n1RMUhk","authDomain":"when-lambo-vova.firebaseapp.com","projectId":"when-lambo-vova","storageBucket":"when-lambo-vova.firebasestorage.app","messagingSenderId":"783393372866","appId":"1:783393372866:web:9aeddc6f48b772470c195b"};
let app; try{app=getApp()}catch(e){app=initializeApp(CFG,'wlv-tt')}
const auth=getAuth(app);auth.languageCode='vi';const db=getFirestore(app);
const TYPES=[['like','👍','Thích','#4aa3ff'],['love','❤️','Yêu thích','#ff5a6e'],['haha','😆','Haha','#ffc83d'],['wow','😮','Wow','#ffc83d'],['sad','😢','Buồn','#ffc83d'],['angry','😡','Phẫn nộ','#ff7a3d']];
const TM=Object.fromEntries(TYPES.map(t=>[t[0],t]));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSS=`
#wlv-tt{margin-top:34px;border-top:1px solid var(--hairline);padding-top:24px}
#wlv-tt .tt-react{display:flex;flex-direction:column;align-items:flex-start;gap:10px;margin-bottom:28px}
#wlv-tt .rwrap{position:relative;display:inline-block}
#wlv-tt .rmain{display:flex;gap:8px;align-items:center;background:var(--paper-2);border:1px solid var(--hairline);color:var(--ink);border-radius:999px;padding:9px 18px;font-size:15px;cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;font-family:inherit}
#wlv-tt .rmain:hover{border-color:var(--accent)}
#wlv-tt .rmain.on{font-weight:500;border-color:var(--accent)}
#wlv-tt .rmain.sm{background:none;border:0;padding:0;font-size:12.5px;color:var(--muted)}
#wlv-tt .rmain.sm.on{color:var(--accent)}
#wlv-tt .tray{display:none;position:absolute;bottom:calc(100% + 6px);left:0;background:var(--paper-2);border:1px solid var(--hairline);border-radius:999px;padding:6px 10px;gap:4px;z-index:40;box-shadow:0 6px 24px rgba(0,0,0,.4);white-space:nowrap}
#wlv-tt .tray.open{display:flex}
#wlv-tt .ropt{background:none;border:0;font-size:26px;line-height:1;padding:2px 3px;cursor:pointer;transition:transform .12s;position:relative}
#wlv-tt .ropt:hover{transform:scale(1.35) translateY(-6px)}
#wlv-tt .ropt .tip{display:none;position:absolute;bottom:100%;left:50%;transform:translateX(-50%);background:#000;color:#fff;font:600 11px "Be Vietnam Pro",Arial,sans-serif;padding:2px 8px;border-radius:10px;margin-bottom:2px}
#wlv-tt .ropt:hover .tip{display:block}
#wlv-tt .sum{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:13px;flex-wrap:wrap}
#wlv-tt .sum .ic{display:inline-flex;align-items:center;gap:3px;background:var(--paper-2);border:1px solid var(--hairline);border-radius:999px;padding:1px 8px;font-size:12.5px}
#wlv-tt h3.tt-h{font-family:"Playfair Display",Georgia,serif;font-size:20px;font-weight:500;margin:0 0 14px;color:var(--ink)}
#wlv-tt h3.tt-h span{color:var(--muted);font-size:14px;font-family:"Be Vietnam Pro",Arial,sans-serif}
#wlv-tt .auth{display:flex;gap:12px;align-items:center;margin-bottom:14px;font-size:13.5px;color:var(--muted);flex-wrap:wrap}
#wlv-tt .gbtn{background:#fff;color:#202124;border:1px solid var(--hairline);border-radius:24px;padding:9px 18px;font:500 14px "Be Vietnam Pro",Arial,sans-serif;cursor:pointer}
#wlv-tt .link{background:none;border:0;color:var(--muted);text-decoration:underline;cursor:pointer;font-size:12.5px;font-family:inherit;padding:0}
#wlv-tt textarea{width:100%;min-height:90px;background:var(--paper-2);color:var(--ink);border:1px solid var(--hairline);border-radius:10px;padding:12px;font:15px/1.6 "Be Vietnam Pro",Arial,sans-serif;resize:vertical}
#wlv-tt .row{display:flex;justify-content:space-between;align-items:center;margin-top:8px;color:var(--muted);font-size:12.5px}
#wlv-tt .send{background:var(--accent);color:var(--paper);border:0;border-radius:8px;padding:9px 20px;font-weight:500;cursor:pointer;font-family:inherit;font-size:14px}
#wlv-tt .send:disabled{opacity:.5;cursor:default}
#wlv-tt .cm{border-top:1px solid var(--hairline);padding:14px 0}
#wlv-tt .cm .h{display:flex;gap:10px;align-items:baseline;font-size:13.5px}
#wlv-tt .cm .h b{color:var(--ink);font-weight:500}
#wlv-tt .cm .h span{color:var(--muted);font-size:12px}
#wlv-tt .cm p{margin:4px 0 0;white-space:pre-wrap;word-break:break-word;font-size:14.5px;color:var(--ink-soft)}
#wlv-tt .del{margin-left:auto}
#wlv-tt .rp{margin-left:22px;padding-left:14px;border-left:2px solid var(--hairline)}
#wlv-tt .rp .cm{border-top:0;padding:10px 0 4px}
#wlv-tt .cm.gone p{color:var(--muted);font-style:italic}
#wlv-tt .rbox{margin:8px 0 4px}
#wlv-tt .rbox textarea{min-height:64px;font-size:14px}
#wlv-tt .ghost{background:none;border:1px solid var(--hairline);color:var(--muted);border-radius:8px;padding:8px 14px;cursor:pointer;margin-right:8px;font-family:inherit;font-size:13px}
#wlv-tt .rowc{display:flex;gap:16px;align-items:center;margin-top:6px;font-size:13px}
#wlv-tt .rowc .sum{margin:0}
#wlv-tt .more{background:none;border:0;color:var(--muted);font-size:12.5px;cursor:pointer;padding:6px 0;font-weight:500;font-family:inherit}
#wlv-tt .more:hover{color:var(--accent)}
#wlv-tt .msg{color:var(--accent);font-size:13.5px;min-height:20px;margin:8px 0}
#wlv-tt .empty{color:var(--muted);font-size:14px;padding:14px 0}
`;
const stEl=document.createElement('style');stEl.textContent=CSS;document.head.appendChild(stEl);
const TPL='<div class="tt-react" data-react></div>'
+'<h3 class="tt-h">Bình luận <span data-cc></span></h3>'
+'<div class="auth" data-auth></div>'
+'<div data-form style="display:none"><textarea data-txt maxlength="1000" placeholder="Viết bình luận của bạn..."></textarea>'
+'<div class="row"><span data-cnt>0/1000</span><button type="button" class="send" data-send>Gửi</button></div></div>'
+'<div class="msg" data-msg></div>'
+'<div data-list></div>';
let st=null,ensureT=null,openTray=null,hoverT=null,pressT=null,longFired=false;
function aidFromHash(){const h=location.hash||'';const m=h.match(/^#\/tin\/([^?&#]+)/);return m?decodeURIComponent(m[1]):null}
function qs(sel){return st?st.mount.querySelector(sel):null}
function say(t){const el=qs('[data-msg]');if(el)el.textContent=t}
function stats(t){const c={};let mine=null,total=0;st.reacts.forEach(r=>{if(r.target!==t)return;c[r.type]=(c[r.type]||0)+1;total++;if(st.me&&r.uid===st.me.uid)mine=r.type});return{c,total,mine}}
function widget(t,small){const s=stats(t);const m=s.mine&&TM[s.mine];
const btn='<div class="rwrap" data-t="'+t+'"><div class="tray">'+TYPES.map(x=>'<button type="button" class="ropt" data-t="'+t+'" data-k="'+x[0]+'"><span class="tip">'+x[2]+'</span>'+x[1]+'</button>').join('')+'</div><button type="button" class="rmain'+(small?' sm':'')+(m?' on':'')+'" data-t="'+t+'"'+(m?' style="color:'+m[3]+'"':'')+'><span>'+(m?m[1]:'👍')+'</span><span>'+(m?m[2]:'Thích')+'</span></button></div>';
const sum=s.total?'<div class="sum">'+TYPES.filter(x=>s.c[x[0]]).sort((a,b)=>s.c[b[0]]-s.c[a[0]]).map(x=>'<span class="ic" title="'+x[2]+'">'+x[1]+' '+s.c[x[0]]+'</span>').join('')+'<span>'+s.total+' lượt</span></div>':'';
return small?btn+sum:sum+btn}
function drawAuth(){if(!st)return;const a=qs('[data-auth]');const f=qs('[data-form]');if(!a||!f)return;
if(!st.me){a.innerHTML='<button type="button" class="gbtn" data-in>Đăng nhập với Google</button><span>để thả cảm xúc và bình luận</span>';f.style.display='none';a.querySelector('[data-in]').onclick=login}
else{a.innerHTML='<span>Đang dùng: <b style="color:var(--ink)">'+esc(st.me.displayName||'Bạn')+'</b></span><button type="button" class="link" data-out>Đăng xuất</button>';f.style.display='block';a.querySelector('[data-out]').onclick=()=>signOut(auth)}}
async function login(){say('');try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){say('Chưa đăng nhập được. Hãy thử lại.')}}
function drawReact(){if(!st)return;const r=qs('[data-react]');if(r)r.innerHTML=widget('a',false);drawCm()}
async function setReact(t,k){if(!st)return;if(!st.me){say('Đăng nhập với Google để thả cảm xúc.');return}
const ref=doc(db,'articles',st.aid,'reactions',t+'_'+st.me.uid);const mine=stats(t).mine;
try{if(mine===k)await deleteDoc(ref);else await setDoc(ref,{type:k,target:t,uid:st.me.uid,updatedAt:serverTimestamp()});say('')}catch(e){say('Chưa lưu được cảm xúc. Thử lại sau.')}}
function showTray(w){hideTray();const tr=w.querySelector('.tray');tr.classList.add('open');openTray=tr}
function hideTray(){if(openTray){openTray.classList.remove('open');openTray=null}}
document.addEventListener('mouseover',e=>{const w=e.target.closest&&e.target.closest('#wlv-tt .rwrap');if(w&&!matchMedia('(hover:none)').matches){clearTimeout(hoverT);if(!w.querySelector('.tray.open'))hoverT=setTimeout(()=>showTray(w),350)}});
document.addEventListener('mouseout',e=>{const w=e.target.closest&&e.target.closest('#wlv-tt .rwrap');if(w&&!w.contains(e.relatedTarget)){clearTimeout(hoverT);hoverT=setTimeout(hideTray,250)}});
document.addEventListener('touchstart',e=>{const b=e.target.closest&&e.target.closest('#wlv-tt .rmain');if(!b)return;longFired=false;clearTimeout(pressT);pressT=setTimeout(()=>{longFired=true;showTray(b.closest('.rwrap'))},450)},{passive:true});
document.addEventListener('touchend',()=>clearTimeout(pressT),{passive:true});
document.addEventListener('touchmove',()=>clearTimeout(pressT),{passive:true});
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('#wlv-tt .rmain'))e.preventDefault()});
document.addEventListener('click',e=>{
const o=e.target.closest&&e.target.closest('#wlv-tt .ropt');if(o){hideTray();setReact(o.dataset.t,o.dataset.k);return}
const m=e.target.closest&&e.target.closest('#wlv-tt .rmain');if(m){if(longFired){longFired=false;return}hideTray();const t=m.dataset.t;const s=stats(t);setReact(t,s.mine||'like');return}
if(!(e.target.closest&&e.target.closest('#wlv-tt .tray')))hideTray()});
function ago(d){if(!d)return 'vừa xong';const s=Math.floor((Date.now()-d.getTime())/1000);if(s<60)return 'vừa xong';if(s<3600)return Math.floor(s/60)+' phút';if(s<86400)return Math.floor(s/3600)+' giờ';return d.toLocaleDateString('vi-VN')}
function isAdmin(){return st&&st.me&&st.me.email==='nguyenhuuhoang2511workspace@gmail.com'}
function cmHtml(c,isReply){const own=st&&st.me&&c.uid&&st.me.uid===c.uid;
if(c.gone)return '<div class="cm gone"><div class="h"><b>Bình luận đã xóa</b></div></div>';
return '<div class="cm"><div class="h"><b>'+esc(c.name)+'</b><span>'+ago(c.createdAt&&c.createdAt.toDate())+'</span>'+(own||isAdmin()?'<button type="button" class="link del" data-id="'+c.id+'">Xóa</button>':'')+'</div><p>'+esc(c.text)+'</p><div class="rowc">'+widget(c.id,true)+(st&&st.me?'<button type="button" class="link rbtn" style="text-decoration:none" data-id="'+c.id+'" data-root="'+(isReply?c.parentId:c.id)+'" data-name="'+esc(c.name)+'">Trả lời</button>':'')+'</div><div class="rbox" id="rb-'+c.id+'"></div></div>'}
function tree(){const m={};st.cms.forEach(c=>{m[c.id]={...c,kids:[],t:c.createdAt?c.createdAt.toMillis():Date.now()}});const roots=[];Object.values(m).forEach(c=>{if(c.parentId){if(!m[c.parentId])m[c.parentId]={id:c.parentId,gone:true,kids:[],t:0}}});Object.values(m).forEach(c=>{if(c.parentId)m[c.parentId].kids.push(c)});Object.values(m).forEach(c=>{if(!c.parentId)roots.push(c)});return roots.sort((x,y)=>y.t-x.t)}
function drawCm(){if(!st)return;if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#wlv-tt .rbox'))return;
const cc=qs('[data-cc]');if(cc)cc.textContent='('+st.cms.length+')';
const list=qs('[data-list]');if(!list)return;
list.innerHTML=st.cms.length?tree().map(c=>{const kids=c.kids.slice().sort((x,y)=>x.t-y.t);const ex=st.expanded.has(c.id);return cmHtml(c,false)+(kids.length?(ex?'<div class="rp">'+kids.map(k=>cmHtml(k,true)).join('')+'<button type="button" class="more" data-hide="'+c.id+'">Ẩn trả lời</button></div>':'<div class="rp"><button type="button" class="more" data-show="'+c.id+'">Xem thêm '+kids.length+' trả lời</button></div>'):'')}).join(''):'<div class="empty">Chưa có bình luận nào. Hãy là người đầu tiên.</div>';
st.mount.querySelectorAll('.del').forEach(b=>b.onclick=async()=>{try{await deleteDoc(doc(db,'articles',st.aid,'comments',b.dataset.id))}catch(e){say('Chưa xóa được.')}});
st.mount.querySelectorAll('.rbtn').forEach(b=>b.onclick=()=>openReply(b.dataset.id,b.dataset.root,b.dataset.name));
st.mount.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>{st.expanded.add(b.dataset.show);drawCm()});
st.mount.querySelectorAll('[data-hide]').forEach(b=>b.onclick=()=>{st.expanded.delete(b.dataset.hide);drawCm()})}
function openReply(id,root,name){if(!st)return;const box=st.mount.querySelector('#rb-'+CSS.escape(id));if(!box)return;
if(box.innerHTML){box.innerHTML='';return}
st.mount.querySelectorAll('.rbox').forEach(x=>x.innerHTML='');
const isReply=root!==id;
box.innerHTML='<textarea maxlength="1000" placeholder="Trả lời '+esc(name)+'..."></textarea><div class="row"><span></span><span><button type="button" class="ghost" data-c="1">Hủy</button><button type="button" class="send" data-s="1">Gửi</button></span></div>';
const ta=box.querySelector('textarea');if(isReply)ta.value='@'+name+' ';ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
box.querySelector('[data-c]').onclick=()=>{box.innerHTML='';drawCm()};
box.querySelector('[data-s]').onclick=async()=>{const t=ta.value.trim();if(!t||t===('@'+name))return;
if(Date.now()-st.last<8000){say('Bạn bình luận hơi nhanh. Đợi vài giây rồi gửi tiếp.');return}
try{await addDoc(collection(db,'articles',st.aid,'comments'),{uid:st.me.uid,name:st.me.displayName||'Bạn',text:t,parentId:root,createdAt:serverTimestamp()});st.last=Date.now();st.expanded.add(root);say('');box.innerHTML='';drawCm()}catch(e){say('Chưa gửi được câu trả lời. Thử lại sau.')}}}
function wire(mount){const ta=mount.querySelector('[data-txt]'),cnt=mount.querySelector('[data-cnt]'),send=mount.querySelector('[data-send]');
ta.addEventListener('input',()=>{cnt.textContent=ta.value.length+'/1000'});
send.addEventListener('click',async()=>{const t=ta.value.trim();if(!st||!st.me||!t)return;
if(Date.now()-st.last<8000){say('Bạn bình luận hơi nhanh. Đợi vài giây rồi gửi tiếp.');return}
send.disabled=true;
try{await addDoc(collection(db,'articles',st.aid,'comments'),{uid:st.me.uid,name:st.me.displayName||'Bạn',text:t,createdAt:serverTimestamp()});ta.value='';cnt.textContent='0/1000';st.last=Date.now();say('')}catch(e){say('Chưa gửi được bình luận. Thử lại sau.')}
send.disabled=false})}
function ensure(){
const aid=aidFromHash();
const art=document.querySelector('#app .article');
if(st&&(st.aid!==aid||!art||!art.contains(st.mount))){const S=st;st=null;S.unsub.forEach(f=>{try{f()}catch(e){}});S.mount.remove()}
if(!aid||!art||st)return;
const mount=document.createElement('div');mount.id='wlv-tt';
const back=art.querySelector(':scope > a.back');
art.insertBefore(mount,back||null);
const S=st={aid,mount,me:null,reacts:[],cms:[],expanded:new Set(),unsub:[],last:0};
mount.innerHTML=TPL;wire(mount);
S.unsub.push(onAuthStateChanged(auth,u=>{if(st!==S)return;S.me=u;drawAuth();drawReact()}));
S.unsub.push(onSnapshot(collection(db,'articles',aid,'reactions'),s=>{if(st!==S)return;S.reacts=s.docs.map(d=>({id:d.id,...d.data()})).filter(r=>r.target&&r.type&&TM[r.type]);drawReact()},()=>{if(st===S)say('Chưa tải được cảm xúc.')}));
S.unsub.push(onSnapshot(query(collection(db,'articles',aid,'comments'),orderBy('createdAt','desc'),limit(300)),s=>{if(st!==S)return;S.cms=s.docs.map(d=>({id:d.id,...d.data()}));drawCm()},()=>{if(st===S)say('Chưa tải được bình luận.')}));
drawAuth();drawReact()}
function scheduleEnsure(){clearTimeout(ensureT);ensureT=setTimeout(ensure,120)}
const appRoot=document.getElementById('app');
if(appRoot)new MutationObserver(scheduleEnsure).observe(appRoot,{childList:true,subtree:true});
window.addEventListener('hashchange',scheduleEnsure);
ensure();
