const UI_ICONS = {"folder":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M3 7V5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z\"/></svg>","trash":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7M14 10v7\"/></svg>","archive":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"5\" rx=\"1\"/><path d=\"M5 8v13h14V8M10 12h4\"/></svg>","edit":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m15 5 4 4M4 20l5-1 12-12-4-4L5 15l-1 5Z\"/></svg>","restore":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M3 10a9 9 0 1 1 1.7 7.2M3 4v6h6M12 7v5l3 2\"/></svg>","right":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m9 18 6-6-6-6\"/></svg>","pin":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z\"/><circle cx=\"12\" cy=\"10\" r=\"2.5\"/></svg>","check":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m5 12 4 4L19 6\"/></svg>","undo":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-2\"/></svg>"};
const DB_NAME = "quickops-local";
const STORE = "records";
let db, activeProjectId = null, activeSnagId = null, editMode = false, projectEditId = null;
let originalBlob = null, closedBlob = null;
const BACKUP_PHOTO_LIMIT = 200 * 1024, BACKUP_MAX_EDGE = 1920;
let backupSelectedIds=new Set();
let backupProjects = [], backupBusy = false, excelBusy = false, exportOpening = false, exportSelection = null;
// Minimum visible duration (milliseconds), followed by the loader fade-out.
const LOADING_TIMINGS=Object.freeze({firstLaunch:0,launch:0,project:0,excel:1200,backup:1200,restore:1200,fade:180});
const FIRST_LAUNCH_KEY="quickops-build14-launched";
let loadingActive=null,loadingShowTimer=null,loadingSerial=0,blockedForLoading=[];
const loadingNow=()=>typeof performance!=="undefined"&&typeof performance.now==="function"?performance.now():Date.now();
const loadingWait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function loadingLaunchTime(){
  try{return localStorage.getItem(FIRST_LAUNCH_KEY)==="1"?LOADING_TIMINGS.launch:LOADING_TIMINGS.firstLaunch}
  catch{return LOADING_TIMINGS.firstLaunch}
}
function recordSuccessfulLaunch(){try{localStorage.setItem(FIRST_LAUNCH_KEY,"1")}catch{/* Storage preference must not prevent startup. */}}
function loadingFadeTime(){return typeof window.matchMedia==="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:LOADING_TIMINGS.fade}
const PROJECT_MOTION=340,PROJECT_LOAD_DELAY=420;
let navigationRequest=0,projectTransitionTimer=null,projectLoadTimer=null,openingTile=false,copySource=null,snagSaveBusy=false,formOpening=false,fabFrame=0;
const SNAG_UNDO_ID = "__quickops_last_deleted_snag_v10__";
const SNAG_UNDO_MS=5000;
let toastTimer, confirmationBusy = false;
let toastSnagUndo=null,snagUndoTimer=null,visibleSnagUndo=null,recoveryRenderRequest=0;
let snagFormSession=null,duplicateReviewBusy=false;
let snagPageLock=null,snagViewportFrame=0,snagTouch=null;
const SNAG_MOBILE_QUERY="(max-width: 700px), (max-width: 1000px) and (pointer: coarse)";
const DEFAULT_FILTERS=Object.freeze({query:"",from:"",to:"",category:"",floor:"",location:"",priority:"",status:"",sort:"serialDesc"});
let snagFilters={...DEFAULT_FILTERS};
const FILTER_FIELDS={query:"filterQuery",from:"filterFrom",to:"filterTo",category:"filterCategory",floor:"filterFloor",location:"filterLocation",priority:"filterPriority",status:"filterStatus",sort:"filterSort"};
let cameraStream = null, cameraTarget = null, torchOn = false, torchAvailable = false;
const STORAGE_TIMEOUT=45000,SAVE_TIMEOUT=30000,CAMERA_TIMEOUT=15000,RENDER_BATCH=60;
let saveAttempt=null,cameraOperation=null,renderSnagRequest=0,registerDefaults=null,dbOpening=null;
let viewPhotoUrls=[],viewRequest=0,photoPickSessions=new Map();
class QuickOpsInterrupted extends Error {constructor(message){super(message);this.name="QuickOpsInterrupted"}}
// An operation owns its callbacks and deadline. Cancellation never starts
// another write: an outstanding IndexedDB transaction is explicitly aborted.
function createOperation(ms,message){
  const listeners=new Set();
  const op={expiresAt:Date.now()+ms,error:null,
    stop(reason=message){if(this.error)return;this.error=reason instanceof Error?reason:new QuickOpsInterrupted(reason);clearTimeout(timer);for(const fn of [...listeners])fn(this.error);listeners.clear()},
    check(){if(!this.error&&Date.now()>=this.expiresAt)this.stop();if(this.error)throw this.error},
    subscribe(fn){if(this.error){fn(this.error);return ()=>{}}listeners.add(fn);return ()=>listeners.delete(fn)},
    dispose(){clearTimeout(timer);listeners.clear()}
  };
  const timer=setTimeout(()=>op.stop(),ms);
  return op;
}
function waitOperation(promise,op){
  if(!op)return Promise.resolve(promise);
  return new Promise((resolve,reject)=>{
    let unsubscribe=()=>{},settled=false;
    function finish(ok,value){if(settled)return;settled=true;unsubscribe();ok?resolve(value):reject(value)}
    // Observe the original promise even if cancellation wins; late results
    // cannot resume this operation or produce unhandled rejections.
    Promise.resolve(promise).then(v=>{try{op.check();finish(true,v)}catch(e){finish(false,e)}},e=>finish(false,e));
    unsubscribe=op.subscribe(e=>finish(false,e));
  });
}

const $ = id => document.getElementById(id);
const today = () => {const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function openDB(){
  if(db)return Promise.resolve(db);
  if(dbOpening)return dbOpening;
  dbOpening=new Promise((resolve,reject)=>{
    let settled=false;
    const r=indexedDB.open(DB_NAME,1);
    const timer=setTimeout(()=>finish(false,new QuickOpsInterrupted("Local storage is taking too long. Retry without clearing website data.")),STORAGE_TIMEOUT);
    function finish(ok,value){if(settled)return;settled=true;clearTimeout(timer);ok?resolve(value):reject(value)}
    r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"id"});
    r.onsuccess=()=>{
      if(settled){r.result.close();return}
      db=r.result;
      const connection=db;
      connection.onversionchange=()=>{connection.close();if(db===connection)db=null};
      connection.onclose=()=>{if(db===connection)db=null};
      finish(true,connection);
    };
    r.onerror=()=>finish(false,r.error||new Error("Could not open local storage"));
    r.onblocked=()=>finish(false,new QuickOpsInterrupted("Local storage is blocked by another QuickOps tab. Close other tabs and retry."));
  }).finally(()=>{dbOpening=null});
  return dbOpening;
}
// Preserve database identity/schema and atomicity. A bounded wait cancels the
// transaction itself, not just a Promise. If an acknowledgement was lost after
// commit, the form retains its original ID and retries idempotently.
async function storageTransaction(mode,work,{operation=null,timeout=STORAGE_TIMEOUT}={}){
  operation?.check();
  if(!db)await waitOperation(openDB(),operation);
  operation?.check();
  let tx;
  try{tx=db.transaction(STORE,mode)}
  catch(e){
    if(e?.name!=="InvalidStateError")throw e;
    db=null;await waitOperation(openDB(),operation);operation?.check();tx=db.transaction(STORE,mode);
  }
  return new Promise((resolve,reject)=>{
    let settled=false,result,failure,unsubscribe=()=>{};
    const timer=setTimeout(()=>stop(new QuickOpsInterrupted("Local storage did not respond in time. Please retry.")),timeout);
    function finish(ok,value){if(settled)return;settled=true;clearTimeout(timer);unsubscribe();ok?resolve(value):reject(value)}
    function stop(error){
      if(settled)return;
      // Reject immediately after requesting abort. If commit already happened,
      // abort may throw; a subsequent same-ID retry reconciles that outcome.
      finish(false,error);
      try{tx.abort()}catch{/* transaction may already be complete */}
    }
    tx.oncomplete=()=>finish(true,result);
    tx.onabort=()=>finish(false,failure||tx.error||new QuickOpsInterrupted("Local storage transaction cancelled. Please retry."));
    tx.onerror=()=>stop(failure||tx.error||new Error("Local storage transaction failed"));
    if(operation)unsubscribe=operation.subscribe(stop);
    if(settled)return;
    try{
      work(tx.objectStore(STORE),value=>{result=value},error=>{failure=error;stop(error)},()=>!settled);
    }catch(e){stop(e)}
  });
}
function readStorage(method,key,operation=null){
  return storageTransaction("readonly",(store,done,fail,active)=>{
    const request=key===undefined?store[method]():store[method](key);
    request.onsuccess=()=>{if(active())done(request.result)};
    request.onerror=()=>fail(request.error||new Error("Local storage read failed"));
  },{operation});
}
async function allRecords(){return (await readStorage("getAll"))||[]}
function putRecord(v){return storageTransaction("readwrite",store=>{store.put(v)})}
function deleteRecord(id){return storageTransaction("readwrite",store=>{store.delete(id)})}
function getRecord(id,operation=null){return readStorage("get",id,operation)}
async function storedProjects(){return (await allRecords()).filter(x=>x.kind==="project")}
async function projects(){return (await storedProjects()).filter(p=>!p.deletedAt)}
async function getProject(id,operation=null){if(!id)return null;const p=await getRecord(id,operation);return p?.kind==="project"&&!p.deletedAt?p:null}
// All state transitions involving the project and pending snag stay atomic.
function updateRecovery(projectId, change, operation=null){
  return storageTransaction("readwrite",(store,done,fail,active)=>{
    const pr=store.get(projectId),ur=store.get(SNAG_UNDO_ID);let ran=false;
    function run(){
      if(!active()||ran||pr.readyState!=="done"||ur.readyState!=="done")return;
      ran=true;
      try{operation?.check();if(active())done(change(pr.result,ur.result,store))}catch(e){fail(e)}
    }
    pr.onsuccess=run;ur.onsuccess=run;
    pr.onerror=()=>fail(pr.error||new Error("Project read failed"));ur.onerror=()=>fail(ur.error||new Error("Recovery read failed"));
  },{operation});
}
function safely(fn){return (...args)=>Promise.resolve().then(()=>fn(...args)).catch(e=>{console.error(e);toast("Could not complete the action. Please try again.")})}
function confirmDestructive(title,message,action){
  if(confirmationBusy)return Promise.resolve(false);
  const dialog=$("confirmDialog");
  if(!dialog.showModal)return Promise.resolve(confirm(title+"\n\n"+message));
  confirmationBusy=true;$("confirmTitle").textContent=title;$("confirmMessage").textContent=message;$("confirmAction").textContent=action;
  dialog.returnValue="cancel";
  return new Promise(resolve=>{
    dialog.addEventListener("close",()=>{confirmationBusy=false;resolve(dialog.returnValue==="confirm")},{once:true});
    dialog.showModal();
  });
}
function show(id){$(id).classList.remove("hidden")}
function hide(id){$(id).classList.add("hidden")}
// Shared, token-owned loading screen. Only explicitly approved operations have a minimum duration.
function blockForLoading(blocked){
  if(blocked){
    if(!blockedForLoading.length){
      blockedForLoading=[...document.querySelectorAll("header,main,footer,.modal-backdrop")].map(el=>({el,prior:!!el.inert}));
      for(const item of blockedForLoading)item.el.inert=true;
    }
    $("app").setAttribute("aria-busy","true");
  }else{
    for(const item of blockedForLoading)item.el.inert=item.prior;
    blockedForLoading=[];
    $("app").removeAttribute("aria-busy");
  }
}
function updateLoading(task,detail,percent=null,phase=""){
  if(loadingActive!==task)return;
  $("loadingDetail").textContent=detail;
  const meter=$("loadingProgress"),fill=$("loadingBar"),known=typeof percent==="number"&&Number.isFinite(percent);
  const value=known?Math.max(0,Math.min(100,percent)):0;
  meter.classList.toggle("indeterminate",!known);
  meter.setAttribute("aria-label",phase||"Loading progress");
  if(known){
    fill.style.width=value+"%";
    meter.setAttribute("aria-valuemin","0");meter.setAttribute("aria-valuemax","100");meter.setAttribute("aria-valuenow",String(Math.round(value)));
    $("loadingPercent").textContent=(phase?phase+" · ":"")+Math.round(value)+"%";
    show("loadingPercent");
  }else{
    fill.style.width="";
    meter.removeAttribute("aria-valuenow");meter.removeAttribute("aria-valuemin");meter.removeAttribute("aria-valuemax");
    hide("loadingPercent");
  }
}
function beginLoading(title,detail,delay=140,minVisible=0){
  clearTimeout(loadingShowTimer);
  const task={id:++loadingSerial,title,minVisible,visibleAt:null,completion:null};loadingActive=task;
  const screen=$("loadingScreen");
  $("loadingTitle").textContent=title;show("loadingProgress");hide("startupRetry");
  updateLoading(task,detail);
  const reveal=()=>{
    if(loadingActive!==task)return;
    show("loadingScreen");
    // Flush layout before applying transition on a previously hidden screen.
    void screen.offsetWidth;
    screen.classList.add("loading-visible");screen.setAttribute("aria-hidden","false");blockForLoading(true);
    task.visibleAt=loadingNow();
  };
  if(delay===0||minVisible>0||screen.classList.contains("loading-visible")||blockedForLoading.length)reveal();else loadingShowTimer=setTimeout(reveal,delay);
  return task;
}
// Resolve only after the approved minimum has elapsed and the screen has faded.
// A superseded task may never release or hide a newer task's overlay.
function finishLoading(task,{success=true,detail="Ready."}={}){
  if(loadingActive!==task)return Promise.resolve();
  if(task.completion)return task.completion;
  task.completion=(async()=>{
    clearTimeout(loadingShowTimer);
    const screen=$("loadingScreen"),wasVisible=task.visibleAt!==null&&screen.classList.contains("loading-visible");
    // Wait only for the remaining visible time. Do not add delay to long work
    // or to a failed operation. Completion is reported only after real work.
    if(success&&wasVisible&&task.minVisible>0){
      const remaining=task.minVisible-(loadingNow()-task.visibleAt);
      if(remaining>0){
        updateLoading(task,detail,100,"Complete");
        while(loadingActive===task&&loadingNow()-task.visibleAt<task.minVisible){
          await loadingWait(Math.max(1,Math.ceil(task.minVisible-(loadingNow()-task.visibleAt))));
        }
      }
    }
    if(loadingActive!==task)return;
    screen.classList.remove("loading-visible");
    // Keep interaction blocked until the fade ends, then release the app.
    if(wasVisible){const fade=loadingFadeTime();if(fade>0)await loadingWait(fade)}
    if(loadingActive!==task)return;
    loadingActive=null;
    screen.setAttribute("aria-hidden","true");hide("loadingScreen");blockForLoading(false);
  })();
  return task.completion;
}
function startupFailure(task,e){
  console.error("QuickOps startup failed",e);
  if(loadingActive!==task)return;
  $("loadingTitle").textContent="Unable to open QuickOps";
  $("loadingDetail").textContent="Could not access local storage. Retry without clearing your app data. "+(e?.message||"");
  hide("loadingProgress");hide("loadingPercent");show("startupRetry");
  loadingActive=null;
}
const yieldToUI=()=>new Promise(resolve=>setTimeout(resolve,0));
function dismissToast(){
  clearTimeout(toastTimer);toastTimer=null;toastSnagUndo=null;
  hide("toast");const button=$("toastUndoBtn");button.classList.add("hidden");button.onclick=null;
}
function toast(msg,undo=null,{snagUndo=null}={}){
  // Never display a snag deletion shortcut outside its active register,
  // or renew the same five-second Undo interval during a re-render.
  if(snagUndo&&!canShowSnagUndo(snagUndo))return;
  dismissToast();toastSnagUndo=snagUndo;
  $("toastMessage").textContent=msg;
  const button=$("toastUndoBtn");button.disabled=false;button.classList.toggle("hidden",!undo);
  button.onclick=undo?safely(async()=>{button.disabled=true;try{await undo()}finally{button.disabled=false}}):null;
  show("toast");
  toastTimer=setTimeout(dismissToast,snagUndo?snagUndoRemaining(snagUndo):undo?10000:3500);
}
// The entry form is the sole scroll owner while it is open. A fixed body
// with a saved scroll offset works around iOS Safari's overflow:hidden
// scroll chaining and preserves the user's position in a long register.
function lockSnagPage(){
  if(snagPageLock)return;
  const root=document.documentElement;
  const x=window.scrollX||0,y=window.scrollY||0;
  snagPageLock={x,y};
  root.style.setProperty("--snag-page-offset",(-y)+"px");
  root.classList.add("snag-page-locked");
}
function unlockSnagPage(){
  if(!snagPageLock)return;
  const saved=snagPageLock;
  snagPageLock=null;snagTouch=null;
  const root=document.documentElement,overlay=$("snagModal");
  root.classList.remove("snag-page-locked");
  root.style.removeProperty("--snag-page-offset");
  for(const name of ["--snag-viewport-height","--snag-viewport-width","--snag-viewport-top","--snag-viewport-left"])overlay.style.removeProperty(name);
  window.scrollTo(saved.x,saved.y);
}
function resizeSnagViewport(keepFocus=true){
  if(!snagPageLock||$("snagModal").classList.contains("hidden"))return;
  const overlay=$("snagModal"),form=$("snagForm");
  if(typeof window.matchMedia==="function"&&!window.matchMedia(SNAG_MOBILE_QUERY).matches)return;
  const viewport=window.visualViewport;
  // The normal-scale visual viewport shrinks when the iPhone keyboard
  // appears. Respect intentional accessibility zoom rather than globally
  // disabling zoom or changing the document viewport configuration.
  if(viewport&&Math.abs((viewport.scale||1)-1)>0.02)return;
  const h=viewport?.height||window.innerHeight,w=viewport?.width||window.innerWidth;
  if(h>0)overlay.style.setProperty("--snag-viewport-height",h+"px");
  if(w>0)overlay.style.setProperty("--snag-viewport-width",w+"px");
  overlay.style.setProperty("--snag-viewport-top",Math.max(0,viewport?.offsetTop||0)+"px");
  overlay.style.setProperty("--snag-viewport-left",Math.max(0,viewport?.offsetLeft||0)+"px");
  // Do not call scrollIntoView() on the document. If a keyboard hides the
  // focused field, adjust only the form's vertical scroll offset.
  const focused=document.activeElement;
  if(keepFocus&&focused&&form.contains(focused)&&focused.matches("input:not([type=file]),textarea,select")){
    const inputRect=focused.getBoundingClientRect(),formRect=form.getBoundingClientRect(),gap=12;
    if(inputRect.bottom>formRect.bottom-gap)form.scrollTop+=inputRect.bottom-formRect.bottom+gap;
    else if(inputRect.top<formRect.top+gap)form.scrollTop-=formRect.top+gap-inputRect.top;
  }
}
function scheduleSnagViewport(){
  if(!snagPageLock||snagViewportFrame)return;
  snagViewportFrame=requestAnimationFrame(()=>{snagViewportFrame=0;resizeSnagViewport()});
}
function resetSnagFormScroll(){
  const form=$("snagForm"),overlay=$("snagModal"),session=snagFormSession;
  form.scrollTop=0;form.scrollLeft=0;overlay.scrollTop=0;overlay.scrollLeft=0;
  resizeSnagViewport(false);
  // Repeat once after layout; never reset the form when returning from the
  // camera/photo picker or merely resizing the keyboard.
  requestAnimationFrame(()=>{
    if(!snagPageLock||snagFormSession!==session||overlay.classList.contains("hidden"))return;
    form.scrollTop=0;form.scrollLeft=0;overlay.scrollTop=0;overlay.scrollLeft=0;
  });
}
function startSnagTouch(e){
  if(e.touches.length!==1){snagTouch=null;return}
  snagTouch={x:e.touches[0].clientX,y:e.touches[0].clientY};
}
function containSnagTouch(e){
  if(!snagPageLock||!snagTouch||e.touches.length!==1)return;
  const touch=e.touches[0],dx=touch.clientX-snagTouch.x,dy=touch.clientY-snagTouch.y;
  snagTouch={x:touch.clientX,y:touch.clientY};
  // Native fields retain their own selection/picker gestures.
  if(e.target.closest?.("input,textarea,select,[contenteditable]"))return;
  const form=$("snagForm");
  if(!form.contains(e.target)){if(e.cancelable)e.preventDefault();return}
  if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>2){if(e.cancelable)e.preventDefault();return}
  // Fallback for older iOS versions without overscroll-behavior.
  const atTop=form.scrollTop<=0,atBottom=form.scrollTop+form.clientHeight>=form.scrollHeight-1;
  if((atTop&&dy>0)||(atBottom&&dy<0)){if(e.cancelable)e.preventDefault()}
}
function modal(id,on=true){
  if(id==="snagModal"){
    if(on){
      const fresh=$("snagModal").classList.contains("hidden");
      if(fresh){lockSnagPage();show(id);resetSnagFormScroll()}
      else show(id);
      scheduleFloatingAdd();return;
    }
    if(saveAttempt&&snagFormSession&&!snagFormSession.saved){
      stopSnagSave();return; // keep draft/record ID; do not discard on the first click
    }
    const focused=document.activeElement;
    if(focused&&$("snagForm").contains(focused))focused.blur?.();
    stopCamera();photoPickSessions.clear();
    snagFormSession=null;hideCopyLast();hide(id);unlockSnagPage();
    clearFormPhotos();setSaveStatus("");scheduleFloatingAdd();return;
  }
  if(id==="viewModal"&&!on){++viewRequest;clearViewedPhotos()}
  on?show(id):hide(id);scheduleFloatingAdd();
}
function clearViewedPhotos(){
  const content=$("viewContent");content.replaceChildren();
  for(const url of viewPhotoUrls)URL.revokeObjectURL(url);
  viewPhotoUrls=[];
  for(const id of ["deleteSnagBtn","editSnagBtn","markClosedBtn"])$(id).onclick=null;
}
function openPhoto(blob){
  if(!blob)return "";
  const url=URL.createObjectURL(blob);viewPhotoUrls.push(url);return url;
}
function statusOf(s){return s.status||"Open"}
function priorityClass(p){return String(p||"Medium").toLowerCase().replace(/[^a-z]/g,"")}
function serial(n){return String(n).padStart(3,"0")}
const CATEGORIES=["HVAC","ELECTRICAL","PLUMBING","CIVIL","MECHANICAL","FLS","CBES","OTHERS","SPECIALIST","FACADE"];
function normalizedCategory(value){const v=String(value||"").toUpperCase();if(CATEGORIES.includes(v))return v;if(["BMS","CBS","SPECIALISED","SPECIALIZED"].includes(v))return "SPECIALIST";if(v==="OTHER")return "OTHERS";return "OTHERS"}
function normalizedPriority(value){return String(value||"").toLowerCase()==="critical"?"High":(["Low","Medium","High"].find(x=>x.toLowerCase()===String(value||"").toLowerCase())||"Medium")}
function trashSnags(project){return Array.isArray(project?.snagTrash)?project.snagTrash:[]}
function allProjectSnags(project){return [...(Array.isArray(project?.snags)?project.snags:[]),...trashSnags(project)]}
function reserveSerials(project){
  project.lastSerialNumber=allProjectSnags(project).reduce((max,s)=>Math.max(max,Number(s.serialNumber)||0),Math.max(0,Number(project.lastSerialNumber)||0));
}
function undoSnagId(undo){return undo?.snagId||undo?.snag?.id||null}
async function migrateLegacyUndo(){
  const pending=await getRecord(SNAG_UNDO_ID);
  if(!pending?.snag)return;
  await updateRecovery(pending.projectId,(p,undo,store)=>{
    if(!undo?.snag)return;
    if(!p||p.kind!=="project"){console.warn("Legacy undo has no matching project; leaving it intact.");return}
    const snag=undo.snag;
    if(!Array.isArray(p.snagTrash))p.snagTrash=[];
    const priorActive=p.snags.find(s=>s.id===snag.id);
    const priorTrash=p.snagTrash.find(s=>s.id===snag.id);
    const prior=priorActive||priorTrash;
    const same=prior&&snagFingerprint(prior)===snagFingerprint(snag)&&
      (!prior.originalPhoto||!snag.originalPhoto||photoSignature(prior.originalPhoto)===photoSignature(snag.originalPhoto))&&
      (!prior.closedPhoto||!snag.closedPhoto||photoSignature(prior.closedPhoto)===photoSignature(snag.closedPhoto));
    if(same){
      // If a legacy backup already restored this exact snag, keep its locally
      // active placement and fill missing photos, rather than creating duplicates.
      if(!prior.originalPhoto&&snag.originalPhoto)prior.originalPhoto=snag.originalPhoto;
      if(!prior.closedPhoto&&snag.closedPhoto)prior.closedPhoto=snag.closedPhoto;
      reserveSerials(p);store.put(p);
      if(priorActive){store.delete(SNAG_UNDO_ID);return}
      const {snag:legacy,...pointer}=undo;store.put({...pointer,snagId:prior.id});return;
    }
    reserveSerials(p);
    const migrated={...snag,deletedAt:undo.deletedAt||Date.now(),trashIndex:Number.isInteger(undo.index)?undo.index:p.snags.length};
    // An unusual legacy import may have added a conflicting copy. Preserve both.
    if(prior){migrated.id=uid();migrated.importedFromSnagId=snag.id}
    if(allProjectSnags(p).some(s=>Number(s.serialNumber)===Number(migrated.serialNumber)))migrated.serialNumber=nextSerial(p);
    p.snagTrash.push(migrated);reserveSerials(p);store.put(p);
    const {snag:legacy,...pointer}=undo;store.put({...pointer,snagId:migrated.id});
  });
}
async function migrateLegacyValues(){for(const p of await storedProjects()){let changed=false;for(const s of allProjectSnags(p)){const c=normalizedCategory(s.trade),pr=normalizedPriority(s.priority);if(s.trade!==c){s.trade=c;changed=true}if(s.priority!==pr){s.priority=pr;changed=true}for(const field of ["originalPhoto","closedPhoto"]){if(typeof s[field]==="string"&&s[field].startsWith("data:image/")){try{s[field]=await (await fetch(s[field])).blob();changed=true}catch(err){console.warn("Legacy photo conversion failed",field,err)}}}}if(changed)await putRecord(p)}}

function setNav(active){
  const inside=active==="project"||active==="snagTrash";
  $("workspaceNav").classList.toggle("hidden",inside);
  $("projectNav").classList.toggle("hidden",active!=="project");
  for(const [id,selected] of [["navProjects",active==="projects"],["navTrash",active==="trash"]]){
    if(selected)$(id).setAttribute("aria-current","page");else $(id).removeAttribute("aria-current");
  }
}
function updateTrashBadge(count){$("trashBadge").textContent=count;$("trashBadge").classList.toggle("hidden",!count)}
function updateSnagTrashBadge(project){const count=trashSnags(project).length;$("snagTrashBadge").textContent=count;$("snagTrashBadge").classList.toggle("hidden",!count)}
function snagUndoRemaining(pending,now=Date.now()){
  const deletedAt=Number(pending?.deletedAt);
  if(!Number.isFinite(deletedAt)||deletedAt<=0||now<deletedAt)return 0;
  return Math.max(0,SNAG_UNDO_MS-(now-deletedAt));
}
function snagUndoContext(projectId){
  return !!projectId&&activeProjectId===projectId&&
    !$("detailScreen").classList.contains("hidden")&&
    !$("projectRegister").classList.contains("hidden");
}
function canShowSnagUndo(pending){
  return !!pending&&snagUndoContext(pending.projectId)&&snagUndoRemaining(pending)>0;
}
function clearSnagUndoBar(){
  clearTimeout(snagUndoTimer);snagUndoTimer=null;visibleSnagUndo=null;
  hide("snagUndoBar");const button=$("snagUndoBtn");button.disabled=true;button.onclick=null;
}
function dismissSnagUndoUI(){
  ++recoveryRenderRequest;clearSnagUndoBar();
  if(toastSnagUndo)dismissToast();
}
async function renderRecoveryBar(prefetched=null){
  const request=navigationRequest,render=++recoveryRenderRequest;
  clearSnagUndoBar();
  if(!snagUndoContext(activeProjectId)){if(toastSnagUndo)dismissToast();return}
  const pending=await getRecord(SNAG_UNDO_ID);
  if(navigationRequest!==request||recoveryRenderRequest!==render)return;
  if(!canShowSnagUndo(pending)){if(toastSnagUndo)dismissToast();return}
  const project=prefetched?.id===pending.projectId?prefetched:await getProject(pending.projectId);
  if(navigationRequest!==request||recoveryRenderRequest!==render)return;
  const snag=project&&trashSnags(project).find(s=>s.id===undoSnagId(pending));
  if(!snag||!canShowSnagUndo(pending)){if(toastSnagUndo)dismissToast();return}
  if(toastSnagUndo&&toastSnagUndo.token!==pending.token)dismissToast();
  visibleSnagUndo=pending;
  $("snagUndoText").textContent="Snag "+serial(snag.serialNumber)+" moved to Snag Trash";
  const button=$("snagUndoBtn");button.disabled=false;
  button.onclick=safely(()=>undoLastSnag(pending.token));
  show("snagUndoBar");
  // One absolute deadline based on the stored deletion time: returning to
  // this project or refreshing cannot restart the countdown.
  snagUndoTimer=setTimeout(()=>{
    if(visibleSnagUndo?.token===pending.token)clearSnagUndoBar();
    if(toastSnagUndo?.token===pending.token)dismissToast();
  },snagUndoRemaining(pending));
}
function recheckSnagUndoVisibility(){
  if(visibleSnagUndo&&!canShowSnagUndo(visibleSnagUndo))clearSnagUndoBar();
  if(toastSnagUndo&&!canShowSnagUndo(toastSnagUndo))dismissToast();
}
function cancelProjectTransition(){
  dismissSnagUndoUI();
  clearTimeout(projectTransitionTimer);clearTimeout(projectLoadTimer);
  projectTransitionTimer=projectLoadTimer=null;openingTile=false;
  $("projectsScreen").classList.remove("project-leaving");$("projectsScreen").inert=false;
  $("detailScreen").classList.remove("project-entering");$("projectRegister").classList.remove("register-ready");
  hide("projectLoadBar");
  document.querySelectorAll(".project-card-wrap.is-opening").forEach(card=>card.classList.remove("is-opening"));
}
async function renderProjects(){
  const request=++navigationRequest;cancelProjectTransition();releaseRegister();
  activeProjectId=null;activeSnagId=null;hide("snagTrashScreen");scheduleFloatingAdd();
  hide("trashScreen");hide("detailScreen");show("projectsScreen");setNav("projects");
  const list=$("projectList");list.innerHTML="";
  const stored=await storedProjects();if(request!==navigationRequest)return;const ps=stored.filter(p=>!p.deletedAt).sort((a,b)=>b.createdAt-a.createdAt);
  updateTrashBadge(stored.length-ps.length);
  const allSnags=ps.flatMap(p=>p.snags||[]),closedTotal=allSnags.filter(s=>statusOf(s)==="Closed").length;
  $("overviewTotal").textContent=serial(allSnags.length);$("overviewOpen").textContent=serial(allSnags.length-closedTotal);$("overviewClosed").textContent=serial(closedTotal);
  const query=$("projectSearch").value.trim().toLocaleLowerCase();
  const filtered=ps.filter(p=>!query||[p.name,p.location].some(v=>String(v||"").toLocaleLowerCase().includes(query)));
  $("emptyProjects").classList.toggle("hidden",filtered.length>0);
  $("emptyProjects").querySelector("h3").textContent=ps.length?"No matching projects":"No projects yet";
  $("emptyProjects").querySelector("p").textContent=ps.length?"Try another search.":"Create your first project to start recording snags.";
  filtered.forEach(p=>{
    const snags=p.snags||[],open=snags.filter(s=>statusOf(s)!=="Closed").length,closed=snags.length-open,percent=snags.length?Math.round(closed/snags.length*100):0;
    const card=document.createElement("article");card.className="project-card-wrap";
    card.innerHTML=`<button type="button" class="project-card-open"><h3 class="project-title-line"><span>${esc(p.name)}</span>${UI_ICONS.right}</h3><p class="project-location-line">${UI_ICONS.pin}<span>${esc(p.location||"Project location not specified")}</span></p><div class="card-bottom"><span><b>${snags.length}</b> Total</span><span><b>${open}</b> Open</span><span><b>${closed}</b> Closed</span></div><div class="project-progress"><span class="progress-track" aria-hidden="true"><span class="progress-fill" style="width:${percent}%"></span></span><span>${percent}% closed</span></div></button><div class="project-actions"><button type="button" class="project-edit">${UI_ICONS.edit} Edit project</button><button type="button" class="project-delete">${UI_ICONS.trash} Delete project</button></div>`;
    // Card handlers retain a small summary, not the complete project/photo collection.
    const meta={id:p.id,name:p.name,location:p.location,snagCount:allProjectSnags(p).length};
    card.querySelector(".project-card-open").onclick=safely(()=>openProjectFromTile(meta,card));
    card.querySelector(".project-edit").onclick=()=>openProjectForm(meta);
    card.querySelector(".project-delete").onclick=safely(()=>deleteProject(meta));
    list.appendChild(card);
  });
  await renderRecoveryBar();
}
async function renderTrash(){
  const request=++navigationRequest;cancelProjectTransition();releaseRegister();
  activeProjectId=null;activeSnagId=null;hide("snagTrashScreen");scheduleFloatingAdd();
  hide("detailScreen");hide("projectsScreen");show("trashScreen");setNav("trash");
  const items=(await storedProjects()).filter(p=>p.deletedAt).sort((a,b)=>b.deletedAt-a.deletedAt);if(request!==navigationRequest)return;
  updateTrashBadge(items.length);$("trashCount").textContent=items.length+" deleted project"+(items.length===1?"":"s");
  $("emptyTrashBtn").disabled=!items.length;$("emptyTrash").classList.toggle("hidden",items.length>0);
  const list=$("trashList");list.replaceChildren();
  for(const p of items){
    const snags=allProjectSnags(p),photoCount=snags.reduce((n,s)=>n+Number(!!s.originalPhoto)+Number(!!s.closedPhoto),0);
    const card=document.createElement("article");card.className="project-card-wrap trash-card";
    card.innerHTML=`<h3>${esc(p.name)}</h3><p>${snags.length} snags · ${photoCount} photos · Deleted ${esc(new Date(p.deletedAt).toLocaleDateString())}</p><div class="project-actions"><button type="button" class="trash-restore">${UI_ICONS.restore} Restore</button><button type="button" class="trash-permanent">${UI_ICONS.trash} Delete permanently</button></div>`;
    const meta={id:p.id,name:p.name};
    card.querySelector(".trash-restore").onclick=safely(()=>restoreProject(meta.id));
    card.querySelector(".trash-permanent").onclick=safely(()=>permanentDeleteProject(meta));
    list.appendChild(card);
  }
  await renderRecoveryBar();
}
async function refreshCurrentScreen(prefetched=null){
  if(!$("snagTrashScreen").classList.contains("hidden"))return renderSnagTrash(activeProjectId);
  if(!$("trashScreen").classList.contains("hidden"))return renderTrash();
  if(!$("detailScreen").classList.contains("hidden")){
    const id=activeProjectId,request=navigationRequest,p=prefetched?.id===id?prefetched:await getProject(id);
    if(request!==navigationRequest||id!==activeProjectId)return;
    if(p){const render=renderSnagRequest+1;await renderSnags(p);if(request===navigationRequest&&render===renderSnagRequest)await renderRecoveryBar(p);return}
  }
  return renderProjects();
}
function openProjectForm(project=null){
  projectEditId=project?.id||null;
  $("projectModalTitle").textContent=project?"Edit project":"Create project";
  $("saveProjectBtn").textContent=project?"Save changes":"Create project";
  $("projectName").value=project?.name||"";$("projectPlace").value=project?.location||"";
  modal("projectModal");
}
async function deleteProject(project){
  const count=project.snagCount??allProjectSnags(project).length;
  if(!await confirmDestructive("Delete project?",`Move “${project.name}” and its ${count} snag${count===1?"":"s"}, including photographs, to Trash? You can restore it later.`,"Delete project"))return;
  const moved=await updateRecovery(project.id,(p,undo,store)=>{
    if(!p||p.kind!=="project"||p.deletedAt)return false;
    p.deletedAt=Date.now();store.put(p);return true;
  });
  if(!moved)return;
  await renderProjects();toast("Project moved to Trash",()=>restoreProject(project.id));
}
async function restoreProject(id){
  const restored=await updateRecovery(id,(p,undo,store)=>{
    if(!p||p.kind!=="project"||!p.deletedAt)return false;
    delete p.deletedAt;store.put(p);return true;
  });
  await refreshCurrentScreen();
  if(restored)toast("Project restored with all snags and photographs.");
  else toast("Project is no longer in Trash.");
}
async function permanentDeleteProject(project){
  if(!await confirmDestructive("Permanently delete project?",`“${project.name}” and all its snags and photographs will be permanently removed from this device. This cannot be undone.`,"Delete permanently"))return;
  const removed=await updateRecovery(project.id,(p,undo,store)=>{
    if(!p||p.kind!=="project"||!p.deletedAt)return false;
    store.delete(p.id);if(undo?.projectId===p.id)store.delete(SNAG_UNDO_ID);return true;
  });
  await refreshCurrentScreen();
  toast(removed?"Project permanently deleted.":"Project is no longer in Trash.");
}
async function emptyTrash(){
  const count=(await storedProjects()).filter(p=>p.deletedAt).length;
  if(!count||!await confirmDestructive("Empty Trash?",`Permanently delete all ${count} project${count===1?"":"s"} in Trash, including snags and photos? This cannot be undone.`,"Empty Trash"))return;
  await storageTransaction("readwrite",(store,done,fail,active)=>{
    const r=store.getAll();
    r.onsuccess=()=>{if(!active())return;try{
      const items=r.result.filter(p=>p.kind==="project"&&p.deletedAt),ids=new Set(items.map(p=>p.id));
      for(const p of items)store.delete(p.id);
      const undo=r.result.find(p=>p.id===SNAG_UNDO_ID);
      if(undo&&ids.has(undo.projectId))store.delete(SNAG_UNDO_ID);
    }catch(e){fail(e)}};
    r.onerror=()=>fail(r.error||new Error("Trash read failed"));
  },{timeout:120000});
  await renderTrash();toast("Trash emptied.");
}
async function deleteSnag(projectId,snagId){
  const removed=await updateRecovery(projectId,(p,undo,store)=>{
    if(!p||p.kind!=="project"||p.deletedAt)return null;
    const index=p.snags.findIndex(s=>s.id===snagId);
    if(index<0)return null;
    if(!Array.isArray(p.snagTrash))p.snagTrash=[];
    const snag=p.snags[index];
    // Active and trashed snags share a serial namespace and retain photos.
    reserveSerials(p);
    p.snags.splice(index,1);
    const deletedAt=Date.now();
    p.snagTrash.push({...snag,deletedAt,trashIndex:index});
    const pending={id:SNAG_UNDO_ID,kind:"snagUndo",projectId:p.id,snagId:snag.id,deletedAt,token:uid()};
    store.put(p);store.put(pending);return {...pending,serialNumber:snag.serialNumber};
  });
  if(!removed)return;
  modal("viewModal",false);
  await refreshCurrentScreen();
  if(canShowSnagUndo(removed)&&visibleSnagUndo?.token===removed.token)
    toast("Snag "+serial(removed.serialNumber)+" moved to Snag Trash",()=>undoLastSnag(removed.token),{snagUndo:removed});
}
// Restore a single trashed record without touching its photographs, dates,
// details or serial, except for a malformed legacy collision.
function restoreTrashedRecord(p,snagId,undo,store){
  if(!p||p.kind!=="project")return "missing";
  if(p.deletedAt)return "project-trash";
  const list=trashSnags(p),index=list.findIndex(s=>s.id===snagId);
  if(index<0)return "missing";
  const {deletedAt,trashIndex,...snag}=list[index];
  if(p.snags.some(s=>s.id===snag.id)){
    // This cannot occur normally; don't remove a second copy with differing data.
    return "conflict";
  }
  reserveSerials(p);
  if(p.snags.some(s=>Number(s.serialNumber)===Number(snag.serialNumber)))snag.serialNumber=nextSerial(p);
  p.snagTrash.splice(index,1);
  p.snags.splice(Number.isInteger(trashIndex)?Math.max(0,Math.min(trashIndex,p.snags.length)):p.snags.length,0,snag);
  reserveSerials(p);store.put(p);
  if(undo?.projectId===p.id&&undoSnagId(undo)===snagId)store.delete(SNAG_UNDO_ID);
  return "restored";
}
async function restoreSnag(projectId,snagId){
  const result=await updateRecovery(projectId,(p,undo,store)=>restoreTrashedRecord(p,snagId,undo,store));
  await refreshCurrentScreen();
  toast(result==="restored"?"Snag restored with its photographs.":result==="project-trash"?"Restore the project from Project Trash first.":result==="conflict"?"The snag is already active. Its Trash copy was retained.":"Snag is no longer in Trash.");
}
async function undoLastSnag(expectedToken=null){
  // Capture the user's click time. A valid click within five seconds is
  // honored even if the storage transaction completes a little later.
  const clickedAt=Date.now(),projectId=activeProjectId;
  if(!snagUndoContext(projectId))return;
  const pending=await getRecord(SNAG_UNDO_ID);
  if(!pending||pending.projectId!==projectId||(expectedToken&&pending.token!==expectedToken))return;
  if(!snagUndoRemaining(pending,clickedAt)){
    if(visibleSnagUndo?.token===pending.token)clearSnagUndoBar();
    if(toastSnagUndo?.token===pending.token)dismissToast();
    if(snagUndoContext(projectId))toast("Undo period ended. Restore the snag from Snag Trash.");
    return;
  }
  const result=await updateRecovery(projectId,(p,undo,store)=>{
    if(!undo||undo.token!==pending.token||undo.projectId!==projectId)return "replaced";
    if(!snagUndoRemaining(undo,clickedAt))return "expired";
    return restoreTrashedRecord(p,undoSnagId(undo),undo,store);
  });
  await refreshCurrentScreen();
  if(snagUndoContext(projectId))toast(result==="restored"?"Snag restored.":result==="expired"?"Undo period ended. Restore the snag from Snag Trash.":result==="project-trash"?"Restore its project from Trash first.":result==="conflict"?"The snag is already active. Its Trash copy was retained.":"No matching snag deletion to undo.");
}
async function permanentDeleteSnag(projectId,snagId){
  const p=await getProject(projectId),s=trashSnags(p).find(item=>item.id===snagId);
  if(!s)return;
  if(!await confirmDestructive("Permanently delete snag?", "Snag "+serial(s.serialNumber)+" and its photographs will be permanently removed from this device. This cannot be undone.","Delete permanently"))return;
  const removed=await updateRecovery(projectId,(project,undo,store)=>{
    if(!project||project.deletedAt)return false;
    const list=trashSnags(project),i=list.findIndex(item=>item.id===snagId);
    if(i<0)return false;
    reserveSerials(project);project.snagTrash.splice(i,1);store.put(project);
    if(undo?.projectId===project.id&&undoSnagId(undo)===snagId)store.delete(SNAG_UNDO_ID);
    return true;
  });
  await refreshCurrentScreen();toast(removed?"Snag permanently deleted.":"Snag is no longer in Trash.");
}
async function renderSnagTrash(projectId=activeProjectId){
  if(!projectId)return renderProjects();
  const request=++navigationRequest;cancelProjectTransition();releaseRegister();
  const project=await getProject(projectId);
  if(request!==navigationRequest)return;
  if(!project)return renderProjects();
  activeProjectId=projectId;activeSnagId=null;
  hide("projectsScreen");hide("detailScreen");hide("trashScreen");show("snagTrashScreen");setNav("snagTrash");
  const list=trashSnags(project).slice().sort((a,b)=>(b.deletedAt||0)-(a.deletedAt||0)),el=$("snagTrashList");
  $("snagTrashProject").textContent=project.name;
  $("snagTrashCount").textContent=list.length+" deleted";$("emptySnagTrash").classList.toggle("hidden",list.length>0);el.replaceChildren();
  updateSnagTrashBadge(project);
  for(const s of list){
    const card=document.createElement("article");card.className="snag-trash-card";
    const summary=[s.floor,s.assetLocation,normalizedCategory(s.trade)].filter(Boolean).join(" · ");
    const photoCount=Number(!!s.originalPhoto)+Number(!!s.closedPhoto);
    card.innerHTML='<div class="trash-record-heading"><span class="snag-num">'+serial(s.serialNumber)+'</span><div class="snag-main"><strong>'+esc(s.description||s.assetDetails||"Snag")+'</strong><small>'+esc(summary)+'</small><small>'+photoCount+' photo'+(photoCount===1?"":"s")+' · '+esc(s.deletedAt?new Date(s.deletedAt).toLocaleDateString():"Deleted")+'</small></div><span class="pill">Deleted</span></div><div class="trash-record-actions"><button type="button" class="secondary snag-restore">'+UI_ICONS.restore+' Restore</button><button type="button" class="danger snag-permanent">Delete permanently</button></div>';
    const id=s.id;
    card.querySelector(".snag-restore").onclick=safely(()=>restoreSnag(projectId,id));
    card.querySelector(".snag-permanent").onclick=safely(()=>permanentDeleteSnag(projectId,id));
    el.appendChild(card);
  }
  await renderRecoveryBar();
}
function fieldKey(value){const clean=String(value??"").trim().toLocaleLowerCase();return clean?"v:"+clean:"blank"}
function optionValues(snags,key){
  const values=new Map();
  for(const snag of snags){const raw=String(snag[key]??"").trim(),value=fieldKey(raw);if(!values.has(value))values.set(value,raw||"Not specified")}
  return [...values.entries()].sort((a,b)=>a[1].localeCompare(b[1],undefined,{numeric:true,sensitivity:"base"}));
}
function fillFilterOptions(id,snags,key,allLabel){
  const el=$(id),prev=el.value||"",values=optionValues(snags,key);
  const opts=[new Option(allLabel,""),...values.map(([value,label])=>new Option(label,value))];
  if(prev&&!values.some(([v])=>v===prev))opts.push(new Option(prev==="blank"?"Not specified":prev.slice(2),prev));
  el.replaceChildren(...opts);el.value=prev;
}
function setFilterPanel(open){
  $("filterPanel").classList.toggle("hidden",!open);$("filterToggle").setAttribute("aria-expanded",String(open));
}
function clearFilters(){
  snagFilters={...DEFAULT_FILTERS};
  for(const [key,id] of Object.entries(FILTER_FIELDS))$(id).value=snagFilters[key];
  hide("filterError");
}
function readFilterDraft(){
  return Object.fromEntries(Object.entries(FILTER_FIELDS).map(([key,id])=>[key,$(id).value.trim()]));
}
function filterSnags(snags,filters){
  const terms=filters.query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const rows=snags.filter(s=>{
    const day=String(s.date??"").slice(0,10);
    if(filters.from&&(!day||day<filters.from))return false;
    if(filters.to&&(!day||day>filters.to))return false;
    if(filters.category&&normalizedCategory(s.trade)!==filters.category)return false;
    if(filters.floor&&fieldKey(s.floor)!==filters.floor)return false;
    if(filters.location&&fieldKey(s.assetLocation)!==filters.location)return false;
    if(filters.priority&&normalizedPriority(s.priority)!==filters.priority)return false;
    if(filters.status&&statusOf(s)!==filters.status)return false;
    const haystack=[serial(s.serialNumber),s.serialNumber,s.assetDetails,s.description,s.proposedAction,s.trade,s.floor,s.assetLocation,day,s.priority,statusOf(s)].map(v=>String(v??"")).join(" ").toLocaleLowerCase();
    return terms.every(term=>haystack.includes(term));
  });
  const number=(a,b)=>(Number(a.serialNumber)||0)-(Number(b.serialNumber)||0);
  const date=(a,b)=>String(a.date||"").localeCompare(String(b.date||""));
  return rows.sort((a,b)=>filters.sort==="serialDesc"?number(b,a):filters.sort==="dateDesc"?(date(b,a)||number(a,b)):filters.sort==="dateAsc"?(date(a,b)||number(a,b)):number(a,b));
}
function activeFilterCount(filters){return Object.keys(DEFAULT_FILTERS).filter(key=>key!=="sort"&&!!filters[key]).length}
async function applySnagFilters(event){
  event.preventDefault();
  const draft=readFilterDraft();
  if(draft.from&&draft.to&&draft.from>draft.to){$("filterError").textContent="From date must be on or before To date.";show("filterError");return}
  snagFilters=draft;hide("filterError");setFilterPanel(false);await renderSnags();
}
async function openProjectFromTile(project,card){
  if(openingTile)return;
  await openProject(project.id,{summary:project,card,animated:true});
}
async function openProject(id,{summary=null,card=null,animated=false,keepFilters=false}={}){
  const request=++navigationRequest;cancelProjectTransition();releaseRegister();
  const animate=animated&&card&&!(typeof window.matchMedia==="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  openingTile=true;activeProjectId=id;activeSnagId=null;
  if(!keepFilters){clearFilters();setFilterPanel(false)}
  hide("snagUndoBar");hide("trashScreen");hide("snagTrashScreen");hide("projectRegister");hide("projectLoadBar");
  $("projectTitle").textContent=summary?summary.name:"Project";
  $("projectLocation").textContent=summary?.location||"";
  $("navSnagTrash").disabled=true;show("detailScreen");setNav("project");
  if(animate){
    const home=$("projectsScreen"),detail=$("detailScreen");
    home.inert=true;home.classList.add("project-leaving");card.classList.add("is-opening");detail.classList.add("project-entering");
    projectTransitionTimer=setTimeout(()=>{
      if(request!==navigationRequest)return;
      hide("projectsScreen");home.classList.remove("project-leaving");home.inert=false;card.classList.remove("is-opening");detail.classList.remove("project-entering");projectTransitionTimer=null;window.scrollTo(0,0);scheduleFloatingAdd();
    },PROJECT_MOTION);
  }else {hide("projectsScreen");window.scrollTo(0,0)}
  projectLoadTimer=setTimeout(()=>{if(request===navigationRequest)show("projectLoadBar")},PROJECT_LOAD_DELAY);
  try{
    const p=await getProject(id);
    if(request!==navigationRequest)return;
    if(!p){await renderProjects();return}
    $("projectTitle").textContent=p.name;$("projectLocation").textContent=p.location||"";
    await renderSnags(p);
    if(request!==navigationRequest)return;
    clearTimeout(projectLoadTimer);projectLoadTimer=null;hide("projectLoadBar");
    $("projectRegister").classList.remove("register-ready");show("projectRegister");$("projectRegister").classList.add("register-ready");
    $("navSnagTrash").disabled=false;scheduleFloatingAdd();await renderRecoveryBar(p);
  }catch(err){
    if(request===navigationRequest){await renderProjects();toast("Could not open this project. Please try again.")}
    console.error("Project open failed",err);
  }finally{
    if(request===navigationRequest){clearTimeout(projectLoadTimer);projectLoadTimer=null;hide("projectLoadBar");openingTile=false;scheduleFloatingAdd()}
  }
}
function releaseRegister(){
  ++renderSnagRequest;registerDefaults=null;$("snagList").replaceChildren();
}
// Cache only the tiny metadata needed for a new form. The actual save always
// rereads current storage and assigns the authoritative serial atomically.
function entryDefaults(p){
  const previous=(p.snags||[]).reduce((best,s)=>!best||Number(s.serialNumber)>=Number(best.serialNumber)?s:best,null);
  return {projectId:p.id,nextSerial:nextSerial(p),remembered:{...rememberedFields(p)},
    floors:optionValues(p.snags||[],"floor").filter(([v])=>v!=="blank"),
    locations:optionValues(p.snags||[],"assetLocation").filter(([v])=>v!=="blank"),
    previous:previous?Object.fromEntries(["serialNumber",...Object.values(COPY_FIELDS)].map(key=>[key,previous[key]])):null};
}
async function renderSnags(prefetched=null){
  const token=++renderSnagRequest,projectId=activeProjectId,nav=navigationRequest;
  const p=prefetched||await getProject(projectId);
  const current=()=>token===renderSnagRequest&&nav===navigationRequest&&activeProjectId===projectId;
  if(!p||!current()||p.id!==projectId)return;
  registerDefaults=entryDefaults(p);
  updateSnagTrashBadge(p);
  const all=p.snags||[],snags=filterSnags(all,snagFilters),num=activeFilterCount(snagFilters),changedSort=snagFilters.sort!=="serialDesc";
  $("duplicateNotice").classList.toggle("hidden",duplicateCandidateGroups(all).length===0);
  $("totalCount").textContent=serial(all.length);
  $("openCount").textContent=serial(all.filter(s=>statusOf(s)!=="Closed").length);
  $("closedCount").textContent=serial(all.filter(s=>statusOf(s)==="Closed").length);
  fillFilterOptions("filterFloor",all,"floor","All floors");fillFilterOptions("filterLocation",all,"assetLocation","All locations");
  $("filterBadge").textContent=num;$("filterBadge").classList.toggle("hidden",!num);
  $("filterResultCount").textContent=num?snags.length+" of "+all.length+" snags":all.length+" snag"+(all.length===1?"":"s");
  $("activeFilters").classList.toggle("hidden",!num&&!changedSort);
  $("activeFiltersText").textContent=(num?num+" active filter"+(num===1?"":"s"):(changedSort?"Custom sort":""))+(num&&changedSort?" · Custom sort":"")+" · Choose full or filtered Excel export";
  $("emptySnags").classList.toggle("hidden",snags.length>0);
  $("emptySnagTitle").textContent=all.length?"No matching snags":"No snags recorded";
  $("emptySnagMessage").textContent=all.length?"Change or clear your filters to see more results.":"Add your first inspection finding.";
  const list=$("snagList");list.innerHTML="";
  for(let start=0;start<snags.length;start+=RENDER_BATCH){
    if(!current())return;
    const fragment=document.createDocumentFragment?.()||list;
    for(const s of snags.slice(start,start+RENDER_BATCH)){
    const b=document.createElement("button");b.className="snag-row";b.type="button";
    const summary=[normalizedCategory(s.trade),s.floor?"Floor "+s.floor:"",s.assetLocation,s.date].filter(Boolean).join(" · ");
    const status=statusOf(s);
    b.innerHTML=`<span class="snag-num">${serial(s.serialNumber)}</span><span class="snag-main"><strong>${esc(s.description||s.assetDetails||"Snag")}</strong>${s.assetDetails&&s.description?`<small class="asset-name">${esc(s.assetDetails)}</small>`:""}<small>${esc(summary)}</small></span><span class="snag-badges"><span class="pill ${priorityClass(normalizedPriority(s.priority))}">${esc(normalizedPriority(s.priority))}</span><span class="pill ${status==="Closed"?"closed":"open"}">${esc(status)}</span></span>${UI_ICONS.right}`;
    const id=s.id;b.onclick=safely(()=>viewSnag(id));fragment.appendChild(b);
    }
    if(fragment!==list)list.appendChild(fragment);
    scheduleFloatingAdd();
    if(start+RENDER_BATCH<snags.length)await yieldToUI();
  }
  scheduleFloatingAdd();
}
function scheduleFloatingAdd(){
  if(fabFrame)return;
  fabFrame=requestAnimationFrame(()=>{fabFrame=0;updateFloatingAdd()});
}
function updateFloatingAdd(){
  const fab=$("floatingAddSnag"),detail=$("detailScreen"),register=$("projectRegister"),header=document.querySelector(".topbar");
  const blocked=loadingActive||document.querySelector(".modal-backdrop:not(.hidden),dialog[open]")||formOpening;
  const visible=!!activeProjectId&&!openingTile&&!blocked&&!detail.classList.contains("hidden")&&!register.classList.contains("hidden")&&$("snagList").children.length>0&&$("addSnagBtn").getBoundingClientRect().bottom<=Math.max(0,header?.getBoundingClientRect().bottom||0);
  fab.classList.toggle("hidden",!visible);
}
function hideCopyLast(){copySource=null;hide("copyLastBtn")}
const COPY_FIELDS=Object.freeze({snagDate:"date",floor:"floor",assetLocation:"assetLocation",assetDetails:"assetDetails",snagDescription:"description",proposedAction:"proposedAction",trade:"trade",priority:"priority"});
function copyLastEntry(){
  if(!copySource||editMode)return;
  const previous=copySource;
  for(const [id,key] of Object.entries(COPY_FIELDS))$(id).value=String(previous[key]??"");
  hide("rememberedEntry");resetPhotoPreview("original");resetPhotoPreview("closed");hideCopyLast();
  toast("Copied snag "+serial(previous.serialNumber)+" · photographs excluded.");
}
function rememberedFields(project){
  if(!project)return {floor:"",assetLocation:""};
  if(project.lastEntry&&typeof project.lastEntry.floor==="string"&&typeof project.lastEntry.assetLocation==="string")return project.lastEntry;
  // Existing/older backups have no remembered metadata. Use highest serial as the initial last entry.
  const previous=(project.snags||[]).reduce((best,s)=>!best||Number(s.serialNumber)>=Number(best.serialNumber)?s:best,null);
  return {floor:String(previous?.floor??""),assetLocation:String(previous?.assetLocation??"")};
}
function fillEntrySuggestions(id,project,key){
  const values=optionValues(project?.snags||[],key).filter(([v])=>v!=="blank");
  $(id).replaceChildren(...values.map(([,label])=>new Option(label,label)));
}
function nextSerial(p){return 1+allProjectSnags(p).reduce((max,s)=>Math.max(max,Number(s.serialNumber)||0),Math.max(0,Number(p.lastSerialNumber)||0))}
function resetPhotoPreview(which){
  $(which+"Photo").value="";$(which+"CameraPhoto").value="";
  const preview=$(which+"Preview"),url=preview.dataset.objectUrl;
  preview.removeAttribute("src");
  if(url){URL.revokeObjectURL(url);delete preview.dataset.objectUrl}
  hide(which+"Preview");
  if(which==="original")originalBlob=null;else closedBlob=null;
}
function clearFormPhotos(){resetPhotoPreview("original");resetPhotoPreview("closed")}
function setPhotoBlob(which, blob){
  hideCopyLast();
  if(which==="original")originalBlob=blob;else closedBlob=blob;
  const img=$(which+"Preview");
  if(img.dataset.objectUrl)URL.revokeObjectURL(img.dataset.objectUrl);
  img.dataset.objectUrl=URL.createObjectURL(blob);img.src=img.dataset.objectUrl;show(which+"Preview");
}
// Create a bounded JPEG copy for backup only; never overwrite the live source.
async function compressMasterPhoto(source){
  const img=await loadImage(source);
  const edge=Math.max(img.naturalWidth,img.naturalHeight);
  if(!edge)throw new Error("Image dimensions are unavailable.");
  if(source.type==="image/jpeg" && source.size>0 && source.size<=BACKUP_PHOTO_LIMIT && edge<=BACKUP_MAX_EDGE){img.src="";return source}
  let maxEdge=Math.min(edge,BACKUP_MAX_EDGE);
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw new Error("Image processing is unavailable.");
  try{
    while(true){
      const scale=maxEdge/edge;
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      let lastSize=Infinity;
      // Preserve detail at the largest practical resolution, then reduce dimensions.
      for(const quality of [.84,.76,.68,.60]){
        const encoded=await new Promise((resolve,reject)=>{
          try{canvas.toBlob(resolve,"image/jpeg",quality)}catch(e){reject(e)}
        });
        if(!encoded||encoded.type!=="image/jpeg"||!encoded.size)throw new Error("JPEG encoding failed.");
        if(encoded.size<=BACKUP_PHOTO_LIMIT)return encoded;
        lastSize=encoded.size;
      }
      if(maxEdge<=256)throw new Error("Photo cannot be reduced to the compact backup size limit.");
      maxEdge=Math.max(256,Math.floor(maxEdge*Math.max(.60,Math.min(.88,Math.sqrt(BACKUP_PHOTO_LIMIT/lastSize)*.96))));
    }
  }finally{
    // Free large canvas backing stores promptly, particularly on iPhone.
    canvas.width=1;canvas.height=1;img.src="";
  }
}
function liveForm(session){return !!session&&session===snagFormSession&&!session.saved&&!$("snagModal").classList.contains("hidden")&&activeProjectId===session.projectId}
async function chooseAndProcessPhoto(which,file,session){
  if(!file||!liveForm(session)||snagSaveBusy)return;
  if(!file.type.startsWith("image/")){toast("Please select an image.");return}
  // Original evidence remains byte-for-byte unchanged.
  setPhotoBlob(which,file.slice(0,file.size,file.type));
  toast(`Photo added · ${(file.size/1024).toFixed(0)} KB`);
}
function bindPhoto(which){
  for(const input of [$(which+"Photo"),$(which+"CameraPhoto")]){
    input.addEventListener("click",()=>{if(liveForm(snagFormSession))photoPickSessions.set(input,snagFormSession)});
    input.addEventListener("cancel",()=>photoPickSessions.delete(input));
    input.addEventListener("change",async e=>{
      const session=photoPickSessions.get(input);photoPickSessions.delete(input);
      const file=e.target.files?.[0];e.target.value="";
      try{await chooseAndProcessPhoto(which,file,session)}catch(err){console.error("Photo picker failed",err);if(liveForm(session))toast("Could not add the photo. Please try choosing it again.")}
    });
  }
}
function releaseCameraStream(stream){if(stream)for(const track of stream.getTracks()){try{track.stop()}catch{}}}
function clearCameraVideo(){
  releaseCameraStream(cameraStream);cameraStream=null;
  const video=$("cameraVideo");if(video){video.pause?.();video.srcObject=null}
  torchOn=false;torchAvailable=false;$("flashBtn").disabled=true;$("captureBtn").disabled=true;
}
function stopCamera(){
  const operation=cameraOperation;cameraOperation=null;
  if(operation){operation.stop("Camera closed.");operation.dispose()}
  clearCameraVideo();cameraTarget=null;
  hide("cameraModal");scheduleFloatingAdd();
}
function cameraIsCurrent(operation,session){return cameraOperation===operation&&liveForm(session)}
function nativeCamera(which,session=snagFormSession){
  if(!which||!liveForm(session)||snagSaveBusy)return;
  stopCamera();
  const input=$(which+"CameraPhoto");photoPickSessions.set(input,session);input.value="";
  // Keep the native picker call inside the user gesture.
  input.click();
}
async function openCamera(which){
  const session=snagFormSession;
  if(!liveForm(session)||snagSaveBusy)return;
  stopCamera();cameraTarget=which;
  if(!navigator.mediaDevices?.getUserMedia){nativeCamera(which,session);return}
  const operation=createOperation(CAMERA_TIMEOUT,"Camera is taking too long. Use device camera or close and retry.");
  cameraOperation=operation;
  $("cameraStatus").textContent="Starting camera…";$("flashBtn").textContent="Flash OFF";modal("cameraModal");
  try{
    const request=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}}});
    // A late permission result must never restart a closed camera or leak tracks.
    const stream=await waitOperation(Promise.resolve(request).then(stream=>{
      if(!cameraIsCurrent(operation,session)||operation.error){releaseCameraStream(stream);throw new QuickOpsInterrupted("Camera request no longer active.")}
      cameraStream=stream;return stream
    }),operation);
    operation.check();
    if(!cameraIsCurrent(operation,session)){releaseCameraStream(stream);return}
    const video=$("cameraVideo");video.srcObject=stream;await waitOperation(video.play(),operation);
    operation.check();if(!cameraIsCurrent(operation,session))return;
    const track=stream.getVideoTracks()[0],caps=track?.getCapabilities?track.getCapabilities():{};
    torchAvailable=!!caps.torch;torchOn=false;
    $("flashBtn").disabled=!torchAvailable;$("flashBtn").textContent=torchAvailable?"Flash OFF":"Flash unavailable";
    $("cameraStatus").textContent=torchAvailable?"Rear camera ready. Flash can be switched ON or OFF.":"Camera ready. Use device camera for native flash controls.";
    $("captureBtn").disabled=false;
  }catch(err){
    if(!cameraIsCurrent(operation,session))return;
    console.warn("Camera access failed",err);clearCameraVideo();
    $("cameraStatus").textContent="Camera not available. Use device camera, or close and try again.";
    // Do not programmatically open a picker from an expired permission gesture.
  }finally{operation.dispose()}
}
async function toggleTorch(){
  const operation=cameraOperation,session=snagFormSession;
  if(!cameraStream||!torchAvailable||!cameraIsCurrent(operation,session))return;
  const track=cameraStream.getVideoTracks()[0],requested=!torchOn,attempt=createOperation(5000,"Flash control timed out.");
  $("flashBtn").disabled=true;
  try{await waitOperation(track.applyConstraints({advanced:[{torch:requested}]}),attempt);if(cameraIsCurrent(operation,session)){torchOn=requested;$("flashBtn").textContent="Flash "+(torchOn?"ON":"OFF");$("flashBtn").disabled=false}}
  catch(err){if(cameraIsCurrent(operation,session)){torchOn=false;torchAvailable=false;$("flashBtn").textContent="Flash unavailable";$("cameraStatus").textContent="Flash control is not supported. Use device camera."}}
  finally{attempt.dispose()}
}
async function captureCameraPhoto(){
  const operation=cameraOperation,session=snagFormSession,target=cameraTarget,video=$("cameraVideo");
  if(!operation||!cameraIsCurrent(operation,session)||$("captureBtn").disabled)return;
  if(!video.videoWidth||!video.videoHeight){toast("Camera is not ready yet.");return}
  $("captureBtn").disabled=true;
  const capture=createOperation(CAMERA_TIMEOUT,"Photo capture timed out.");
  const unsubscribe=operation.subscribe(e=>capture.stop(e));
  let canvas=null;
  try{
    canvas=document.createElement("canvas");canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Photo capture unavailable");
    ctx.drawImage(video,0,0,canvas.width,canvas.height);
    const blob=await waitOperation(new Promise((resolve,reject)=>{try{canvas.toBlob(resolve,"image/jpeg",.94)}catch(e){reject(e)}}),capture);
    if(!cameraIsCurrent(operation,session))return;
    if(!blob)throw new Error("Could not capture photo");
    stopCamera();
    if(liveForm(session)&&!snagSaveBusy){setPhotoBlob(target,blob);toast(`Photo captured · ${(blob.size/1024).toFixed(0)} KB`)}
  }catch(err){
    if(cameraIsCurrent(operation,session)){$("cameraStatus").textContent="Photo capture failed. Try again or use device camera.";$("captureBtn").disabled=!cameraStream}
  }finally{unsubscribe();capture.dispose();if(canvas){canvas.width=1;canvas.height=1}}
}
async function openSnagForm(snag=null){
  if(formOpening||snagSaveBusy||!activeProjectId||!$("snagModal").classList.contains("hidden"))return;
  formOpening=true;snagFormSession=null;hideCopyLast();stopCamera();photoPickSessions.clear();clearFormPhotos();setSaveStatus("");scheduleFloatingAdd();
  const formProjectId=activeProjectId;
  const task=beginLoading("Opening snag form","Loading entry details…");
  try{
  editMode=!!snag;originalBlob=snag?.originalPhoto||null;closedBlob=snag?.closedPhoto||null;
  $("snagModalTitle").textContent=snag?"Edit snag":"Add snag";
  $("snagEyebrow").textContent=snag?"UPDATE INSPECTION ITEM":"NEW INSPECTION ITEM";
  const defaults=registerDefaults?.projectId===formProjectId?registerDefaults:entryDefaults(await getProject(formProjectId)||{id:null,snags:[]});
  if(defaults.projectId!==formProjectId||activeProjectId!==formProjectId)return;
  $("serialNo").value=snag?serial(snag.serialNumber):serial(defaults.nextSerial);
  $("snagDate").value=snag?.date||today();
  $("assetDetails").value=snag?.assetDetails||"";
  const remembered=defaults.remembered;
  $("assetLocation").value=snag?String(snag.assetLocation??""):remembered.assetLocation;
  $("floor").value=snag?String(snag.floor??""):remembered.floor;
  $("floorSuggestions").replaceChildren(...defaults.floors.map(([,label])=>new Option(label,label)));
  $("locationSuggestions").replaceChildren(...defaults.locations.map(([,label])=>new Option(label,label)));
  $("rememberedEntry").classList.toggle("hidden",!!snag||!(remembered.floor||remembered.assetLocation));
  $("snagDescription").value=snag?.description||"";
  $("proposedAction").value=snag?.proposedAction||"";
  $("trade").value=snag?normalizedCategory(snag.trade):"HVAC";$("priority").value=normalizedPriority(snag?.priority);
  for(const which of ["original","closed"]){
    const blob=which==="original"?originalBlob:closedBlob, img=$(which+"Preview");
    $(which+"Photo").value="";
    if(img.dataset.objectUrl){URL.revokeObjectURL(img.dataset.objectUrl);delete img.dataset.objectUrl}
    if(blob){img.dataset.objectUrl=URL.createObjectURL(blob);img.src=img.dataset.objectUrl;show(which+"Preview")}else{img.src="";hide(which+"Preview")}
  }
  activeSnagId=snag?.id||null;
  // Allocate exactly one creation ID when opening a fresh form, not per submit.
  // The ID is also used by the transaction to make retries idempotent.
  snagFormSession={projectId:formProjectId,recordId:snag?.id||uid(),editing:!!snag,saved:false};
  $("saveSnagBtn").disabled=false;$("saveSnagBtn").textContent="Save snag";
  if(!snag){
    const previous=defaults.previous;
    if(previous){copySource={...previous};show("copyLastBtn")}
  }
  await finishLoading(task);
  if(activeProjectId===formProjectId)modal("snagModal");
  }finally{
    await finishLoading(task);
    if($("snagModal").classList.contains("hidden")){snagFormSession=null;hideCopyLast();clearFormPhotos()}
    formOpening=false;scheduleFloatingAdd();
  }
}
function setSaveStatus(message,busy=false){
  $("snagSaveStatus").textContent=message;
  $("snagSaveStatus").classList.toggle("hidden",!message);
  $("stopSaveBtn").classList.toggle("hidden",!busy);
}
function setSnagSaving(busy){
  snagSaveBusy=busy;
  const button=$("saveSnagBtn"),form=$("snagForm");
  button.disabled=busy;button.textContent=busy?"Saving…":"Save snag";
  $("snagFields").inert=busy;$("snagFields").disabled=busy;$("copyLastBtn").disabled=busy;
  // The form stays scrollable and Close/Cancel/Stop waiting remain usable.
  form.inert=false;
  if(busy)form.setAttribute("aria-busy","true");else form.removeAttribute("aria-busy");
}
function stopSnagSave(){
  if(saveAttempt)saveAttempt.stop("Save interrupted. Your entry is still here. Retry this same snag to verify or complete the save.");
}
async function saveSnag(e,session=snagFormSession){
  e.preventDefault();
  if(!session||session!==snagFormSession||session.saved||snagSaveBusy||formOpening||
      $("snagModal").classList.contains("hidden")||activeProjectId!==session.projectId)return;
  const projectId=session.projectId,snagId=session.recordId,editing=session.editing;
  const desc=$("snagDescription").value.trim();if(!desc){toast("Please enter a snag description.");return}
  const fields={date:$("snagDate").value||today(),assetDetails:$("assetDetails").value.trim(),assetLocation:$("assetLocation").value.trim(),floor:$("floor").value.trim(),description:desc,proposedAction:$("proposedAction").value.trim(),trade:normalizedCategory($("trade").value),priority:normalizedPriority($("priority").value)};
  const before=originalBlob,after=closedBlob;
  // Take the lock synchronously at event receipt, before any storage/photo reads.
  const attempt=createOperation(SAVE_TIMEOUT,"Save is taking too long. Your entry is still here. Retry this same snag to verify or complete the save.");
  saveAttempt=attempt;
  let committedProject=null;
  try{
    setSnagSaving(true);stopCamera();setSaveStatus("Saving to this device…",true);
    const proposed={...fields,id:snagId,status:"Open",closedDate:null,originalPhoto:before||null,closedPhoto:after||null};
    // In addition to retry protection, warn if a deliberately reopened form
    // exactly duplicates another active snag (including its photographs).
    let checkedIds=new Set();
    for(;;){
      if(!editing){
        const p=await waitOperation(getProject(projectId,attempt),attempt);
        attempt.check();if(!p){toast("This project is no longer available.");setSaveStatus("This project is no longer available.");return}
        const priorAttempt=allProjectSnags(p).some(s=>s.id===snagId);
        const candidateKey=duplicateCandidateKey(proposed);
        const possible=priorAttempt?[]:(p.snags||[]).filter(other=>other.id!==snagId&&!checkedIds.has(other.id)&&duplicateCandidateKey(other)===candidateKey);
        const matching=[];
        for(const other of possible){
          attempt.check();
          if(await waitOperation(sameDuplicateEvidence(other,proposed,attempt),attempt))matching.push(other);
          checkedIds.add(other.id);
        }
        if(matching.length){
          const shown=matching.slice(0,6).map(s=>serial(s.serialNumber)).join(", ")+(matching.length>6?" and others":"");
          if(!confirm("Possible duplicate snag\n\nSnag "+shown+" has matching entry details and identical photo files (or no photos).\n\nSave this as a separate snag anyway?")){toast("Duplicate not saved. Change the details or cancel the form.");setSaveStatus("Duplicate not saved. Change the details or cancel the form.");return}
        }
      }
      attempt.check();
      const result=await waitOperation(updateRecovery(projectId,(p,undo,store)=>{
        attempt.check();
        if(!p||p.kind!=="project"||p.deletedAt)return "missing";
        // A completed creation already has this ID, even if it is in Trash.
        // Do not allocate another serial or record for the same form.
        if(!editing&&allProjectSnags(p).some(s=>s.id===snagId)){committedProject=p;return "already-saved"}
        const old=editing?p.snags.find(s=>s.id===snagId):null;if(editing&&!old)return "missing";
        // If another tab saved a candidate during the photo comparison, check it
        // outside this transaction before attempting the write again.
        if(!editing&&p.snags.some(s=>!checkedIds.has(s.id)&&duplicateCandidateKey(s)===duplicateCandidateKey(proposed)))return "recheck";
        const snag={...(old||{}),...fields,id:snagId,serialNumber:old?.serialNumber||nextSerial(p),status:old?.status||"Open",originalPhoto:before||old?.originalPhoto||null,closedPhoto:after||old?.closedPhoto||null,closedDate:old?.closedDate||null};
        if(old)p.snags=p.snags.map(s=>s.id===old.id?snag:s);else{p.snags.push(snag);p.lastEntry={floor:snag.floor,assetLocation:snag.assetLocation}}
        reserveSerials(p);store.put(p);committedProject=p;return "saved";
      },attempt),attempt);
      if(result==="recheck")continue;
      if(result==="missing"){toast("This project or snag is no longer available.");setSaveStatus("This project or snag is no longer available.");return}
      // A confirmed commit owns the same creation ID. Release the form before
      // rebuilding the register, and reuse the committed project snapshot.
      session.saved=true;attempt.dispose();if(saveAttempt===attempt){saveAttempt=null;setSnagSaving(false)}
      if(committedProject?.id===activeProjectId)registerDefaults=entryDefaults(committedProject);
      modal("snagModal",false);
      toast(result==="already-saved"?"This snag was already saved. Open it to make further edits.":"Snag saved on this device.");
      await refreshCurrentScreen(committedProject);return;
    }
  }catch(err){
    if(session.saved){console.error("Register refresh failed",err);toast("Snag saved. Reopen the project to refresh.");return}
    console.warn("Snag save interrupted",err);
    if(liveForm(session)){
      session.interrupted=true;
      setSaveStatus(err instanceof QuickOpsInterrupted?err.message:"Could not confirm the save. Your entry and photos are still here. Retry the same snag.");
      toast("Save not confirmed. Retry this entry.");
    }
  }finally{
    attempt.dispose();
    if(saveAttempt===attempt){
      saveAttempt=null;setSnagSaving(false);$("stopSaveBtn").classList.add("hidden");
      if($("snagSaveStatus").textContent==="Saving to this device…")setSaveStatus("");
    }
  }
}
async function viewSnag(id){
  const request=++viewRequest,projectId=activeProjectId,task=beginLoading("Opening snag","Loading snag details…");
  clearViewedPhotos();
  try{
  const p=await getProject(projectId),s=p?.snags.find(x=>x.id===id);if(!s||activeProjectId!==projectId||request!==viewRequest)return;activeSnagId=id;
  $("viewSerial").textContent=serial(s.serialNumber);$("viewAsset").textContent=s.assetDetails||"Asset not specified";
  const date=new Date(s.date+"T00:00:00").toLocaleDateString();
  const photo=(blob,label)=>blob?`<div><span>${label}</span><img src="${openPhoto(blob)}" alt="${label}"></div>`:"";
  $("viewContent").innerHTML=`<div class="viewgrid"><div class="viewitem"><small>DATE</small><b>${esc(date)}</b></div><div class="viewitem"><small>ASSET LOCATION</small><b>${esc(s.assetLocation||"—")}</b></div><div class="viewitem"><small>FLOOR</small><b>${esc(s.floor||"—")}</b></div><div class="viewitem"><small>TRADE</small><b>${esc(s.trade)}</b></div><div class="viewitem"><small>PRIORITY</small><b>${esc(s.priority)}</b></div><div class="viewitem"><small>STATUS</small><b>${esc(statusOf(s))}</b></div></div><div class="viewdesc"><b>Snag description</b><br>${esc(s.description)}</div><div class="viewdesc"><b>Proposed action</b><br>${esc(s.proposedAction||"—")}</div><div class="viewphotos">${photo(s.originalPhoto,"Original picture")}${photo(s.closedPhoto,"Closed picture")}</div>`;
  $("deleteSnagBtn").onclick=safely(()=>deleteSnag(projectId,id));
  $("editSnagBtn").onclick=safely(async()=>{modal("viewModal",false);await openSnagForm(s)});
  $("markClosedBtn").disabled = statusOf(s)==="Closed" || !s.closedPhoto;
  $("markClosedBtn").onclick=safely(markClosed);
  await finishLoading(task);if(request===viewRequest){if(activeProjectId===projectId)modal("viewModal");else clearViewedPhotos()}
  }catch(e){if(request===viewRequest)clearViewedPhotos();throw e}finally{await finishLoading(task)}
}
async function markClosed(){
  const projectId=activeProjectId,snagId=activeSnagId;
  const result=await updateRecovery(projectId,(p,undo,store)=>{
    if(!p||p.deletedAt)return null;
    const s=p.snags.find(x=>x.id===snagId);if(!s||statusOf(s)==="Closed")return null;
    if(!s.closedPhoto)return {needsPhoto:s};
    s.status="Closed";s.closedDate=today();store.put(p);return {closed:true};
  });
  if(result?.needsPhoto){toast("Add a closed picture before closing this snag.");modal("viewModal",false);await openSnagForm(result.needsPhoto);return}
  if(result?.closed){modal("viewModal",false);await refreshCurrentScreen();toast("Snag marked as closed.")}
}
function loadImage(blob){return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("This photograph cannot be decoded by this browser."))};img.src=url})}
async function compressPhotoForExcel(blob,budgetBytes){
  const img=await loadImage(blob),canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  let maxEdge=1280,quality=.72,dataUrl="";
  const render=()=>{const scale=Math.min(maxEdge/Math.max(img.width,img.height),1);canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);dataUrl=canvas.toDataURL("image/jpeg",quality);};
  render();
  // Budget is allocated across all exported photos to target ~1 MB per 50 snags.
  while(dataUrl.length*.75>budgetBytes && (quality>.25 || maxEdge>240)){
    if(quality>.25)quality=Math.max(.25,quality-.07);
    else maxEdge=Math.max(240,Math.round(maxEdge*.84));
    render();
  }
  // ExcelJS expects a complete data URI for browser-side image embedding.
  // Keeping the MIME prefix is important for consistent multi-image exports in iOS Safari.
  return {base64:dataUrl,width:canvas.width,height:canvas.height,bytes:Math.round(dataUrl.length*.75)};
}
function buildExportSelection(project,filters){
  const allRows=[...(project.snags||[])].sort((a,b)=>(Number(a.serialNumber)||0)-(Number(b.serialNumber)||0));
  const applied={...DEFAULT_FILTERS,...filters},hasFilters=activeFilterCount(applied)>0;
  const filteredRows=hasFilters?filterSnags(allRows,applied):[];
  return {projectName:project.name,projectId:project.id,allRows,filteredRows,filters:applied,hasFilters,allowFiltered:hasFilters&&filteredRows.length>0};
}
function appliedFilterLabels(selection){
  const f=selection.filters,rows=selection.allRows,labels=[];
  const lookup=(field,key)=>optionValues(rows,field).find(([k])=>k===key)?.[1]||(key==="blank"?"Not specified":key.slice(2));
  if(f.query)labels.push("Search: "+f.query);
  if(f.from)labels.push("From "+f.from);
  if(f.to)labels.push("To "+f.to);
  if(f.category)labels.push(f.category);
  if(f.floor)labels.push("Floor "+lookup("floor",f.floor));
  if(f.location)labels.push(lookup("assetLocation",f.location));
  if(f.priority)labels.push(f.priority+" priority");
  if(f.status)labels.push(f.status);
  return labels;
}
function updateExportChoice(){
  if(!exportSelection)return;
  const filtered=exportSelection.allowFiltered&&$("exportFiltered").checked;
  const count=filtered?exportSelection.filteredRows.length:exportSelection.allRows.length;
  $("exportSubmitLabel").textContent="Export Excel ("+count+" snag"+(count===1?"":"s")+")";
}
function dismissExport(){
  const dialog=$("exportModal");
  if(dialog.open&&dialog.close)dialog.close();else dialog.removeAttribute("open");
  exportSelection=null;
}
async function openExcelExport(){
  if(excelBusy||exportOpening||$("exportModal").open)return;
  exportOpening=true;
  const projectId=activeProjectId,filters={...snagFilters};
  const task=beginLoading("Preparing export","Reading the selected register…");
  try{
    const p=await getProject(projectId);if(!p||activeProjectId!==projectId)return;
    const selection=buildExportSelection(p,filters);exportSelection=selection;
    $("exportProjectName").textContent=p.name||"Project";
    $("exportAllCount").textContent=selection.allRows.length+" snag"+(selection.allRows.length===1?"":"s");
    $("exportFilteredCount").textContent=selection.hasFilters?selection.filteredRows.length+" snag"+(selection.filteredRows.length===1?"":"s"):"—";
    $("exportFiltered").disabled=!selection.allowFiltered;
    $("exportFilteredOption").classList.toggle("export-disabled",!selection.allowFiltered);
    $("exportFilteredHelp").textContent=!selection.hasFilters?"Apply filters to enable":!selection.allowFiltered?"No matching snags":"Matching current filters";
    $("exportAll").checked=!selection.allowFiltered;$("exportFiltered").checked=selection.allowFiltered;
    const tags=$("exportFilterTags");tags.replaceChildren();
    for(const label of appliedFilterLabels(selection)){const el=document.createElement("span");el.className="export-tag";el.textContent=label;tags.appendChild(el)}
    $("exportFilterLabel").textContent=selection.hasFilters?"Active filters":"No active filters";
    $("exportFilterNote").textContent=selection.hasFilters?"Only applied filters are included.":"The complete project will be exported.";
    updateExportChoice();
    // Native modal must be displayed after releasing the loader's inert state.
    await finishLoading(task);
    const dialog=$("exportModal");if(dialog.showModal)dialog.showModal();else dialog.setAttribute("open","");
  }finally{await finishLoading(task);exportOpening=false}
}
async function waitForExcelLibrary(){
  if(window.ExcelJS)return;
  const script=$("excelLibrary");
  if(script.dataset.status==="failed"||script.dataset.status==="loaded")throw new Error("Excel export library unavailable. Connect to the internet, reopen QuickOps and retry.");
  await new Promise((resolve,reject)=>{
    let timer;
    const clean=()=>{clearTimeout(timer);script.removeEventListener("load",ready);script.removeEventListener("error",failed)};
    const ready=()=>{clean();window.ExcelJS?resolve():reject(new Error("Excel export library did not load."))};
    const failed=()=>{clean();reject(new Error("Excel export library unavailable. Connect to the internet and retry."))};
    script.addEventListener("load",ready,{once:true});script.addEventListener("error",failed,{once:true});
    timer=setTimeout(()=>{clean();reject(new Error("Excel export library is taking too long. Check the connection and retry."))},15000);
    if(window.ExcelJS)ready();else if(script.dataset.status==="failed")failed();
  });
}
async function exportExcel(selection,scope="all"){
  if(excelBusy||!selection)return;
  const filtered=scope==="filtered";
  if(filtered&&!selection.allowFiltered){toast("No filtered snags to export.");return}
  const snags=filtered?selection.filteredRows:selection.allRows,photoCount=snags.filter(s=>s.originalPhoto).length;
  excelBusy=true;$("exportBtn").disabled=true;
  const task=beginLoading("Preparing Excel report","Loading report generator…",0,LOADING_TIMINGS.excel);
  try{
    await yieldToUI();await waitForExcelLibrary();
  const targetBytes=Math.max(256*1024,Math.ceil(snags.length/50*1024*1024));
  const imageBudget=Math.max(5*1024,Math.floor((targetBytes-Math.min(120*1024,targetBytes*.12))/Math.max(photoCount,1)));
  const wb=new ExcelJS.Workbook();wb.creator="QuickOps";wb.created=new Date();
  const ws=wb.addWorksheet("Snag Register",{views:[{state:"frozen",ySplit:1}]});
  ws.columns=[
    {header:"SL.No",key:"serial",width:9},{header:"Floor",key:"floor",width:14},
    {header:"Location",key:"location",width:20},{header:"Category",key:"category",width:18},
    {header:"Snag Description",key:"desc",width:52},{header:"Picture",key:"picture",width:27},
    {header:"Proposed Action",key:"action",width:37},{header:"Priority",key:"priority",width:18}
  ];
  const header=ws.getRow(1);header.height=30;
  header.eachCell(c=>{c.font={name:"Times New Roman",size:12,bold:true,color:{argb:"FF000000"}};c.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFB7B7B7"}};c.alignment={vertical:"middle",horizontal:"center",wrapText:true};c.border={top:{style:"thin",color:{argb:"FF000000"}},bottom:{style:"thin",color:{argb:"FF000000"}},left:{style:"thin",color:{argb:"FF000000"}},right:{style:"thin",color:{argb:"FF000000"}}};});
  let row=2,totalPhotoBytes=0,embeddedPhotoCount=0;
  for(const s of snags){
    updateLoading(task,"Preparing snag "+(row-1)+" of "+snags.length+"…",(row-2)/Math.max(1,snags.length)*100,"Snags processed");
    const r=ws.getRow(row);r.values=[serial(s.serialNumber),s.floor||"",s.assetLocation||"",s.trade||"",s.description||"","","",s.priority||""];r.height=112;
    r.eachCell({includeEmpty:true},c=>{c.font={name:"Times New Roman",size:11,color:{argb:"FF000000"}};c.alignment={vertical:"middle",horizontal:"center",wrapText:true};c.border={top:{style:"thin",color:{argb:"FF000000"}},bottom:{style:"thin",color:{argb:"FF000000"}},left:{style:"thin",color:{argb:"FF000000"}},right:{style:"thin",color:{argb:"FF000000"}}};});
    r.getCell(7).value=s.proposedAction||"";
    const priority=String(s.priority||"").toLowerCase(),pc=r.getCell(8);
    if(priority==="high"){pc.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFF4C7CE"}};pc.font={name:"Times New Roman",size:11,color:{argb:"FF9C0006"}}}
    else if(priority==="medium")pc.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFC6E0B4"}};
    else if(priority==="low")pc.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFFFE699"}};
    if(s.originalPhoto){
      try{
        const packed=await compressPhotoForExcel(s.originalPhoto,imageBudget);totalPhotoBytes+=packed.bytes;
        const imageId=wb.addImage({base64:packed.base64,extension:"jpeg"});
        // Keep full image visible, with its original orientation/aspect ratio and a small inset.
        const cellW=194,pad=4,maxCellH=280,fit=Math.min((cellW-2*pad)/packed.width,(maxCellH-2*pad)/packed.height);
        const drawW=packed.width*fit,drawH=packed.height*fit;r.height=Math.max(112,Math.min(220,(drawH+2*pad)*.75));
        const cellH=r.height*96/72,x=(cellW-drawW)/2,y=(cellH-drawH)/2;
        ws.addImage(imageId,{tl:{col:5,row:row-1,colOff:Math.round(x*9525),rowOff:Math.round(y*9525)},ext:{width:drawW,height:drawH},editAs:"oneCell"});
        embeddedPhotoCount++;
      }catch(err){console.warn("Photo export skipped",err)}
    }
    row++;
    updateLoading(task,"Prepared "+(row-2)+" of "+snags.length+" snags",(row-2)/Math.max(1,snags.length)*100,"Snags processed");
    if((row-2)%5===0)await yieldToUI();
  }
  ws.autoFilter={from:"A1",to:"H1"};ws.pageSetup={orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0,paperSize:ws.PAPERSIZE_A4};
  updateLoading(task,"Finalising Excel file…");await yieldToUI();
  const safe=String(selection.projectName||"Project").replace(/[\\/:*?"<>|]/g,"_"),buffer=await wb.xlsx.writeBuffer();
  await finishLoading(task,{detail:"Excel report ready."});
  download(new Blob([buffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),`${safe}_Snag_Register${filtered?"_Filtered":""}.xlsx`);
  const targetLabel=(snags.length/50).toFixed(2);
  if(embeddedPhotoCount!==photoCount)toast(`Excel exported, but ${photoCount-embeddedPhotoCount} photo(s) could not be embedded. Please retry or check those snag photos.`);
  else toast(`Excel exported with ${embeddedPhotoCount} photo(s). ${Math.round(buffer.byteLength/1024)} KB · target ~${targetLabel} MB for ${snags.length} snags.`);
  }catch(err){console.error("Excel export failed",err);toast("Could not export Excel: "+err.message)}
  finally{await finishLoading(task,{success:false});excelBusy=false;$("exportBtn").disabled=false}
}

function download(blob,name){
  const a=document.createElement("a"),url=URL.createObjectURL(blob);
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
const PHOTO_MIME_BY_EXT={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",heic:"image/heic",heif:"image/heif",gif:"image/gif",bmp:"image/bmp",avif:"image/avif",tif:"image/tiff",tiff:"image/tiff"};
const PHOTO_EXT_BY_MIME={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/heic":"heic","image/heif":"heif","image/gif":"gif","image/bmp":"bmp","image/avif":"avif","image/tiff":"tiff"};
function mimeFromPath(path){return PHOTO_MIME_BY_EXT[String(path).split(".").pop().toLowerCase()]||"application/octet-stream"}
async function photoAsBlob(value){
  if(!value)return null;
  if(value instanceof Blob)return value;
  if(typeof value==="string"&&value.startsWith("data:image/"))return await (await fetch(value)).blob();
  throw new Error("A snag photo is not in a supported format.");
}
function formatBackupSize(bytes){return bytes>=1024*1024?(bytes/1024/1024).toFixed(1)+" MB":Math.ceil(bytes/1024)+" KB"}
function photoSizeForEstimate(value){return value instanceof Blob?value.size:typeof value==="string"?Math.floor(value.length*.75):typeof value?.size==="number"?value.size:0}
function backupCounts(list){
  let snags=0,trashed=0,photos=0,bytes=0;
  for(const p of list){
    trashed+=trashSnags(p).length;
    for(const s of allProjectSnags(p)){
      snags++;
      for(const field of ["originalPhoto","closedPhoto"])if(s[field]){photos++;bytes+=photoSizeForEstimate(s[field])}
    }
  }
  return {snags,trashed,active:snags-trashed,photos,bytes};
}
function backupPhotoInventory(s){return {
  originalPhoto:s.originalPhoto?{size:photoSizeForEstimate(s.originalPhoto)}:null,
  closedPhoto:s.closedPhoto?{size:photoSizeForEstimate(s.closedPhoto)}:null
}}
function selectedBackupProjects(){return backupProjects.filter(p=>backupSelectedIds.has(p.id))}
function updateBackupEstimate(){
  const list=selectedBackupProjects(),counts=backupCounts(list),all=!!backupProjects.length&&list.length===backupProjects.length;
  $("backupScopeLabel").textContent=all?"All projects (including Trash)":list.length===1?list[0].name+(list[0].deletedAt?" (Trash)":""):list.length?list.length+" projects selected":"Select projects";
  const selectAll=$("backupSelectAll");selectAll.checked=all;selectAll.indeterminate=list.length>0&&!all;selectAll.disabled=backupBusy||!backupProjects.length;
  for(const input of $("backupProjectList").querySelectorAll("input")){input.checked=backupSelectedIds.has(input.value);input.disabled=backupBusy}
  $("backupEstimate").textContent=list.length+" project(s) · "+counts.snags+" snag(s) ("+counts.trashed+" in Snag Trash) · "+counts.photos+" photo(s)";
  $("compactEstimate").textContent=counts.photos?"Estimated photo data: up to "+formatBackupSize(counts.photos*BACKUP_PHOTO_LIMIT)+" + project data":"Project data only — no photos";
  $("originalEstimate").textContent="Estimated original photo data: "+formatBackupSize(counts.bytes)+" + project data";
  $("downloadBackup").disabled=backupBusy||!list.length;$("downloadFullBackup").disabled=backupBusy||!list.length;
}
function setBackupDropdown(open){
  $("backupScope").setAttribute("aria-expanded",String(open));$("backupOptions").classList.toggle("hidden",!open);
}
async function openBackupModal(){
  if(backupBusy)return;
  const task=beginLoading("Opening backup & restore","Reading saved projects…");
  try{
    backupProjects=(await storedProjects()).map(p=>({id:p.id,name:p.name,deletedAt:p.deletedAt,snags:(p.snags||[]).map(backupPhotoInventory),snagTrash:trashSnags(p).map(backupPhotoInventory)}));
    backupSelectedIds=new Set(backupProjects.map(p=>p.id));
    const options=$("backupProjectList");options.replaceChildren();
    for(const p of backupProjects){
      const row=document.createElement("label");row.className="backup-check";
      const check=document.createElement("input");check.type="checkbox";check.value=p.id;check.checked=true;
      const name=document.createElement("span");name.textContent=p.name+(p.deletedAt?" (Project Trash)":"");
      check.onchange=()=>{if(check.checked)backupSelectedIds.add(p.id);else backupSelectedIds.delete(p.id);updateBackupEstimate()};
      row.appendChild(check);row.appendChild(name);options.appendChild(row);
    }
    setBackupDropdown(false);$("backupProgress").textContent="";updateBackupEstimate();modal("backupModal");
  }finally{await finishLoading(task)}
}
function setBackupBusy(busy){
  backupBusy=busy;$("backupScope").disabled=busy;$("restoreFile").disabled=busy;$("closeBackupBtn").disabled=busy;updateBackupEstimate();
}
async function backup(compact=true){
  if(backupBusy)return;
  if(!window.JSZip){alert("ZIP support is not loaded yet. Refresh QuickOps and retry.");return}
  const chosen=selectedBackupProjects(),chosenIds=new Set(chosen.map(p=>p.id)),allSelected=chosen.length===backupProjects.length;
  if(!chosen.length){toast("No projects to back up.");return}
  if(!compact&&!confirm("Original-quality backup keeps all photo bytes and can be very large. Continue?"))return;
  setBackupBusy(true);
  const task=beginLoading("Preparing backup","Reading selected projects…",0,LOADING_TIMINGS.backup);
  let failure=null;
  const progress=(msg,percent=null,phase="")=>{$("backupProgress").textContent=msg;updateLoading(task,msg,percent,phase)};
  try{
    await yieldToUI();progress("Reading selected projects…");
    const records=(await allRecords()).filter(p=>p.kind==="project"&&chosenIds.has(p.id));
    if(!records.length)throw new Error("No selected projects remain.");
    const counts=backupCounts(records),zip=new JSZip(),imageFiles=[],imageDetails={};
    let done=0,sourcePhotoBytes=0,backupPhotoBytes=0;
    // Copy project fields and snag metadata without serializing any original
    // Blob or legacy Base64 photo into project.json, even temporarily.
    const projectRecords=[];
    for(let pi=0;pi<records.length;pi++){
      const sourceProject=records[pi],targetProject={...sourceProject,snags:[],snagTrash:[]};
      projectRecords.push(targetProject);
      for(const collection of ["snags","snagTrash"]){
      const sourceSnags=collection==="snags"?(sourceProject.snags||[]):trashSnags(sourceProject);
      for(let si=0;si<sourceSnags.length;si++){
        const sourceSnag=sourceSnags[si];
        const {originalPhoto,closedPhoto,...details}=sourceSnag;
        const targetSnag={...details,originalPhoto:null,closedPhoto:null};
        targetProject[collection].push(targetSnag);
        for(const field of ["originalPhoto","closedPhoto"]){
          if(!sourceSnag[field])continue;
          const label=field==="originalPhoto"?"original":"closed";
          progress((compact?"Optimising":"Packaging")+" photo "+(done+1)+" of "+counts.photos+"…",done/Math.max(1,counts.photos)*100,"Photos processed");
          let original,backupPhoto;
          try{
            original=await photoAsBlob(sourceSnag[field]);
            if(!original.size)throw new Error("Photo file is empty.");
            backupPhoto=compact?await compressMasterPhoto(original):original;
            if(compact&&backupPhoto.size>BACKUP_PHOTO_LIMIT)throw new Error("Photo exceeds the compact size limit.");
          }catch(e){
            throw new Error((sourceProject.name||"Project")+" · snag "+serial(sourceSnag.serialNumber||si+1)+" · "+label+" photo: "+e.message+(compact?" Use an original-quality backup if this format is not supported.":""));
          }
          const ext=PHOTO_EXT_BY_MIME[backupPhoto.type]||"img";
          const path="images/project_"+String(pi+1).padStart(3,"0")+(collection==="snagTrash"?"/trash_snag_":"/snag_")+String(si+1).padStart(4,"0")+"_"+label+"."+ext;
          // Already-compressed photo files gain little from DEFLATE. Store them
          // directly; compress the JSON metadata separately.
          zip.file(path,backupPhoto,{compression:"STORE"});
          targetSnag[field]={__quickopsImageRef:path,mimeType:backupPhoto.type||"application/octet-stream"};
          imageFiles.push(path);
          imageDetails[path]={mimeType:targetSnag[field].mimeType,bytes:backupPhoto.size};
          sourcePhotoBytes+=original.size;backupPhotoBytes+=backupPhoto.size;done++;
          progress("Processed "+done+" of "+counts.photos+" photos",done/Math.max(1,counts.photos)*100,"Photos processed");
        }
      }
      }
    }
    const exportedAt=new Date().toISOString();
    const projectPayload={app:"QuickOps",version:2,appVersion:"1.06",exportedAt,records:projectRecords};
    const info={app:"QuickOps",backupFormat:"QuickOps ZIP Backup",backupVersion:2,appVersion:"1.06",imageMode:compact?"compact-jpeg-max-200KiB":"original-quality",createdAt:exportedAt,projectCount:projectRecords.length,snagCount:counts.snags,activeSnagCount:counts.active,trashedSnagCount:counts.trashed,photoCount:imageFiles.length,sourcePhotoBytes,backupPhotoBytes,photoLimitBytes:compact?BACKUP_PHOTO_LIMIT:null,images:imageFiles,imageDetails};
    zip.file("project.json",JSON.stringify(projectPayload),{compression:"DEFLATE"});
    zip.file("backup_info.json",JSON.stringify(info,null,2),{compression:"DEFLATE"});
    progress("Building ZIP archive…");
    const blob=await zip.generateAsync({type:"blob",mimeType:"application/zip",compression:"STORE",streamFiles:true},
      meta=>progress("Building ZIP archive…",meta.percent,"ZIP archive"));
    const scopeLabel=allSelected?"All_Projects":records.length>1?"Selected_Projects":String(records[0].name||"Project").replace(/[\\/:*?"<>|]/g,"_").slice(0,70);
    await finishLoading(task,{detail:"Backup ready."});
    download(blob,"QuickOps_"+scopeLabel+"_"+(compact?"Compact":"Original")+"_Backup_"+today()+".zip");
    progress("Backup ready · "+formatBackupSize(blob.size)+" · "+imageFiles.length+" photos"+(compact&&sourcePhotoBytes?(" · "+Math.max(0,Math.round((1-backupPhotoBytes/sourcePhotoBytes)*100))+"% smaller photo data"):""));
    toast("Backup ready · "+formatBackupSize(blob.size));
  }catch(err){console.error("Backup failed",err);progress("Backup not created. No records or photos have been changed.");failure=err}
  finally{await finishLoading(task,{success:false});setBackupBusy(false)}
  if(failure)alert("Could not create backup: "+failure.message)
}
function photoSignature(value){
  if(!value)return "none";
  if(value instanceof Blob)return `${value.type}:${value.size}`;
  if(typeof value==="string")return `str:${value.length}`;
  return JSON.stringify(value);
}
function duplicateEntryKey(s){
  const fields=Object.values(COPY_FIELDS).map(key=>String(s[key]??"").trim());
  fields.push(statusOf(s),String(s.closedDate??""));
  return JSON.stringify(fields);
}
function duplicatePhotoKey(value){
  if(!value)return "none";
  if(value instanceof Blob)return "bytes:"+value.size;
  if(typeof value==="string")return "legacy:"+value.length;
  return "unknown";
}
function duplicateCandidateKey(s){
  return JSON.stringify([duplicateEntryKey(s),duplicatePhotoKey(s.originalPhoto),duplicatePhotoKey(s.closedPhoto)]);
}
function duplicateCandidateGroups(snags){
  const byKey=new Map();
  for(const snag of snags){
    const key=duplicateCandidateKey(snag);
    if(!byKey.has(key))byKey.set(key,[]);
    byKey.get(key).push(snag);
  }
  return [...byKey.values()].filter(group=>group.length>1);
}
async function identicalPhotoBytes(a,b,operation=null){
  if(!a||!b)return !a&&!b;
  try{
    const [left,right]=await waitOperation(Promise.all([photoAsBlob(a),photoAsBlob(b)]),operation);
    if(!left||!right||left.size!==right.size)return false;
    // Read in bounded chunks; don't hash or decode every project photo.
    const CHUNK=1024*1024;
    for(let pos=0;pos<left.size;pos+=CHUNK){
      operation?.check();
      const [x,y]=await waitOperation(Promise.all([left.slice(pos,pos+CHUNK).arrayBuffer(),right.slice(pos,pos+CHUNK).arrayBuffer()]),operation);
      const ax=new Uint8Array(x),ay=new Uint8Array(y);
      for(let i=0;i<ax.length;i++)if(ax[i]!==ay[i])return false;
    }
    return true;
  }catch(err){if(operation?.error)throw operation.error;console.warn("Duplicate photo comparison unavailable",err);return false}
}
async function sameDuplicateEvidence(a,b,operation=null){
  return duplicateEntryKey(a)===duplicateEntryKey(b)&&
    await identicalPhotoBytes(a.originalPhoto,b.originalPhoto,operation)&&await identicalPhotoBytes(a.closedPhoto,b.closedPhoto,operation);
}
async function exactDuplicateGroups(snags){
  const groups=[];
  for(const candidates of duplicateCandidateGroups(snags)){
    const matches=[];
    for(const snag of candidates){
      let found=null;
      for(const group of matches){if(await sameDuplicateEvidence(group[0],snag)){found=group;break}}
      if(found)found.push(snag);else matches.push([snag]);
    }
    groups.push(...matches.filter(group=>group.length>1).map(group=>group.sort((a,b)=>Number(a.serialNumber)-Number(b.serialNumber))));
  }
  return groups;
}
async function openDuplicateReview(){
  if(duplicateReviewBusy||!activeProjectId)return;
  duplicateReviewBusy=true;const projectId=activeProjectId,button=$("reviewDuplicatesBtn");
  button.disabled=true;button.textContent="Checking…";
  try{
    const p=await getProject(projectId);if(!p||projectId!==activeProjectId)return;
    const groups=await exactDuplicateGroups(p.snags||[]);if(projectId!==activeProjectId)return;
    const list=$("duplicateReviewList");list.replaceChildren();
    $("duplicateReviewSummary").textContent=groups.length?
      groups.length+" matching group"+(groups.length===1?"":"s")+". Open any snag to compare its details and move an unwanted copy to Snag Trash. Nothing is deleted automatically.":
      "No exact duplicates found. Matching text with different photographs may be separate findings.";
    for(const group of groups){
      const section=document.createElement("article");section.className="duplicate-group";
      const sample=group[0],heading=document.createElement("h3");heading.textContent=sample.description||"Snag";section.appendChild(heading);
      const info=document.createElement("p");info.className="muted";info.textContent=[sample.floor,sample.assetLocation,sample.date,normalizedCategory(sample.trade)].filter(Boolean).join(" · ");section.appendChild(info);
      const actions=document.createElement("div");actions.className="duplicate-group-actions";
      for(const snag of group){
        const view=document.createElement("button");view.type="button";view.className="secondary";view.textContent="Open "+serial(snag.serialNumber);
        const id=snag.id;view.onclick=safely(async()=>{modal("duplicateReviewModal",false);if(activeProjectId===projectId)await viewSnag(id)});
        actions.appendChild(view);
      }
      section.appendChild(actions);list.appendChild(section);
    }
    modal("duplicateReviewModal");
  }finally{duplicateReviewBusy=false;button.disabled=false;button.textContent="Review possible duplicates"}
}
function snagFingerprint(s){
  const copy={...s};delete copy.id;delete copy.serialNumber;delete copy.originalPhoto;delete copy.closedPhoto;delete copy.deletedAt;delete copy.trashIndex;delete copy.importedFromSnagId;
  return JSON.stringify(Object.fromEntries(Object.keys(copy).sort().map(key=>[key,copy[key]])));
}
async function decodeIncomingPhoto(value,zip){
  if(!value)return null;
  if(value&&typeof value==="object"&&value.__quickopsImageRef){
    const entry=zip?.file(value.__quickopsImageRef);
    if(!entry)throw new Error(`Missing image in ZIP: ${value.__quickopsImageRef}`);
    const bytes=await entry.async("uint8array");
    if(!bytes.length)throw new Error("Empty image in ZIP: "+value.__quickopsImageRef);
    const mime=typeof value.mimeType==="string"&&value.mimeType.startsWith("image/")?value.mimeType:mimeFromPath(value.__quickopsImageRef);
    return new Blob([bytes],{type:mime});
  }
  if(typeof value==="string"&&value.startsWith("data:image/"))return await (await fetch(value)).blob();
  if(value instanceof Blob)return value;
  throw new Error("Backup contains an unsupported photo reference.");
}
async function prepareIncomingRecords(records,zip,onProgress=null){
  if(!Array.isArray(records))throw new Error("Backup project records are missing.");
  const prepared=[];let completed=0;
  for(const raw of records){
    if(!raw||raw.kind!=="project"||typeof raw.id!=="string"||raw.id===SNAG_UNDO_ID||!Array.isArray(raw.snags)||(raw.snagTrash!==undefined&&!Array.isArray(raw.snagTrash)))throw new Error("Backup contains an invalid project record.");
    const p={...raw,snags:[],snagTrash:[]};
    for(const collection of ["snags","snagTrash"]){
      for(const rawSnag of raw[collection]||[]){
        if(!rawSnag||typeof rawSnag.id!=="string")throw new Error("Invalid snag in project "+(raw.name||raw.id)+".");
        const s={...rawSnag};
        s.originalPhoto=await decodeIncomingPhoto(rawSnag.originalPhoto,zip);
        s.closedPhoto=await decodeIncomingPhoto(rawSnag.closedPhoto,zip);
        if(collection==="snagTrash"){s.deletedAt=Number(s.deletedAt)||Date.now()}
        else{delete s.deletedAt;delete s.trashIndex}
        p[collection].push(s);completed++;if(onProgress)onProgress(completed);
      }
    }
    prepared.push(p);
  }
  return prepared;
}
function mergeProjectRecords(existing,incoming){
  const byId=new Map(existing.map(p=>[p.id,{...p,snags:[...(p.snags||[]).map(s=>({...s}))],snagTrash:trashSnags(p).map(s=>({...s}))}]));
  const changed=new Set();
  let addedProjects=0,addedSnags=0,addedTrash=0,duplicates=0,conflicts=0;
  for(const source of incoming){
    let target=byId.get(source.id);
    if(!target){target={...source,snags:[],snagTrash:[]};byId.set(target.id,target);addedProjects++}
    changed.add(target.id);
    if(!allProjectSnags(target).length&&source.lastEntry)target.lastEntry={...source.lastEntry};
    target.lastSerialNumber=Math.max(Number(target.lastSerialNumber)||0,Number(source.lastSerialNumber)||0);
    for(const collection of ["snags","snagTrash"]){
      for(const incomingSnag of source[collection]||[]){
        const current=allProjectSnags(target);
        const prior=current.find(s=>s.id===incomingSnag.id);
        // A repeated restore or older backup must not revive an already trashed
        // record. Preserve the local collection and fill only missing photos.
        const match=current.find(s=>(s.id===incomingSnag.id||s.importedFromSnagId===incomingSnag.id)&&snagFingerprint(s)===snagFingerprint(incomingSnag));
        if(match){
          if(!match.originalPhoto&&incomingSnag.originalPhoto)match.originalPhoto=incomingSnag.originalPhoto;
          if(!match.closedPhoto&&incomingSnag.closedPhoto)match.closedPhoto=incomingSnag.closedPhoto;
          duplicates++;continue
        }
        let record={...incomingSnag};
        // Conflict IDs or serial collisions are preserved, never overwritten.
        if(prior){record.id=uid();record.importedFromSnagId=incomingSnag.id;record.serialNumber=nextSerial(target);conflicts++}
        else if(!Number.isInteger(Number(record.serialNumber))||Number(record.serialNumber)<1||current.some(s=>Number(s.serialNumber)===Number(record.serialNumber))){record.serialNumber=nextSerial(target);conflicts++}
        const targetCollection=collection==="snagTrash"||(prior&&target.snagTrash.some(s=>s.id===prior.id))?"snagTrash":"snags";
        if(targetCollection==="snagTrash"){record.deletedAt=record.deletedAt||prior?.deletedAt||Date.now();addedTrash++}
        else{delete record.deletedAt;delete record.trashIndex}
        target[targetCollection].push(record);addedSnags++;
      }
    }
    reserveSerials(target);
  }
  const merged=[...byId.values()];
  return {changed:merged.filter(p=>changed.has(p.id)),summary:{projects:addedProjects,snags:addedSnags,trashed:addedTrash,duplicates,conflicts,totalProjects:merged.length,totalSnags:merged.reduce((n,p)=>n+allProjectSnags(p).length,0)}};
}
async function mergeIncomingRecords(incoming){
  // One atomic merge; no partial delete or overwrite if aborted.
  return storageTransaction("readwrite",(store,done,fail,active)=>{
    const r=store.getAll();
    r.onsuccess=()=>{if(!active())return;try{
      const existing=r.result.filter(p=>p.kind==="project");
      const result=mergeProjectRecords(existing,incoming);
      result.changed.forEach(p=>store.put(p));done(result.summary);
    }catch(e){fail(e)}};
    r.onerror=()=>fail(r.error||new Error("Import read failed"));
  },{timeout:120000});
}
async function restore(file,index=1,total=1){
  const task=beginLoading("Restoring backup","Reading backup "+index+" of "+total+"…",0,LOADING_TIMINGS.restore);
  let message="",success=false;
  try{
    await yieldToUI();
    let parsed,zip=null;
    if(file.name.toLowerCase().endsWith(".zip")){
      if(!window.JSZip)throw new Error("ZIP support is unavailable. Connect to the internet and retry.");
      zip=await JSZip.loadAsync(file);
      const projectEntry=zip.file("project.json");
      if(!projectEntry)throw new Error("ZIP backup does not contain project.json.");
      parsed=JSON.parse(await projectEntry.async("string"));
      if(parsed.app!=="QuickOps"||!Array.isArray(parsed.records))throw new Error("Invalid QuickOps ZIP backup.");
      const infoEntry=zip.file("backup_info.json");
      if(infoEntry){const info=JSON.parse(await infoEntry.async("string"));if(info.app!=="QuickOps")throw new Error("Invalid backup_info.json.");}
    }else{
      parsed=JSON.parse(await file.text());
      if(parsed.app!=="QuickOps"||!Array.isArray(parsed.records))throw new Error("Invalid QuickOps JSON backup.");
    }
    updateLoading(task,"Validating records and photographs…");
    const count=parsed.records.reduce((n,p)=>n+allProjectSnags(p).length,0);
    const incoming=await prepareIncomingRecords(parsed.records,zip,done=>updateLoading(task,"Validated "+done+" of "+count+" snags",done/Math.max(1,count)*100,"Snags validated"));
    const photoCount=incoming.reduce((n,p)=>n+allProjectSnags(p).reduce((m,s)=>m+(s.originalPhoto?1:0)+(s.closedPhoto?1:0),0),0);
    updateLoading(task,"Merging validated project data…");await yieldToUI();
    const summary=await mergeIncomingRecords(incoming);
    await renderProjects();
    message=`Import complete.\nNew projects: ${summary.projects}\nNew snags: ${summary.snags} (${summary.trashed} in Snag Trash)\nDuplicate snags skipped: ${summary.duplicates}\nConflicting snag IDs preserved as new entries: ${summary.conflicts}\nPhotographs imported: ${photoCount}\n\nExisting projects and records were not cleared.`;success=true;
  }catch(e){console.error("Import failed",e);message="Unable to import backup: "+e.message}
  finally{await finishLoading(task,{success,detail:"Backup restored."})}
  if(message)alert(message);
  if(success)toast("Backup merged successfully.");
}
$("newProjectBtn").onclick=()=>openProjectForm();
$("projectForm").onsubmit=async e=>{e.preventDefault();const name=$("projectName").value.trim();if(!name)return;
  if(projectEditId){const place=$("projectPlace").value.trim();const updated=await updateRecovery(projectEditId,(p,undo,store)=>{if(!p||p.deletedAt)return false;p.name=name;p.location=place;store.put(p);return true});if(!updated)return;toast("Project updated.")}
  else{await putRecord({id:uid(),kind:"project",name,location:$("projectPlace").value.trim(),createdAt:Date.now(),snags:[],snagTrash:[],lastSerialNumber:0});$("projectSearch").value="";toast("Project created.")}
  projectEditId=null;$("projectForm").reset();modal("projectModal",false);await renderProjects();
};
$("backBtn").onclick=safely(renderProjects);
$("navProjects").onclick=safely(renderProjects);
$("navTrash").onclick=safely(renderTrash);
$("trashBackBtn").onclick=safely(renderProjects);
$("emptyTrashBtn").onclick=safely(emptyTrash);
// The Undo control is assigned only while a valid project-specific token is shown.
$("snagUndoBtn").disabled=true;
document.addEventListener("visibilitychange",()=>{if(!document.hidden)recheckSnagUndoVisibility()});
window.addEventListener("pageshow",recheckSnagUndoVisibility,{passive:true});
$("navBackup").onclick=safely(openBackupModal);
$("projectSearch").addEventListener("input",safely(renderProjects));
$("addSnagBtn").onclick=safely(()=>openSnagForm());
$("floatingAddSnag").onclick=safely(()=>openSnagForm());
$("copyLastBtn").onclick=copyLastEntry;
$("reviewDuplicatesBtn").onclick=safely(openDuplicateReview);
$("snagForm").addEventListener("input",hideCopyLast);
$("snagForm").addEventListener("change",hideCopyLast);
$("navSnagTrash").onclick=safely(()=>renderSnagTrash(activeProjectId));
$("snagTrashBackBtn").onclick=safely(()=>openProject(activeProjectId,{keepFilters:true}));
window.addEventListener("scroll",scheduleFloatingAdd,{passive:true});
window.addEventListener("resize",scheduleFloatingAdd,{passive:true});
window.addEventListener("resize",scheduleSnagViewport,{passive:true});
window.visualViewport?.addEventListener("resize",scheduleSnagViewport,{passive:true});
window.visualViewport?.addEventListener("scroll",scheduleSnagViewport,{passive:true});
function recoverSnagInteraction(){
  if(document.hidden)return;
  snagTouch=null;
  if(saveAttempt){try{saveAttempt.check()}catch{/* cancellation releases the form in finally */}}
  if(snagPageLock){
    snagViewportFrame=0;scheduleSnagViewport();
    // Returning from native photo/keyboard UI, restore interaction only when
    // no actual loader or save owns the form.
    if(!loadingActive&&!formOpening&&!saveAttempt&&liveForm(snagFormSession)){
      $("snagModal").inert=false;setSnagSaving(false);
    }
  }else if($("snagModal").classList.contains("hidden")){$("snagForm").inert=false;$("snagFields").inert=false;$("snagFields").disabled=false}
}
window.addEventListener("pageshow",recoverSnagInteraction,{passive:true});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){if(cameraOperation||cameraStream)stopCamera();return}
  recoverSnagInteraction();
});
$("snagModal").addEventListener("touchstart",startSnagTouch,{passive:true});
$("snagModal").addEventListener("touchmove",containSnagTouch,{passive:false});
$("snagModal").addEventListener("touchend",()=>{snagTouch=null},{passive:true});
$("snagModal").addEventListener("touchcancel",()=>{snagTouch=null},{passive:true});
$("exportModal").addEventListener("close",scheduleFloatingAdd);
$("confirmDialog").addEventListener("close",scheduleFloatingAdd);
if(typeof MutationObserver==="function"){const observer=new MutationObserver(scheduleFloatingAdd);for(const node of document.querySelectorAll(".modal-backdrop,#loadingScreen,dialog,#projectRegister,#detailScreen"))observer.observe(node,{attributes:true,attributeFilter:["class","open"]})}
$("filterToggle").onclick=()=>setFilterPanel($("filterPanel").classList.contains("hidden"));
$("filterPanel").onsubmit=e=>{e.preventDefault();return safely(applySnagFilters)(e)};
$("filterReset").onclick=safely(async()=>{clearFilters();await renderSnags()});
$("clearActiveFilters").onclick=safely(async()=>{clearFilters();await renderSnags()});
$("stopSaveBtn").onclick=stopSnagSave;
$("snagForm").onsubmit=e=>{
  e.preventDefault();const session=snagFormSession;
  return saveSnag(e,session).catch(err=>{console.error("Snag save failed",err);toast(session?.saved?"Snag saved. Reopen the project to refresh.":"Could not save the snag. Please try again.")});
};
$("exportBtn").onclick=safely(openExcelExport);
$("exportAll").onchange=updateExportChoice;
$("exportFiltered").onchange=updateExportChoice;
$("exportClose").onclick=dismissExport;
$("exportCancel").onclick=dismissExport;
$("exportModal").addEventListener("close",()=>{if(!$("exportModal").open)exportSelection=null});
$("exportForm").onsubmit=e=>{
  e.preventDefault();
  const selection=exportSelection;if(!selection||excelBusy)return;
  const scope=selection.allowFiltered&&$("exportFiltered").checked?"filtered":"all";
  dismissExport();return exportExcel(selection,scope);
};
$("backupScope").onclick=()=>setBackupDropdown($("backupOptions").classList.contains("hidden"));
$("backupSelectAll").onchange=e=>{backupSelectedIds=new Set(e.target.checked?backupProjects.map(p=>p.id):[]);updateBackupEstimate()};
$("downloadBackup").onclick=()=>backup(true);
$("downloadFullBackup").onclick=()=>backup(false);
$("restoreFile").onchange=async e=>{
  if(backupBusy)return;
  const files=[...(e.target.files||[])];if(!files.length)return;
  setBackupBusy(true);$("backupProgress").textContent="Validating and merging backups…";
  try{for(let i=0;i<files.length;i++)await restore(files[i],i+1,files.length)}
  finally{e.target.value="";setBackupBusy(false);await openBackupModal()}
};
$("viewContent").addEventListener("click",()=>{});
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>modal(b.dataset.close,false));
bindPhoto("original");bindPhoto("closed");
document.querySelectorAll("[data-open-camera]").forEach(b=>b.addEventListener("click",()=>openCamera(b.dataset.openCamera)));
$("closeCameraBtn").onclick=stopCamera;$("flashBtn").onclick=toggleTorch;$("captureBtn").onclick=captureCameraPhoto;
$("nativeCameraBtn").onclick=()=>nativeCamera(cameraTarget);

async function initializeQuickOps(){
  const task=beginLoading("Starting QuickOps","Opening your workspace…",0,loadingLaunchTime());
  try{
    await openDB();updateLoading(task,"Checking saved projects…");
    await migrateLegacyUndo();await migrateLegacyValues();await renderProjects();recordSuccessfulLaunch();await finishLoading(task,{detail:"Workspace ready."});
  }catch(e){startupFailure(task,e)}
}
initializeQuickOps();
window.addEventListener("pagehide",()=>{stopCamera();if(saveAttempt)stopSnagSave()});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));
