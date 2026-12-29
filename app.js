"use strict";
const $=id=>document.getElementById(id),S=Sticklance,KEY="sticklance-v1";
let data={version:1,projects:[],changes:[],clients:[],events:[],invoices:[]},active="",page="overview",editingProject=null,editingChange=null,toastTimer;
try{const raw=localStorage.getItem(KEY);if(raw)data=S.validate(JSON.parse(raw));active=data.projects[0]?.id||""}catch(e){setTimeout(()=>toast("Stored workspace could not be loaded. Restore a valid backup."),0)}
function el(t,txt,cls){const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e}
function toast(t){$("toast").textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").textContent="",5000)}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(data));return true}catch(e){toast("Browser storage unavailable. Export a backup before closing.");return false}}
const uid=()=>typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
function today(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)}
const p=()=>data.projects.find(x=>x.id===active);
const rows=()=>data.changes.filter(x=>x.projectId===active);
const money=(x)=>S.money(x,p()?.currency||"USD");
function show(x){page=x;for(const s of document.querySelectorAll(".page"))s.hidden=s.id!=="page-"+x;for(const n of document.querySelectorAll(".nav")){const on=n.dataset.page===x;n.classList.toggle("active",on);n.setAttribute("aria-current",on?"page":"false")}$("crumbPage").textContent={overview:"Overview",scope:"Agreed scope",changes:"Change requests",backup:"Export & backup",clients:"Clients",pipeline:"Pipeline",calendar:"Calendar",invoices:"Invoices"}[x];window.scrollTo(0,0);render()}
function btn(t,handler,cls="btn subtle"){const e=el("button",t,cls);e.type="button";e.onclick=handler;return e}
function badge(t){return el("span",t,"chip "+t)}
function appendPair(container,label,val){container.append(el("strong",label),el("small",val))}
function meter(id,current,total){const pct=total?Math.min(current/total*100,100):current?100:0;$(id).style.width=pct+"%";$(id).classList.toggle("over",current>total)}
function render(){
 $("workspaceSnapshot").hidden=page!=="overview";
 const proj=p(),r=rows();const selected=$("projectSelect");selected.replaceChildren();
 if(!data.projects.length){const o=el("option","No projects");o.value="";selected.append(o)}
 for(const x of data.projects){const o=el("option",x.name+(x.sample?" (sample)":""));o.value=x.id;selected.append(o)}selected.value=active;selected.disabled=!proj;
 $("heading").textContent=proj?.name||"Your work. Your worth.";$("subtitle").textContent=proj?(proj.client||"Independent project")+" · "+proj.currency+" · "+(proj.deadline?"Due "+proj.deadline:"No deadline"):"Track the brief, price the extras, stay in control.";
 $("sampleFlag").hidden=!proj?.sample;$("emptyOverview").hidden=!!proj;$("dashboard").hidden=!proj;$("scopeEmpty").hidden=!!proj;$("scopeContent").hidden=!proj;
 for(const id of ["editProject","deleteProject","newChange","exportCsv"])$(id).disabled=!proj;
 $("navCount").textContent=r.filter(c=>["draft","quoted"].includes(c.status)).length;
 $("registerSummary").textContent=proj?r.length+" logged request"+(r.length!==1?"s":"")+". Quote amounts are not payments.":"No project selected.";
 if(!proj){$("requestList").replaceChildren(el("div","Create a project to log requests.","empty-list"));if(typeof renderWorkspace==="function")renderWorkspace();return}
 const m=S.metric(proj,r);
 $("expectedFee").textContent=money(m.expectedFee);$("baseFee").textContent=money(proj.fee);$("approvedExtra").textContent=money(m.approvedQuote);
 $("baseSegment").style.width=(m.expectedFee?100*proj.fee/m.expectedFee:0)+"%";$("extrasSegment").style.width=(m.expectedFee?100*m.approvedQuote/m.expectedFee:0)+"%";
 $("riskValue").textContent=money(m.unbilledValue);$("openQuote").textContent=money(m.openQuote);$("openCount").textContent=m.openCount+" draft or quoted request"+(m.openCount!==1?"s":"");
 $("blendedRate").textContent=m.blendedRate===null?"—":money(m.blendedRate);$("rateCompare").textContent=m.originalRate===null?"No planned baseline rate":"Original planned fee/hour: "+money(m.originalRate);
 $("revisionText").textContent=proj.usedRevisions+" of "+proj.revisionLimit+" included revisions used";
 $("revisionBadge").textContent=m.overRevisions?m.overRevisions+" over limit":"Within limit";$("revisionBadge").classList.toggle("over",m.overRevisions>0);meter("revisionMeter",proj.usedRevisions,proj.revisionLimit);
 $("effortText").textContent=S.hours(m.allLogged)+" logged / "+S.hours(proj.planned)+" original estimate";$("hoursExtra").textContent=S.hours(m.loggedExtra)+" outside scope";meter("hoursMeter",m.allLogged,proj.planned);
 $("reviewHint").textContent=m.review?m.review+" request(s) need scope classification. Review against the written agreement.":"Keep a written reference for approved additional work.";
 const next=$("nextList");next.replaceChildren();const pending=r.filter(x=>x.category==="unclear"||["draft","quoted"].includes(x.status));
 if(!pending.length)next.append(el("div","No pending decisions. You're up to date.","empty-list"));
 for(const c of pending.slice(0,5)){const n=el("div",undefined,"next-item"),info=el("div");appendPair(info,c.name,c.category==="unclear"?"Review scope":c.status+" · "+money(c.quote));n.append(info,btn("Review",()=>openChange(c),"text-action"));next.append(n)}
 function list(id,v){const node=$(id);node.replaceChildren();for(const x of v.split("\n").map(s=>s.trim()).filter(Boolean))node.append(el("li",x));if(!node.children.length)node.append(el("li","Not recorded yet."))}
 list("deliverables",proj.deliverables);list("exclusions",proj.exclusions);$("scopeFee").textContent=money(proj.fee);$("scopeRate").textContent=money(proj.rate)+"/h";$("scopeHours").textContent=S.hours(proj.planned);$("scopeDeadline").textContent=proj.deadline||"Not set";
 renderRequests();if(typeof renderWorkspace==="function")renderWorkspace()
}
function renderRequests(){
 const l=$("requestList");l.replaceChildren();const filter=$("filter").value,shown=rows().filter(x=>filter==="all"||(filter==="unclear"?x.category==="unclear":x.status===filter));
 if(!shown.length){l.append(el("div","No requests match. Log one when your client asks for a change.","empty-list"));return}
 for(const c of [...shown].reverse()){const row=el("article",undefined,"requestrow"),a=el("div"),b=el("div"),d=el("div"),actions=el("div",undefined,"actions");a.append(el("h3",c.name),el("small",c.description||"No details"),badge(c.category));b.append(el("strong",S.hours(c.estimate)+" estimated"),el("small",S.hours(c.actual)+" logged · "+c.impact+" day(s) impact"));d.append(el("strong",money(c.quote)),badge(c.status));actions.append(btn("Edit",()=>openChange(c)));if(c.category==="outside")actions.append(btn(c.status==="approved"?"Draft recap":"Draft reply",()=>openDraft(c),"btn primary"));row.append(a,b,d,actions);l.append(row)}
}
function close(id){$(id).close()}
for(const b of document.querySelectorAll("[data-close]"))b.onclick=()=>close(b.dataset.close);
for(const n of document.querySelectorAll(".nav"))n.onclick=()=>show(n.dataset.page);$("projectSelect").onchange=()=>{active=$("projectSelect").value;render()};$("filter").onchange=renderRequests;
function openProject(existing=null){
 editingProject=existing?.id||null;$("projectDialogTitle").textContent=existing?"Edit project":"New project";$("pError").textContent="";
 const values={pName:existing?.name||"",pClient:existing?.client||"",pCurrency:existing?.currency||"USD",pFee:existing?(existing.fee/100).toFixed(2):"0",pRate:existing?(existing.rate/100).toFixed(2):"0",pPlanned:existing?S.fmt(existing.planned):"0",pActual:existing?S.fmt(existing.baseMinutes):"0",pDeadline:existing?.deadline||"",pLimit:existing?.revisionLimit??2,pUsed:existing?.usedRevisions??0,pDeliver:existing?.deliverables||"",pExclude:existing?.exclusions||""};
 for(const [k,v] of Object.entries(values))$(k).value=v;if(typeof setupProjectLinks==="function")setupProjectLinks(existing);$("pCurrency").disabled=!!existing&&data.changes.some(x=>x.projectId===existing.id);$("projectDialog").showModal()
}
function whole(id){const s=$(id).value;if(!/^\d+$/.test(s))throw Error("Use a whole number for revisions and days.");return Number(s)}
$("projectForm").onsubmit=e=>{
 e.preventDefault();try{
  const old=data.projects.find(x=>x.id===editingProject);
  const v=S.project({id:editingProject||uid(),name:$("pName").value,client:$("pClient").value,clientId:$("pClientLink")?.value||"",stage:$("pStage")?.value||"active",notes:$("pNotes")?.value||"",currency:$("pCurrency").value,fee:S.cents($("pFee").value),rate:S.cents($("pRate").value),planned:S.minutes($("pPlanned").value),baseMinutes:S.minutes($("pActual").value),revisionLimit:whole("pLimit"),usedRevisions:whole("pUsed"),deadline:$("pDeadline").value,deliverables:$("pDeliver").value,exclusions:$("pExclude").value,sample:old?.sample||data.clients.find(c=>c.id===$("pClientLink").value)?.sample||false});
  if(old&&data.changes.some(x=>x.projectId===old.id)&&old.currency!==v.currency)throw Error("Currency cannot change after logging requests.");
  if(!old&&data.projects.length>=S.LIMIT)throw Error("Project limit reached. Export a backup first.");
  data.projects=old?data.projects.map(x=>x.id===v.id?v:x):[...data.projects,v];active=v.id;close("projectDialog");const saved=persist();show("overview");if(saved)toast("Project saved locally.");
 }catch(err){$("pError").textContent=err.message}
}
function openChange(existing=null){
 if(!p())return;editingChange=existing?.id||null;$("changeDialogTitle").textContent=existing?"Edit request":"Log a request";$("cError").textContent="";
 const values={cName:existing?.name||"",cDesc:existing?.description||"",cClass:existing?.category||"unclear",cStatus:existing?.status||"draft",cEstimate:existing?S.fmt(existing.estimate):"0",cActual:existing?S.fmt(existing.actual):"0",cRate:((existing?.rate??p().rate)/100).toFixed(2),cQuote:existing?(existing.quote/100).toFixed(2):"0",cImpact:existing?.impact??0,cDate:existing?.date||today(),cEvidence:existing?.evidence||""};
 for(const [k,v] of Object.entries(values))$(k).value=v;$("deleteChange").hidden=!existing;updateClassification();updateForecast();$("changeDialog").showModal()
}
function updateClassification(){
 const outside=$("cClass").value==="outside",waived=$("cStatus").value==="waived";$("cQuote").disabled=!outside||waived;$("calcQuote").disabled=!outside||waived;
 if(!outside||waived)$("cQuote").value="0";if(!outside&&["quoted","approved","waived"].includes($("cStatus").value))$("cStatus").value="draft";
}
function updateForecast(){
 try{const estimate=S.minutes($("cEstimate").value),quote=S.cents($("cQuote").value),r=S.forecast(p(),rows(),estimate,quote,editingChange||"");if(!r)throw Error("Set original planned hours to see the forecast.");
 $("beforeRate").textContent=money(r.before)+"/h";$("freeRate").textContent=money(r.free)+"/h";$("chargedRate").textContent=money(r.charged)+"/h";
 $("impactHint").textContent="Forecast using original plan plus other approved estimated extras. "+money(Math.max(0,r.before-r.free))+"/h lower if this is free. Not realized income.";
 }catch(e){for(const id of ["beforeRate","freeRate","chargedRate"])$(id).textContent="—";$("impactHint").textContent="Set valid planned hours, estimated hours and quote to see the forecast."}
}
for(const id of ["cEstimate","cQuote","cRate"])$(id).oninput=updateForecast;
for(const id of ["cClass","cStatus"])$(id).onchange=()=>{updateClassification();updateForecast()};
$("calcQuote").onclick=()=>{try{$("cQuote").value=(S.price(S.minutes($("cEstimate").value),S.cents($("cRate").value))/100).toFixed(2);updateForecast();$("cError").textContent=""}catch(e){$("cError").textContent=e.message}};
$("changeForm").onsubmit=e=>{
 e.preventDefault();try{if(!p())throw Error("Choose a project.");const old=data.changes.find(x=>x.id===editingChange);
 const v=S.change({id:editingChange||uid(),projectId:active,name:$("cName").value,description:$("cDesc").value,category:$("cClass").value,status:$("cStatus").value,estimate:S.minutes($("cEstimate").value),actual:S.minutes($("cActual").value),rate:S.cents($("cRate").value),quote:S.cents($("cQuote").value),impact:whole("cImpact"),date:$("cDate").value,evidence:$("cEvidence").value});
 if(!old&&data.changes.length>=S.LIMIT)throw Error("Request limit reached. Export a backup.");
 data.changes=old?data.changes.map(x=>x.id===v.id?v:x):[...data.changes,v];close("changeDialog");const saved=persist();show("changes");if(saved)toast("Request saved locally.");
 }catch(err){$("cError").textContent=err.message}
}
$("deleteChange").onclick=()=>{if(editingChange&&confirm("Delete this request from your local workspace?")){data.changes=data.changes.filter(x=>x.id!==editingChange);close("changeDialog");persist();render();toast("Request deleted.")}};
function openDraft(c){try{$("draftText").value=S.quoteDraft(p(),c);$("draftDialog").showModal()}catch(e){toast(e.message)}}
function download(name,content,mime){const blob=new Blob([content],{type:mime}),url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
$("copyDraft").onclick=async()=>{try{await navigator.clipboard.writeText($("draftText").value);toast("Draft copied.")}catch(_){$("draftText").focus();$("draftText").select();toast("Press Ctrl+C / Cmd+C to copy the selected draft.")}};
$("downloadDraft").onclick=()=>download("sticklance-change-request.txt",$("draftText").value,"text/plain;charset=utf-8");
$("exportCsv").onclick=()=>{if(p())download("sticklance-"+(p().sample?"sample-":"")+"requests.csv",S.csv(p(),rows()),"text/csv;charset=utf-8")};$("exportJson").onclick=()=>download("sticklance-workspace.json",JSON.stringify(data,null,2),"application/json");
$("restore").onchange=async()=>{const f=$("restore").files[0];if(!f)return;try{if(f.size>8_000_000)throw Error("Backup too large.");const restored=S.validate(JSON.parse(await f.text()));if(!confirm("Replace current local workspace with "+restored.projects.length+" project(s)? Export your current backup first if needed."))return;data=restored;active=data.projects[0]?.id||"";persist();show("overview");toast("Backup restored.")}catch(e){toast("Restore failed: "+e.message)}finally{$("restore").value=""}};
$("deleteProject").onclick=()=>{const selected=p();if(selected&&confirm("Delete "+selected.name+" and its local request history? Export a backup first.")){data.projects=data.projects.filter(x=>x.id!==selected.id);data.changes=data.changes.filter(x=>x.projectId!==selected.id);data.events=data.events.map(x=>x.projectId===selected.id?{...x,projectId:""}:x);data.invoices=data.invoices.map(x=>x.projectId===selected.id?{...x,projectId:""}:x);active=data.projects[0]?.id||"";persist();show("overview");toast("Project and its requests deleted.")}};
$("clearAll").onclick=()=>{if(confirm("Clear all locally saved projects and requests? Export a backup first.")){data={version:1,projects:[],changes:[],clients:[],events:[],invoices:[]};active="";persist();show("overview");toast("Workspace cleared.")}};
$("demo").onclick=()=>{let existing=data.projects.find(x=>x.sample);if(existing){active=existing.id;show("overview");return}const s=S.sample();if(data.projects.length>=S.LIMIT||data.clients.length>=S.LIMIT||data.events.length>=S.LIMIT||data.changes.length+s.changes.length>S.LIMIT){toast("Workspace limit reached.");return}const newId=uid(),newClient=uid();s.projects[0].id=newId;s.projects[0].clientId=newClient;s.clients[0].id=newClient;s.events.forEach(x=>{x.id=uid();x.projectId=newId});s.changes.forEach(c=>{c.id=uid();c.projectId=newId});data.projects.push(...s.projects);data.changes.push(...s.changes);data.clients.push(...s.clients);data.events.push(...s.events);active=newId;persist();show("overview");toast("Illustrative project loaded; real projects unchanged.")};
$("newProject").onclick=()=>openProject();$("startProject").onclick=()=>openProject();$("exploreSample").onclick=()=>$("demo").click();$("workspaceProjects").onclick=()=>show("pipeline");$("editProject").onclick=()=>openProject(p());$("editScopeFromOverview").onclick=()=>openProject(p());$("newChange").onclick=()=>openChange();$("logFromOverview").onclick=()=>openChange();$("goChanges").onclick=()=>show("changes");
show("overview");
