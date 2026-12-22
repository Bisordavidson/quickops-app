const DB_NAME = "quickops-local";
const STORE = "records";
let db, activeProjectId = null, activeSnagId = null, editMode = false, projectEditId = null;
let originalBlob = null, closedBlob = null;
let cameraStream = null, cameraTarget = null, torchOn = false, torchAvailable = false;

const $ = id => document.getElementById(id);
const today = () => new Date().toISOString().slice(0,10);
const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"id"});r.onsuccess=()=>{db=r.result;resolve(db)};r.onerror=()=>reject(r.error)})}
function allRecords(){return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error)})}
function putRecord(v){return new Promise((resolve,reject)=>{const t=db.transaction(STORE,"readwrite");t.objectStore(STORE).put(v);t.oncomplete=resolve;t.onerror=()=>reject(t.error)})}
function deleteRecord(id){return new Promise((resolve,reject)=>{const t=db.transaction(STORE,"readwrite");t.objectStore(STORE).delete(id);t.oncomplete=resolve;t.onerror=()=>reject(t.error)})}
async function projects(){return (await allRecords()).filter(x=>x.kind==="project")}
async function getProject(id){return (await projects()).find(p=>p.id===id)}
function show(id){$(id).classList.remove("hidden")}
function hide(id){$(id).classList.add("hidden")}
function toast(msg){$("toast").textContent=msg;show("toast");setTimeout(()=>hide("toast"),2500)}
function modal(id,on=true){on?show(id):hide(id)}
function openPhoto(blob){return blob?URL.createObjectURL(blob):""}
function statusOf(s){return s.status||"Open"}
function priorityClass(p){return String(p||"Medium").toLowerCase().replace(/[^a-z]/g,"")}
function serial(n){return String(n).padStart(3,"0")}
const CATEGORIES=["HVAC","ELECTRICAL","PLUMBING","CIVIL","MECHANICAL","FLS","CBES","OTHERS","SPECIALIST","FACADE"];
function normalizedCategory(value){const v=String(value||"").toUpperCase();if(CATEGORIES.includes(v))return v;if(["BMS","CBS","SPECIALISED","SPECIALIZED"].includes(v))return "SPECIALIST";if(v==="OTHER")return "OTHERS";return "OTHERS"}
function normalizedPriority(value){return String(value||"").toLowerCase()==="critical"?"High":(["Low","Medium","High"].find(x=>x.toLowerCase()===String(value||"").toLowerCase())||"Medium")}
async function migrateLegacyValues(){for(const p of await projects()){let changed=false;for(const s of p.snags||[]){const c=normalizedCategory(s.trade),pr=normalizedPriority(s.priority);if(s.trade!==c){s.trade=c;changed=true}if(s.priority!==pr){s.priority=pr;changed=true}for(const field of ["originalPhoto","closedPhoto"]){if(typeof s[field]==="string"&&s[field].startsWith("data:image/")){try{s[field]=await (await fetch(s[field])).blob();changed=true}catch(err){console.warn("Legacy photo conversion failed",field,err)}}}}if(changed)await putRecord(p)}}

async function renderProjects(){
  hide("detailScreen");show("projectsScreen");
  const list=$("projectList");list.innerHTML="";
  const ps=(await projects()).sort((a,b)=>b.createdAt-a.createdAt);
  $("emptyProjects").classList.toggle("hidden",ps.length>0);
  ps.forEach(p=>{
    const snags=p.snags||[],open=snags.filter(s=>statusOf(s)!=="Closed").length,closed=snags.length-open;
    const card=document.createElement("article");card.className="project-card-wrap";
    card.innerHTML=`<button type="button" class="project-card-open"><h3>${esc(p.name)}</h3><p>${esc(p.location||"Project location not specified")}</p><div class="card-bottom"><span><b>${snags.length}</b> Total</span><span><b>${open}</b> Open</span><span><b>${closed}</b> Closed</span></div></button><div class="project-actions"><button type="button" class="project-edit">Edit project</button><button type="button" class="project-delete">Delete project</button></div>`;
    card.querySelector(".project-card-open").onclick=()=>openProject(p.id);
    card.querySelector(".project-edit").onclick=()=>openProjectForm(p);
    card.querySelector(".project-delete").onclick=()=>deleteProject(p);
    list.appendChild(card);
  });
}
function openProjectForm(project=null){
  projectEditId=project?.id||null;
  $("projectModalTitle").textContent=project?"Edit project":"Create project";
  $("saveProjectBtn").textContent=project?"Save changes":"Create project";
  $("projectName").value=project?.name||"";$("projectPlace").value=project?.location||"";
  modal("projectModal");
}
async function deleteProject(project){
  const count=(project.snags||[]).length;
  const message=`Delete project “${project.name}” and all ${count} associated snag${count===1?"":"s"}? This cannot be undone. Download a backup first if you may need these records.`;
  if(!confirm(message))return;
  await deleteRecord(project.id);
  if(activeProjectId===project.id)activeProjectId=null;
  await renderProjects();toast("Project and associated snags deleted.");
}
async function openProject(id){
  activeProjectId=id;const p=await getProject(id);if(!p)return;
  hide("projectsScreen");show("detailScreen");
  $("projectTitle").textContent=p.name;$("projectLocation").textContent=p.location;
  renderSnags();
}
async function renderSnags(){
  const p=await getProject(activeProjectId);if(!p)return;
  const snags=[...p.snags].sort((a,b)=>a.serialNumber-b.serialNumber);
  $("totalCount").textContent=snags.length;
  $("openCount").textContent=snags.filter(s=>statusOf(s)!=="Closed").length;
  $("closedCount").textContent=snags.filter(s=>statusOf(s)==="Closed").length;
  $("emptySnags").classList.toggle("hidden",snags.length>0);
  const list=$("snagList");list.innerHTML="";
  snags.forEach(s=>{
    const b=document.createElement("button");b.className="snag-row";
    b.innerHTML=`<span class="snag-num">${serial(s.serialNumber)}</span><span class="snag-main"><strong>${esc(s.assetDetails||"Asset not specified")}</strong><small>${esc(s.description)} · ${esc(s.trade)}</small></span><span class="pill ${priorityClass(s.priority)}">${esc(s.priority)}</span><span class="pill ${statusOf(s)==="Closed"?"closed":""}">${esc(statusOf(s))}</span>`;
    b.onclick=()=>viewSnag(s.id);list.appendChild(b);
  });
}
function nextSerial(p){return Math.max(0,...p.snags.map(s=>s.serialNumber||0))+1}
function resetPhotoPreview(which){const input=$(which+"Photo"),preview=$(which+"Preview");input.value="";preview.src="";hide(which+"Preview");if(which==="original")originalBlob=null;else closedBlob=null}
function setPhotoBlob(which, blob){
  if(which==="original")originalBlob=blob;else closedBlob=blob;
  const img=$(which+"Preview");
  if(img.dataset.objectUrl)URL.revokeObjectURL(img.dataset.objectUrl);
  img.dataset.objectUrl=URL.createObjectURL(blob);img.src=img.dataset.objectUrl;show(which+"Preview");
}
async function compressMasterPhoto(source){
  const img=await loadImage(source);
  let maxEdge=1920,quality=.84,blob=null;
  for(let dimensionTry=0;dimensionTry<4;dimensionTry++){
    const scale=Math.min(maxEdge/Math.max(img.width,img.height),1);
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.width*scale));
    canvas.height=Math.max(1,Math.round(img.height*scale));
    const ctx=canvas.getContext("2d",{alpha:false});
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    for(const q of [quality,.80,.76,.72,.68]){
      blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",q));
      if(blob&&blob.size<=400*1024)break;
    }
    if(blob&&blob.size<=450*1024)break;
    maxEdge=Math.round(maxEdge*.88);quality=.78;
  }
  if(!blob)throw new Error("This image format could not be processed by the browser.");
  return blob;
}
async function chooseAndProcessPhoto(which,file){
  if(!file)return;
  if(!file.type.startsWith("image/")){toast("Please select an image.");return}
  // Keep the selected source image intact in local storage. Compression is applied
  // to a separate copy when creating a compact ZIP backup or Excel report.
  setPhotoBlob(which,file.slice(0,file.size,file.type));
  toast(`Photo added · ${(file.size/1024).toFixed(0)} KB`);
}
function bindPhoto(which){
  $(which+"Photo").addEventListener("change",async e=>{
    const file=e.target.files?.[0];await chooseAndProcessPhoto(which,file);e.target.value="";
  });
  $(which+"CameraPhoto").addEventListener("change",async e=>{
    const file=e.target.files?.[0];await chooseAndProcessPhoto(which,file);e.target.value="";
  });
}
async function stopCamera(){
  if(cameraStream){cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null;}
  const video=$("cameraVideo");if(video)video.srcObject=null;
  torchOn=false;torchAvailable=false;modal("cameraModal",false);
}
async function openCamera(which){
  cameraTarget=which;
  if(!navigator.mediaDevices?.getUserMedia){toast("Camera preview is unavailable. Use the device camera option.");$(which+"CameraPhoto").click();return;}
  try{
    cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}}});
    const video=$("cameraVideo");video.srcObject=cameraStream;await video.play();
    const track=cameraStream.getVideoTracks()[0],caps=track.getCapabilities?track.getCapabilities():{};
    torchAvailable=!!caps.torch;torchOn=false;
    $("flashBtn").disabled=!torchAvailable;$("flashBtn").textContent=torchAvailable?"Flash OFF":"Flash unavailable";
    $("cameraStatus").textContent=torchAvailable?"Rear camera ready. Flash can be switched ON or OFF.":"Camera ready. This browser does not expose torch control; use ‘Use device camera’ for the phone’s native flash controls.";
    $("captureBtn").disabled=false;modal("cameraModal");
  }catch(err){
    console.warn("Camera access failed",err);toast("Could not open camera. Check camera permission or use the device camera option.");
    $(which+"Photo").click();
  }
}
async function toggleTorch(){
  if(!cameraStream||!torchAvailable)return;
  const track=cameraStream.getVideoTracks()[0];
  try{torchOn=!torchOn;await track.applyConstraints({advanced:[{torch:torchOn}]});$("flashBtn").textContent="Flash "+(torchOn?"ON":"OFF");}
  catch(err){torchOn=false;$("flashBtn").textContent="Flash unavailable";$("flashBtn").disabled=true;$("cameraStatus").textContent="Flash control is not supported by this device/browser. Use the device camera option.";}
}
async function captureCameraPhoto(){
  const video=$("cameraVideo");if(!video.videoWidth||!video.videoHeight){toast("Camera is not ready yet.");return;}
  const canvas=document.createElement("canvas");canvas.width=video.videoWidth;canvas.height=video.videoHeight;
  canvas.getContext("2d").drawImage(video,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.94));
  if(!blob){toast("Could not capture photo.");return;}
  const target=cameraTarget;await stopCamera();setPhotoBlob(target,blob);toast(`Photo captured · ${(blob.size/1024).toFixed(0)} KB`);
}

async function openSnagForm(snag=null){
  editMode=!!snag;originalBlob=snag?.originalPhoto||null;closedBlob=snag?.closedPhoto||null;
  $("snagModalTitle").textContent=snag?"Edit snag":"Add snag";
  $("snagEyebrow").textContent=snag?"UPDATE INSPECTION ITEM":"NEW INSPECTION ITEM";
  const currentProject=await getProject(activeProjectId);
  $("serialNo").value=snag?serial(snag.serialNumber):serial(nextSerial(currentProject||{snags:[]}));
  $("snagDate").value=snag?.date||today();
  $("assetDetails").value=snag?.assetDetails||"";
  $("assetLocation").value=snag?.assetLocation||"";
  $("floor").value=snag?.floor||"";
  $("snagDescription").value=snag?.description||"";
  $("proposedAction").value=snag?.proposedAction||"";
  const tradeOptions=[...$("trade").options].map(o=>o.value);
  $("trade").value=snag?normalizedCategory(snag.trade):"HVAC";$("priority").value=normalizedPriority(snag?.priority);
  for(const which of ["original","closed"]){
    const blob=which==="original"?originalBlob:closedBlob, img=$(which+"Preview");
    $(which+"Photo").value="";
    if(blob){img.src=URL.createObjectURL(blob);show(which+"Preview")}else{img.src="";hide(which+"Preview")}
  }
  activeSnagId=snag?.id||null;modal("snagModal");
}
async function saveSnag(e){
  e.preventDefault();const p=await getProject(activeProjectId);if(!p)return;
  const desc=$("snagDescription").value.trim();if(!desc){toast("Please enter a snag description.");return}
  const old=editMode?p.snags.find(s=>s.id===activeSnagId):null;
  const snag={id:old?.id||uid(),serialNumber:old?.serialNumber||nextSerial(p),date:$("snagDate").value||today(),assetDetails:$("assetDetails").value.trim(),assetLocation:$("assetLocation").value.trim(),floor:$("floor").value.trim(),description:desc,proposedAction:$("proposedAction").value.trim(),trade:normalizedCategory($("trade").value),priority:normalizedPriority($("priority").value),status:old?.status||"Open",originalPhoto:originalBlob||old?.originalPhoto||null,closedPhoto:closedBlob||old?.closedPhoto||null,closedDate:old?.closedDate||null};
  if(old){p.snags=p.snags.map(s=>s.id===old.id?snag:s)}else p.snags.push(snag);
  await putRecord(p);modal("snagModal",false);await renderSnags();toast("Snag saved on this device.");
}
async function viewSnag(id){
  const p=await getProject(activeProjectId),s=p.snags.find(x=>x.id===id);if(!s)return;activeSnagId=id;
  $("viewSerial").textContent=serial(s.serialNumber);$("viewAsset").textContent=s.assetDetails||"Asset not specified";
  const date=new Date(s.date+"T00:00:00").toLocaleDateString();
  const photo=(blob,label)=>blob?`<div><span>${label}</span><img src="${openPhoto(blob)}" alt="${label}"></div>`:"";
  $("viewContent").innerHTML=`<div class="viewgrid"><div class="viewitem"><small>DATE</small><b>${esc(date)}</b></div><div class="viewitem"><small>ASSET LOCATION</small><b>${esc(s.assetLocation||"—")}</b></div><div class="viewitem"><small>FLOOR</small><b>${esc(s.floor||"—")}</b></div><div class="viewitem"><small>TRADE</small><b>${esc(s.trade)}</b></div><div class="viewitem"><small>PRIORITY</small><b>${esc(s.priority)}</b></div><div class="viewitem"><small>STATUS</small><b>${esc(statusOf(s))}</b></div></div><div class="viewdesc"><b>Snag description</b><br>${esc(s.description)}</div><div class="viewdesc"><b>Proposed action</b><br>${esc(s.proposedAction||"—")}</div><div class="viewphotos">${photo(s.originalPhoto,"Original picture")}${photo(s.closedPhoto,"Closed picture")}</div>`;
  $("deleteSnagBtn").onclick=async()=>{if(confirm("Delete this snag permanently?")){p.snags=p.snags.filter(x=>x.id!==id);await putRecord(p);modal("viewModal",false);renderSnags();toast("Snag deleted.")}};
  $("editSnagBtn").onclick=()=>{modal("viewModal",false);openSnagForm(s)};
  $("markClosedBtn").disabled = statusOf(s)==="Closed" || !s.closedPhoto;
  $("markClosedBtn").onclick=async()=>{await markClosed()};
  modal("viewModal");
}
async function markClosed(){
  const p=await getProject(activeProjectId),s=p.snags.find(x=>x.id===activeSnagId);if(!s)return;
  if(!s.closedPhoto){toast("Add a closed picture before closing this snag.");openSnagForm(s);return}
  s.status="Closed";s.closedDate=today();await putRecord(p);modal("viewModal",false);renderSnags();toast("Snag marked as closed.");
}
function loadImage(blob){return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=reject;img.src=url})}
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
async function exportExcel(){
  if(!window.ExcelJS){toast("Excel export library unavailable. Connect to the internet and retry.");return}
  const p=await getProject(activeProjectId);if(!p)return;
  const snags=[...p.snags].sort((a,b)=>a.serialNumber-b.serialNumber),photoCount=snags.filter(s=>s.originalPhoto).length;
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
  }
  ws.autoFilter={from:"A1",to:"H1"};ws.pageSetup={orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0,paperSize:ws.PAPERSIZE_A4};
  const safe=p.name.replace(/[\\/:*?"<>|]/g,"_"),buffer=await wb.xlsx.writeBuffer();
  download(new Blob([buffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),`${safe}_Snag_Register.xlsx`);
  const targetLabel=(snags.length/50).toFixed(2);
  if(embeddedPhotoCount!==photoCount)toast(`Excel exported, but ${photoCount-embeddedPhotoCount} photo(s) could not be embedded. Please retry or check those snag photos.`);
  else toast(`Excel exported with ${embeddedPhotoCount} photo(s). ${Math.round(buffer.byteLength/1024)} KB · target ~${targetLabel} MB for ${snags.length} snags.`);
}

function download(blob,name){const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
async function photoAsBlob(value){
  if(!value)return null;
  if(value instanceof Blob)return value;
  if(typeof value==="string"&&value.startsWith("data:image/"))return await (await fetch(value)).blob();
  throw new Error("A snag photo is not in a supported format.");
}
async function backup(compact=true){
  if(!window.JSZip){toast("ZIP library unavailable. Connect to the internet and retry.");return}
  try{
    const records=await allRecords(),zip=new JSZip(),imageFiles=[];
    const projectRecords=JSON.parse(JSON.stringify(records));
    for(let pi=0;pi<records.length;pi++){
      const sourceProject=records[pi],targetProject=projectRecords[pi];
      if(sourceProject.kind!=="project")continue;
      for(let si=0;si<(sourceProject.snags||[]).length;si++){
        const sourceSnag=sourceProject.snags[si],targetSnag=targetProject.snags[si];
        for(const field of ["originalPhoto","closedPhoto"]){
          if(!sourceSnag[field]){targetSnag[field]=null;continue}
          const original=await photoAsBlob(sourceSnag[field]);
          // Compact mode recompresses a copy only. Original-quality mode preserves the
          // source bytes. Neither option changes the photograph stored in IndexedDB.
          const backupPhoto=compact?await compressMasterPhoto(original):original;
          const suffix=field==="originalPhoto"?"original":"closed";
          const sourceExt=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/heic":"heic","image/heif":"heif"}[original.type]||"img");
          const ext=compact?"jpg":sourceExt;
          const safeId=String(sourceSnag.id||si+1).replace(/[^a-zA-Z0-9_-]/g,"").slice(0,32);
          const path=`images/project_${String(pi+1).padStart(3,"0")}/snag_${String(sourceSnag.serialNumber||si+1).padStart(3,"0")}_${safeId}_${suffix}.${ext}`;
          zip.file(path,backupPhoto);
          targetSnag[field]={__quickopsImageRef:path};
          imageFiles.push(path);
        }
      }
    }
    const projectPayload={app:"QuickOps",version:2,exportedAt:new Date().toISOString(),records:projectRecords};
    const info={app:"QuickOps",backupFormat:"QuickOps ZIP Backup",backupVersion:1,imageMode:compact?"compact-jpeg-1920px":"original-quality",createdAt:new Date().toISOString(),projectCount:projectRecords.length,snagCount:projectRecords.reduce((n,p)=>n+(p.snags||[]).length,0),photoCount:imageFiles.length,images:imageFiles};
    zip.file("project.json",JSON.stringify(projectPayload));
    zip.file("backup_info.json",JSON.stringify(info,null,2));
    toast("Preparing ZIP backup…");
    const blob=await zip.generateAsync({type:"blob",mimeType:"application/zip",compression:"DEFLATE",compressionOptions:{level:6}});
    download(blob,`QuickOps_Backup_${today()}.zip`);
    toast(`ZIP backup ready · ${(blob.size/1024/1024).toFixed(1)} MB · ${imageFiles.length} photos`);
  }catch(err){console.error("Backup failed",err);alert("Could not create backup: "+err.message)}
}
function photoSignature(value){
  if(!value)return "none";
  if(value instanceof Blob)return `${value.type}:${value.size}`;
  if(typeof value==="string")return `str:${value.length}`;
  return JSON.stringify(value);
}
function snagFingerprint(s){
  const copy={...s};delete copy.id;delete copy.originalPhoto;delete copy.closedPhoto;
  return JSON.stringify(copy);
}
async function decodeIncomingPhoto(value,zip){
  if(!value)return null;
  if(value&&typeof value==="object"&&value.__quickopsImageRef){
    const entry=zip?.file(value.__quickopsImageRef);
    if(!entry)throw new Error(`Missing image in ZIP: ${value.__quickopsImageRef}`);
    return await entry.async("blob");
  }
  if(typeof value==="string"&&value.startsWith("data:image/"))return await (await fetch(value)).blob();
  if(value instanceof Blob)return value;
  throw new Error("Backup contains an unsupported photo reference.");
}
async function prepareIncomingRecords(records,zip){
  if(!Array.isArray(records))throw new Error("Backup project records are missing.");
  const prepared=[];
  for(const raw of records){
    if(!raw||raw.kind!=="project"||typeof raw.id!=="string"||!Array.isArray(raw.snags))throw new Error("Backup contains an invalid project record.");
    const p={...raw,snags:[]};
    for(const rawSnag of raw.snags){
      if(!rawSnag||typeof rawSnag.id!=="string")throw new Error(`Invalid snag in project ${raw.name||raw.id}.`);
      const s={...rawSnag};
      s.originalPhoto=await decodeIncomingPhoto(rawSnag.originalPhoto,zip);
      s.closedPhoto=await decodeIncomingPhoto(rawSnag.closedPhoto,zip);
      p.snags.push(s);
    }
    prepared.push(p);
  }
  return prepared;
}
async function mergeIncomingRecords(incoming){
  const existing=await projects();
  const byId=new Map(existing.map(p=>[p.id,{...p,snags:[...(p.snags||[])]}]));
  let addedProjects=0,addedSnags=0,duplicates=0,conflicts=0;
  for(const source of incoming){
    let target=byId.get(source.id);
    if(!target){target={...source,snags:[]};byId.set(target.id,target);addedProjects++}
    const seen=new Map(target.snags.map(s=>[s.id,s]));
    for(const incomingSnag of source.snags||[]){
      const prior=seen.get(incomingSnag.id);
      if(!prior){target.snags.push(incomingSnag);seen.set(incomingSnag.id,incomingSnag);addedSnags++;continue}
      if(snagFingerprint(prior)===snagFingerprint(incomingSnag)){
        if(!prior.originalPhoto&&incomingSnag.originalPhoto)prior.originalPhoto=incomingSnag.originalPhoto;
        if(!prior.closedPhoto&&incomingSnag.closedPhoto)prior.closedPhoto=incomingSnag.closedPhoto;
        duplicates++;continue
      }
      const copy={...incomingSnag,id:uid(),serialNumber:Math.max(0,...target.snags.map(s=>Number(s.serialNumber)||0))+1};
      target.snags.push(copy);seen.set(copy.id,copy);addedSnags++;conflicts++;
    }
  }
  const merged=[...byId.values()];
  const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE);
  merged.forEach(p=>store.put(p));
  await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error("Import transaction was cancelled"))});
  return {projects:addedProjects,snags:addedSnags,duplicates,conflicts,totalProjects:merged.length,totalSnags:merged.reduce((n,p)=>n+(p.snags||[]).length,0)};
}
async function restore(file){
  try{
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
    toast("Validating backup and photographs…");
    const incoming=await prepareIncomingRecords(parsed.records,zip);
    const photoCount=incoming.reduce((n,p)=>n+(p.snags||[]).reduce((m,s)=>m+(s.originalPhoto?1:0)+(s.closedPhoto?1:0),0),0);
    const summary=await mergeIncomingRecords(incoming);
    await renderProjects();
    alert(`Import complete.\nNew projects: ${summary.projects}\nNew snags: ${summary.snags}\nDuplicate snags skipped: ${summary.duplicates}\nConflicting snag IDs preserved as new entries: ${summary.conflicts}\nPhotographs imported: ${photoCount}\n\nExisting projects and records were not cleared.`);
    toast("Backup merged successfully.");
  }catch(e){console.error("Import failed",e);alert("Unable to import backup: "+e.message)}
}
$("newProjectBtn").onclick=()=>openProjectForm();
$("projectForm").onsubmit=async e=>{e.preventDefault();const name=$("projectName").value.trim();if(!name)return;
  if(projectEditId){const p=await getProject(projectEditId);if(!p)return;p.name=name;p.location=$("projectPlace").value.trim();await putRecord(p);toast("Project updated.")}
  else{await putRecord({id:uid(),kind:"project",name,location:$("projectPlace").value.trim(),createdAt:Date.now(),snags:[]});toast("Project created.")}
  projectEditId=null;$("projectForm").reset();modal("projectModal",false);await renderProjects();
};
$("backBtn").onclick=renderProjects;
$("addSnagBtn").onclick=()=>openSnagForm();
$("snagForm").onsubmit=saveSnag;
$("exportBtn").onclick=exportExcel;
$("backupBtn").onclick=()=>modal("backupModal");
$("downloadBackup").onclick=()=>backup(true);
$("downloadFullBackup").onclick=()=>backup(false);
$("restoreFile").onchange=async e=>{const files=[...(e.target.files||[])];for(const file of files)await restore(file);e.target.value=""};
$("viewContent").addEventListener("click",()=>{});
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>modal(b.dataset.close,false));
bindPhoto("original");bindPhoto("closed");
document.querySelectorAll("[data-open-camera]").forEach(b=>b.addEventListener("click",()=>openCamera(b.dataset.openCamera)));
$("closeCameraBtn").onclick=stopCamera;$("flashBtn").onclick=toggleTorch;$("captureBtn").onclick=captureCameraPhoto;
$("nativeCameraBtn").onclick=async()=>{const target=cameraTarget;await stopCamera();$(target+"CameraPhoto").click()};

openDB().then(async()=>{await migrateLegacyValues();await renderProjects()}).catch(e=>alert("QuickOps could not open local storage: "+e.message));
window.addEventListener("pagehide",()=>{if(cameraStream)cameraStream.getTracks().forEach(t=>t.stop())});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));
