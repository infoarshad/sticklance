"use strict";
const fs=require("node:fs"),vm=require("node:vm"),a=require("node:assert/strict");
const html=fs.readFileSync("index.html","utf8"),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]),declared=new Set(ids);
a.equal(ids.length,declared.size,"no duplicated IDs");
let focus=null,seq=0;
class E{
 constructor(t=""){this.tag=t;this.value="";this.textContent="";this.children=[];this.hidden=false;this.disabled=false;this.files=[];this.style={};this.dataset={};this.open=false;this.attrs={};this.classes=new Set();this.classList={toggle:(k,v)=>{if(v===undefined)v=!this.classes.has(k);if(v)this.classes.add(k);else this.classes.delete(k)}}}
 append(...args){this.children.push(...args)}replaceChildren(...args){this.children=[...args]}remove(){}click(){if(!this.disabled&&this.onclick)return this.onclick()}
 setAttribute(k,v){this.attrs[k]=String(v)}showModal(){this.open=true}close(){this.open=false}focus(){focus=this}select(){}
 contains(x){return x===this||this.children.some(c=>c.contains?.(x))}
}
const all=["overview","clients","pipeline","scope","changes","calendar","invoices","backup"],pages=all.map(x=>{let n=new E();n.id="page-"+x;return n}),nav=all.map(x=>{let n=new E();n.dataset.page=x;return n});
const elements=Object.fromEntries(pages.map(p=>[p.id,p])),doc={getElementById(id){a.ok(declared.has(id),"Missing ID "+id);return elements[id]??=new E()},createElement:t=>new E(t),querySelectorAll:s=>s===".page"?pages:s===".nav"?nav:[],body:new E()};
const $=doc.getElementById;$("filter").value="all";let writes=0;const storage={};
const ctx=vm.createContext({document:doc,URL,Blob,crypto:{randomUUID:()=>String(++seq)},localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>{writes++;storage[k]=v}},navigator:{clipboard:{writeText:async()=>{}}},window:{scrollTo(){}},setTimeout:()=>{},clearTimeout(){},confirm:()=>true,console});
for(const f of ["core.js","app.js","workspace.js"])vm.runInContext(fs.readFileSync(f,"utf8"),ctx);
const run=js=>vm.runInContext(js,ctx),submit=id=>$(id).onsubmit({preventDefault(){}});
const snapshot=()=>JSON.parse(storage["sticklance-v1"]);
const text=c=>c.textContent+c.children.map(text).join("");
function addClient(name,company,email,phone){$("newClient").click();Object.assign($("clName"),{value:name});$("clCompany").value=company;$("clEmail").value=email;$("clPhone").value=phone;submit("clientForm")}
function selectClient(q){$("clientSearch").value=q;$("clientSearch").oninput();}
function stageCol(stage){return $("pipelineBoard").children.find(x=>x.dataset.stage===stage)}
function tileFor(stage,name){return stageCol(stage).children.find(x=>x.tag==="article"&&text(x).includes(name))}
function fieldValues(values){for(const [k,v] of Object.entries(values))$(k).value=v}
function transfer(){const m=new Map();return{setData:(x,v)=>m.set(x,v),getData:x=>m.get(x)||"",setDragImage(){}}}
a.equal($("workspaceSnapshot").hidden,false);
a.equal($("wsClients").textContent,0);$("exploreSample").click();a.match($("workspaceContext").textContent,/Sample workspace/);a.equal($("wsOpenProjects").textContent,1);a.equal($("wsDecisions").textContent,2);
run('show("clients")');a.equal($("workspaceSnapshot").hidden,true);
addClient("Alpha Studio","Northstar","hello@alpha.example","555-0100");addClient("Bravo","Bravo LLC","hello@bravo.example","");
a.equal($("clientSearchStatus").textContent,"3 clients");
selectClient("NORTHSTAR");a.equal($("clientSearchStatus").textContent,"1 of 3 clients");a.match(text($("clientGrid")),/Alpha Studio/);a.doesNotMatch(text($("clientGrid")),/Bravo/);
selectClient("555-0100");a.equal($("clientGrid").children.length,1);
selectClient("nonexistent");a.match(text($("clientGrid")),/No matching clients/);$("clientSearchClear").click();a.equal($("clientSearch").value,"");a.equal(focus,$("clientSearch"));a.equal($("clientGrid").children.length,3);
const alpha=$("clientGrid").children.find(x=>text(x).includes("Alpha Studio"));alpha.children.at(-1).children[1].click();a.equal($("projectDialog").open,true);a.equal($("pClient").value,"Alpha Studio");fieldValues({pName:"Real Alpha project",pCurrency:"INR",pFee:"100",pRate:"50",pPlanned:"10",pActual:"0",pLimit:"2",pUsed:"0",pDeadline:run("today()")});submit("projectForm");a.equal($("heading").textContent,"Real Alpha project");
a.match($("workspaceContext").textContent,/sample excluded/);a.equal($("wsClients").textContent,2);a.equal($("wsOpenProjects").textContent,1);a.equal($("wsDecisions").textContent,0);a.equal($("wsDueSoon").textContent,1);
$("logFromOverview").click();fieldValues({cName:"Review request",cEstimate:"1",cActual:"0"});submit("changeForm");run('show("overview")');a.equal($("wsDecisions").textContent,1);
$("workspaceProjects").click();a.equal($("workspaceSnapshot").hidden,true);a.equal(run("page"),"pipeline");
const id=run("active");let tile=tileFor("active","Real Alpha project");a.ok(tile);
const handle=tile.children[0].children[1];a.equal(handle.draggable,true);
const dt=transfer();handle.ondragstart({dataTransfer:dt});a.ok(tile.classes.has("dragging"));
let prevented=false;stageCol("review").ondragover({dataTransfer:dt,preventDefault:()=>{prevented=true}});a.ok(prevented);a.ok(stageCol("review").classes.has("drag-target"));
const wrong=transfer();stageCol("review").ondrop({dataTransfer:wrong,preventDefault(){}});a.equal(snapshot().projects.find(p=>p.id===id).stage,"active");
tile=tileFor("active","Real Alpha project");tile.children[0].children[1].ondragstart({dataTransfer:dt});stageCol("review").ondrop({dataTransfer:dt,preventDefault(){}});a.equal(snapshot().projects.find(p=>p.id===id).stage,"review");
const w=writes;stageCol("completed").ondrop({dataTransfer:dt,preventDefault(){}});a.equal(writes,w,"external/stale drop has no effect");
tile=tileFor("review","Real Alpha project");a.ok(tile);const select=tile.children.find(x=>x.tag==="label").children[0];select.value="completed";select.onchange();a.equal(snapshot().projects.find(p=>p.id===id).stage,"completed");a.equal(focus,tileFor("completed","Real Alpha project").children.find(x=>x.tag==="label").children[0]);
run('show("overview")');a.equal($("wsOpenProjects").textContent,0);a.equal($("wsDueSoon").textContent,0);a.equal($("wsDecisions").textContent,1);
a.equal(run('movePipelineProject(active,"invalid")'),false);a.equal(snapshot().projects.find(p=>p.id===id).stage,"completed");
console.log("PASS: workspace pulse, sample isolation, client search/reset, linked project creation, decision counts, pipeline drag/drop validation, persistence, keyboard stage fallback and focus.");
