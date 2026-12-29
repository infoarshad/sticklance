/* Client directory, accessible project pipeline, local calendar and invoice workflow. */
"use strict";
let editingClient=null,editingEvent=null,editingInvoice=null,previewInvoice=null,calendarMonth=new Date(),lineRows=[];
calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1);
const stageLabel={lead:"Lead",proposal:"Proposal",active:"Active",review:"Review",completed:"Completed"};
function options(field,values,selected="",placeholder="None"){
 const e=$(field);e.replaceChildren();const blank=el("option",placeholder);blank.value="";e.append(blank);
 for(const x of values){const o=el("option",x.name+(x.sample?" (sample)":""));o.value=x.id;e.append(o)}e.value=selected||"";
}
function setupProjectLinks(existing){
 options("pClientLink",data.clients,existing?.clientId,"Not linked");$("pStage").value=existing?.stage||"active";$("pNotes").value=existing?.notes||"";
}
$("pClientLink").onchange=()=>{const c=data.clients.find(x=>x.id===$("pClientLink").value);if(c)$("pClient").value=c.name};
function renderWorkspace(){
 if(!Array.isArray(data.clients))data.clients=[];if(!Array.isArray(data.events))data.events=[];if(!Array.isArray(data.invoices))data.invoices=[];
 if(p())$("scopeNotes").textContent=p().notes||"No project notes yet.";
 if(page==="overview")renderSnapshot();
 if(page==="clients")renderClients();
 if(page==="pipeline")renderPipeline();
 if(page==="calendar")renderCalendar();
 if(page==="invoices")renderInvoices();
}
function renderSnapshot(){
 const now=new Date(),end=new Date(now);end.setDate(now.getDate()+7);
 const m=S.workspaceSummary(data,today(),dayStr(end));
 $("workspaceContext").textContent=m.sampleMode?"Sample workspace · fictional records":m.hasSample?"Real records only · sample excluded":"All real records · local to this device";
 $("wsOpenProjects").textContent=m.openProjects;$("wsClients").textContent=m.clients;$("wsDecisions").textContent=m.decisions;$("wsDueSoon").textContent=m.dueSoon;
 $("wsOverdue").textContent=m.overdue?m.overdue+" overdue project"+(m.overdue===1?"":"s"):"No overdue projects";$("wsOverdue").classList.toggle("overdue",m.overdue>0)
}
function renderClients(){
 const g=$("clientGrid");g.replaceChildren();
 const raw=$("clientSearch").value.trim(),query=raw.toLocaleLowerCase();
 const shown=data.clients.filter(c=>!query||[c.name,c.company,c.email,c.phone].some(x=>String(x||"").toLocaleLowerCase().includes(query)));
 $("clientSearchClear").hidden=!raw;$("clientSearchStatus").textContent=raw?shown.length+" of "+data.clients.length+" clients":data.clients.length+" client"+(data.clients.length===1?"":"s");
 if(!shown.length){const empty=el("section",undefined,"card directory-empty");
 empty.append(el("h3",raw?"No matching clients":"Your client directory is empty"),el("p",raw?"Try a different name, company, email or phone.":"Save contact information, private notes and related projects in one place."));
 empty.append(raw?btn("Clear search",()=>{$("clientSearch").value="";renderClients();$("clientSearch").focus()}):btn("Add your first client",()=>openClient(),"btn primary"));g.append(empty);return}
 for(const c of shown){
 const box=el("section",undefined,"card client-card"),meta=el("div",undefined,"client-meta"),acts=el("div",undefined,"actions"),projs=data.projects.filter(x=>x.clientId===c.id);
 box.append(el("h3",c.name+(c.sample?" (sample)":"")),el("small",c.company||"Independent client"),el("small",projs.length+" linked project(s)"));
 if(c.email)meta.append(el("span","Email: "+c.email));if(c.phone)meta.append(el("span","Phone: "+c.phone));box.append(meta,el("p",c.notes||"No private notes.","note-text"));
 acts.append(btn("Edit",()=>openClient(c)),btn("New project",()=>{openProject();$("pClientLink").value=c.id;$("pClient").value=c.name},"btn primary"),btn("Delete",()=>{if(confirm("Remove client record? Linked projects and invoices stay intact.")){data.clients=data.clients.filter(x=>x.id!==c.id);data.projects=data.projects.map(x=>x.clientId===c.id?{...x,clientId:""}:x);persist();render();toast("Client record deleted.")}}));
 for(const proj of projs.slice(0,8))acts.append(btn(proj.name,()=>{active=proj.id;show("overview")},"text-action"));
 box.append(acts);g.append(box)}
}
function openClient(c=null){editingClient=c?.id||null;$("clientDialogTitle").textContent=c?"Edit client":"New client";$("clError").textContent="";for(const [k,v] of Object.entries({clName:c?.name||"",clCompany:c?.company||"",clEmail:c?.email||"",clPhone:c?.phone||"",clNotes:c?.notes||""}))$(k).value=v;$("clientDialog").showModal()}
$("clientSearch").oninput=renderClients;$("clientSearchClear").onclick=()=>{$("clientSearch").value="";renderClients();$("clientSearch").focus()};
$("newClient").onclick=()=>openClient();$("clientForm").onsubmit=e=>{e.preventDefault();try{
 const old=data.clients.find(x=>x.id===editingClient);const v=S.client({id:editingClient||uid(),name:$("clName").value,company:$("clCompany").value,email:$("clEmail").value,phone:$("clPhone").value,notes:$("clNotes").value,sample:old?.sample||false});
 if(!old&&data.clients.length>=S.LIMIT)throw Error("Client limit reached.");
 data.clients=old?data.clients.map(x=>x.id===v.id?v:x):[...data.clients,v];if(old)data.projects=data.projects.map(x=>x.clientId===v.id?{...x,client:v.name}:x);close("clientDialog");const saved=persist();$("clientSearch").value="";show("clients");if(saved)toast("Client saved.")
 }catch(err){$("clError").textContent=err.message}};
let dragProjectId="",dragTile=null,dragColumn=null;
const stageSelects=new Map();
function clearDrag(){
 if(dragTile)dragTile.classList.toggle("dragging",false);
 if(dragColumn)dragColumn.classList.toggle("drag-target",false);
 dragProjectId="";dragTile=null;dragColumn=null;
}
function movePipelineProject(id,stage,focus=false){
 const project=data.projects.find(x=>x.id===id);
 if(!project||!S.STAGES.includes(stage)||project.stage===stage)return false;
 data.projects=data.projects.map(x=>x.id===id?{...x,stage}:x);
 const saved=persist();clearDrag();renderPipeline();
 if(focus)stageSelects.get(id)?.focus();
 if(saved)toast("Project moved to "+stageLabel[stage]+".");
 return true
}
function renderPipeline(){
 const board=$("pipelineBoard");board.replaceChildren();stageSelects.clear();
 for(const stage of S.STAGES){
 const col=el("section",undefined,"pipeline-col"),list=data.projects.filter(x=>x.stage===stage);
 col.dataset.stage=stage;col.setAttribute("aria-label",stageLabel[stage]+" projects");
 const h=el("h3"),stageTitle=el("span",stageLabel[stage],"stage-title");
 stageTitle.append(el("span",undefined,"stage-dot "+stage));h.append(stageTitle,el("b",list.length));col.append(h);
 col.ondragover=e=>{if(!dragProjectId)return;e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect="move";if(dragColumn!==col){if(dragColumn)dragColumn.classList.toggle("drag-target",false);dragColumn=col;col.classList.toggle("drag-target",true)}};
 col.ondragleave=e=>{if(e.relatedTarget&&col.contains(e.relatedTarget))return;if(dragColumn===col){col.classList.toggle("drag-target",false);dragColumn=null}};
 col.ondrop=e=>{if(!dragProjectId)return;e.preventDefault();const id=dragProjectId,transferred=e.dataTransfer?.getData("application/x-sticklance-project");clearDrag();if(transferred===id)movePipelineProject(id,stage)};
 if(!list.length)col.append(el("p","No projects yet","pipeline-empty"));
 for(const proj of list){
 const tile=el("article",undefined,"pipeline-tile"),top=el("div",undefined,"pipeline-tilehead"),handle=el("span","⠿","drag-handle");
 handle.draggable=true;handle.title="Drag to move project";handle.setAttribute("aria-hidden","true");
 handle.ondragstart=e=>{if(!e.dataTransfer)return;e.dataTransfer.setData("application/x-sticklance-project",proj.id);e.dataTransfer.effectAllowed="move";if(typeof e.dataTransfer.setDragImage==="function")e.dataTransfer.setDragImage(tile,14,14);dragProjectId=proj.id;dragTile=tile;tile.classList.toggle("dragging",true)};
 handle.ondragend=clearDrag;
 top.append(el("strong",proj.name+(proj.sample?" (sample)":"")),handle);tile.append(top,el("small",proj.client||"No client"));
 tile.append(el("div",S.money(proj.fee,proj.currency)+" original fee","pipeline-fee"),el("small",proj.deadline?"Due "+proj.deadline:"No deadline"));
 const label=el("label","Move stage"),select=el("select");select.setAttribute("aria-label","Move "+proj.name+" to stage");
 for(const stage0 of S.STAGES){const opt=el("option",stageLabel[stage0]);opt.value=stage0;select.append(opt)}
 select.value=stage;select.onchange=()=>movePipelineProject(proj.id,select.value,true);stageSelects.set(proj.id,select);
 label.append(select);tile.append(label,btn("Open project",()=>{active=proj.id;show("overview")},"pipeline-open"));col.append(tile)}
 board.append(col)}
}
$("pipelineNew").onclick=()=>{openProject();$("pStage").value="lead"};
const dayStr=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
function monthEvents(){
 return [...data.projects.filter(x=>x.deadline).map(x=>({id:"deadline:"+x.id,date:x.deadline,title:x.name,projectId:x.id,deadline:true,done:x.stage==="completed"})),...data.invoices.filter(x=>x.status==="issued").map(x=>({id:"invoice:"+x.id,date:x.due,title:"Invoice "+x.number,invoiceId:x.id,projectId:x.projectId,deadline:true,done:false})),...data.events].sort((a,b)=>a.date.localeCompare(b.date));
}
function openCalendarItem(x){if(x.invoiceId){const invoice=data.invoices.find(i=>i.id===x.invoiceId);if(invoice){show("invoices");showInvoice(invoice)}}else if(x.deadline){active=x.projectId;show("scope")}else openEvent(x)}
function renderCalendar(){
 const y=calendarMonth.getFullYear(),m=calendarMonth.getMonth(),first=new Date(y,m,1),start=new Date(y,m,1-first.getDay()),events=monthEvents(),grid=$("calendarGrid");
 $("monthTitle").textContent=new Intl.DateTimeFormat("en",{month:"long",year:"numeric"}).format(first);grid.replaceChildren();
 for(const d of ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"])grid.append(el("span",d,"weeklabel"));
 for(let i=0;i<42;i++){const dt=new Date(start);dt.setDate(start.getDate()+i);const iso=dayStr(dt),cell=el("div",undefined,"daycell"+(dt.getMonth()!==m?" out":"")+(iso===today()?" current":"")),bar=el("div",undefined,"daynum");bar.append(el("span",dt.getDate()));const plus=btn("+",()=>openEvent(null,iso),"");plus.setAttribute("aria-label","Add follow-up "+iso);bar.append(plus);cell.append(bar);
 for(const x of events.filter(v=>v.date===iso).slice(0,3)){const b=btn((x.deadline?"Due: ":"")+x.title,()=>openCalendarItem(x),"cal-event"+(x.deadline?" deadline":"")+(x.done?" done":""));b.title=x.title;cell.append(b)}
 const overflow=events.filter(v=>v.date===iso).length-3;if(overflow>0)cell.append(el("small","+"+overflow+" more"));
 grid.append(cell)}
 const agenda=$("eventList"),prefix=y+"-"+String(m+1).padStart(2,"0");agenda.replaceChildren();
 const current=events.filter(x=>x.date.startsWith(prefix));if(!current.length)agenda.append(el("div","Nothing scheduled this month.","empty-list"));
 for(const x of current){const row=el("div",undefined,"eventrow"),d=el("div"),a=el("div",undefined,"actions");d.append(el("strong",(x.deadline?"Deadline · ":"")+x.title),el("small",x.date+" · "+(x.done?"Done":x.invoiceId?"Invoice due date":x.deadline?"Project due date":"Follow-up")+(x.notes?" · "+x.notes:"")));
 a.append(btn(x.invoiceId?"Open invoice":x.deadline?"Open project":"Edit",()=>openCalendarItem(x)));
 if(!x.deadline){a.append(btn(x.done?"Reopen":"Done",()=>{data.events=data.events.map(e=>e.id===x.id?{...e,done:!e.done}:e);persist();renderCalendar()}),btn("Delete",()=>{if(confirm("Delete this follow-up?")){data.events=data.events.filter(e=>e.id!==x.id);persist();renderCalendar()}}))}
 row.append(d,a);agenda.append(row)}
}
function openEvent(e=null,selected=today(),projectId=active){
 editingEvent=e?.id||null;$("eventDialogTitle").textContent=e?"Edit follow-up":"Add follow-up";$("evError").textContent="";$("evTitle").value=e?.title||"";$("evDate").value=e?.date||selected;$("evNotes").value=e?.notes||"";$("evDone").value=e?.done?"yes":"no";options("evProject",data.projects,e?.projectId||projectId,"No project");$("eventDialog").showModal()
}
$("newEvent").onclick=()=>openEvent();$("scopeEvent").onclick=()=>openEvent(null,today(),active);
$("prevMonth").onclick=()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1);renderCalendar()};
$("nextMonth").onclick=()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1);renderCalendar()};
$("todayMonth").onclick=()=>{const d=new Date();calendarMonth=new Date(d.getFullYear(),d.getMonth(),1);renderCalendar()};
$("eventForm").onsubmit=e=>{e.preventDefault();try{
 const old=data.events.find(x=>x.id===editingEvent),v=S.event({id:editingEvent||uid(),title:$("evTitle").value,date:$("evDate").value,projectId:$("evProject").value,notes:$("evNotes").value,done:$("evDone").value==="yes"});if(!v.date)throw Error("Choose a date.");if(!old&&data.events.length>=S.LIMIT)throw Error("Calendar event limit reached.");
 data.events=old?data.events.map(x=>x.id===v.id?v:x):[...data.events,v];const [y,m]=v.date.split("-").map(Number);calendarMonth=new Date(y,m-1,1);close("eventDialog");persist();show("calendar");toast("Follow-up saved locally.")
 }catch(err){$("evError").textContent=err.message}};
$("editNotes").onclick=()=>openProject(p());
function renderInvoices(){
 const l=$("invoiceList");l.replaceChildren();if(!data.invoices.length){l.append(el("div","No invoices yet. Create a draft from a project or start from scratch.","empty-list"));return}
 for(const i of [...data.invoices].reverse()){
 const row=el("article",undefined,"requestrow"),a=el("div"),b=el("div"),c=el("div"),acts=el("div",undefined,"actions");a.append(el("h3",i.number+(i.sample?" (sample)":"")),el("small",i.buyer));b.append(el("strong",S.money(S.invoiceTotal(i),i.currency)),el("small","Due "+i.due));c.append(badge(i.status));acts.append(btn("Edit",()=>openInvoice(i)),btn("Preview",()=>showInvoice(i),"btn primary"),btn("Delete",()=>{if(confirm("Delete this local invoice record?")){data.invoices=data.invoices.filter(x=>x.id!==i.id);persist();renderInvoices()}}));row.append(a,b,c,acts);l.append(row)}
}
function newNumber(){const stem="INV-"+today().replaceAll("-","")+"-";let n=1;while(data.invoices.some(x=>x.number===stem+String(n).padStart(3,"0")))n++;return stem+String(n).padStart(3,"0")}
function renderLines(lines){
 $("invoiceLines").replaceChildren();lineRows=[];
 lines.forEach(x=>addLine(x));updateInvoiceTotal()
}
function addLine(value={description:"",amount:0}){
 if(lineRows.length>=30){toast("Maximum 30 line items.");return}
 const row=el("div",undefined,"invoice-line"),l1=el("label","Description"),l2=el("label","Amount"),d=el("input"),a=el("input"),remove=btn("×",()=>{if(lineRows.length<2){toast("Keep at least one line item.");return}lineRows=lineRows.filter(x=>x.row!==row);row.remove();updateInvoiceTotal()},"btn subtle");
 d.value=value.description;d.required=true;d.maxLength=200;d.setAttribute("aria-label","Line description");a.value=(value.amount/100).toFixed(2);a.required=true;a.inputMode="decimal";a.setAttribute("aria-label","Line amount");a.oninput=updateInvoiceTotal;remove.setAttribute("aria-label","Remove line");l1.append(d);l2.append(a);row.append(l1,l2,remove);$("invoiceLines").append(row);lineRows.push({row,d,a});updateInvoiceTotal()
}
function readLines(){return lineRows.map(x=>({description:x.d.value,amount:S.cents(x.a.value)}))}
function updateInvoiceTotal(){try{$("iTotal").textContent=S.money(readLines().reduce((a,l)=>a+l.amount,0),$("iCurrency").value)}catch(e){$("iTotal").textContent="Check amounts"}}
function invoiceProject(){const project=data.projects.find(x=>x.id===$("iProject").value);$("prefillLines").disabled=!project;const existing=data.invoices.filter(x=>x.id!==editingInvoice&&x.projectId&&x.projectId===project?.id);$("invoiceWarning").hidden=!existing.length;$("invoiceWarning").textContent=existing.length+" invoice(s) already linked to this project. Verify you're not invoicing the same work again.";return project}
function fillProject(){
 const project=invoiceProject();if(!project)return;
 if(lineRows.some(x=>x.d.value.trim())&&!confirm("Replace current line items with project amounts?"))return;
 $("iCurrency").value=project.currency;$("iBuyer").value=project.client;const client=data.clients.find(x=>x.id===project.clientId);if(client)$("iBuyerDetails").value=[client.company,client.email,client.phone].filter(Boolean).join("\n");
 const items=[{description:project.name+" — original agreed fee",amount:project.fee},...data.changes.filter(x=>x.projectId===project.id&&x.category==="outside"&&x.status==="approved").map(x=>({description:x.name,amount:x.quote}))];if(items.length>30){toast("More than 30 approved items; group or select lines manually. No amounts omitted.");return}renderLines(items);
}
function openInvoice(existing=null){
 editingInvoice=existing?.id||null;$("invoiceDialogTitle").textContent=existing?"Edit invoice":"Create invoice draft";$("iError").textContent="";
 const due=new Date();due.setDate(due.getDate()+14);const vals={iNumber:existing?.number||newNumber(),iIssued:existing?.issued||today(),iDue:existing?.due||dayStr(due),iCurrency:existing?.currency||p()?.currency||"USD",iStatus:existing?.status||"draft",iSeller:existing?.seller||"",iBuyer:existing?.buyer||p()?.client||"",iSellerDetails:existing?.sellerDetails||"",iBuyerDetails:existing?.buyerDetails||"",iNotes:existing?.notes||""};
 for(const [k,v] of Object.entries(vals))$(k).value=v;options("iProject",data.projects,existing?.projectId||(!existing?active:""),"No project");renderLines(existing?.lines||[{description:"",amount:0}]);invoiceProject();$("invoiceDialog").showModal()
}
$("iProject").onchange=()=>invoiceProject();$("iCurrency").onchange=updateInvoiceTotal;$("prefillLines").onclick=fillProject;$("addLine").onclick=()=>addLine();$("newInvoice").onclick=()=>openInvoice();$("scopeInvoice").onclick=()=>openInvoice();
$("invoiceForm").onsubmit=e=>{e.preventDefault();try{
 const old=data.invoices.find(x=>x.id===editingInvoice);
 const v=S.invoice({id:editingInvoice||uid(),projectId:$("iProject").value,number:$("iNumber").value,seller:$("iSeller").value,sellerDetails:$("iSellerDetails").value,buyer:$("iBuyer").value,buyerDetails:$("iBuyerDetails").value,currency:$("iCurrency").value,issued:$("iIssued").value,due:$("iDue").value,lines:readLines(),notes:$("iNotes").value,status:$("iStatus").value,sample:old?.sample||data.projects.find(x=>x.id===$("iProject").value)?.sample||false});
 if(data.invoices.some(x=>x.id!==editingInvoice&&x.number.toLowerCase()===v.number.toLowerCase()))throw Error("Invoice number must be unique.");
 if(!old&&data.invoices.length>=S.LIMIT)throw Error("Invoice limit reached.");
 data.invoices=old?data.invoices.map(x=>x.id===v.id?v:x):[...data.invoices,v];close("invoiceDialog");persist();show("invoices");toast("Invoice saved locally.");showInvoice(v)
 }catch(err){$("iError").textContent=err.message}};
function showInvoice(i){previewInvoice=i;$("invoiceBody").replaceChildren(invoiceNode(i));$("invoicePreview").showModal()}
function invoiceNode(i){
 const box=el("article",undefined,"invoice-doc"),top=el("div");top.append(el("h1","INVOICE "+i.number),el("p",(i.sample?"ILLUSTRATIVE SAMPLE · ":"")+i.status.toUpperCase()+" — manually recorded","draftmark"),el("p","Issued "+i.issued+"  ·  Due "+i.due));box.append(top);
 const info=el("div",undefined,"invoice-info"),a=el("div"),b=el("div");a.append(el("strong","FROM"),el("p",i.seller+"\n"+i.sellerDetails));b.append(el("strong","BILL TO"),el("p",i.buyer+"\n"+i.buyerDetails));info.append(a,b);box.append(info);
 const table=el("table"),head=el("thead"),tr=el("tr");tr.append(el("th","Description"),el("th","Amount "+i.currency));head.append(tr);table.append(head);const body=el("tbody");
 for(const line of i.lines){const r=el("tr");r.append(el("td",line.description),el("td",S.money(line.amount,i.currency)));body.append(r)}table.append(body);box.append(table);
 const total=el("div",undefined,"invoice-total");total.append(el("span","Total"),el("strong",S.money(S.invoiceTotal(i),i.currency)));box.append(total);if(i.notes)box.append(el("p",i.notes));box.append(el("small","Prepared with Sticklance. No payment verified by this tool."));return box
}
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function invoiceHTML(i){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Invoice '+esc(i.number)+'</title><style>body{max-width:780px;margin:36px auto;padding:0 18px;font:15px/1.5 system-ui;color:#18251a}h1{font-size:30px}p{white-space:pre-wrap;overflow-wrap:anywhere}.info{display:grid;grid-template-columns:1fr 1fr;gap:14px;border-top:2px solid #315b3d;padding-top:16px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border-bottom:1px solid #dce3d9;text-align:left;padding:10px;overflow-wrap:anywhere}th:last-child,td:last-child{text-align:right;width:28%}.total{background:#e8f4df;padding:14px;text-align:right;font-size:20px;font-weight:700}.flag{color:#956120;font-weight:700}@media print{body{margin:0;padding:0}tr{break-inside:avoid}}</style><h1>INVOICE '+esc(i.number)+'</h1><p class="flag">'+(i.sample?"ILLUSTRATIVE SAMPLE · ":"")+esc(i.status.toUpperCase())+' — manually recorded</p><p>Issued '+esc(i.issued)+' · Due '+esc(i.due)+'</p><div class="info"><div><b>FROM</b><p>'+esc(i.seller)+'\n'+esc(i.sellerDetails)+'</p></div><div><b>BILL TO</b><p>'+esc(i.buyer)+'\n'+esc(i.buyerDetails)+'</p></div></div><table><thead><tr><th>Description</th><th>Amount '+esc(i.currency)+'</th></tr></thead><tbody>'+i.lines.map(l=>'<tr><td>'+esc(l.description)+'</td><td>'+esc(S.money(l.amount,i.currency))+'</td></tr>').join("")+'</tbody></table><p class="total">Total '+esc(S.money(S.invoiceTotal(i),i.currency))+'</p><p>'+esc(i.notes)+'</p><small>Prepared with Sticklance. No payment verified by this tool.</small></html>'
}
$("invoiceHtml").onclick=()=>{if(previewInvoice)download("sticklance-"+(previewInvoice.sample?"sample-":"")+"invoice.html",invoiceHTML(previewInvoice),"text/html;charset=utf-8")};
$("invoicePrint").onclick=()=>{if(previewInvoice){$("printArea").replaceChildren(invoiceNode(previewInvoice));window.print()}};
renderWorkspace();
