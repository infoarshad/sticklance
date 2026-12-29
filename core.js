/* Sticklance — original local-first pricing and scope engine. */
"use strict";
const Sticklance=(()=>{
 const CURRENCIES=["USD","INR","EUR","GBP","CAD","AUD"], CLASS=["outside","included","unclear"], STATUS=["draft","quoted","approved","declined","waived"], STAGES=["lead","proposal","active","review","completed"], INVOICE_STATUS=["draft","issued","paid"];
 const LIMIT=500, MAX_CENTS=100000000, MAX_MINUTES=600000;
 const clean=(v,n,required=false)=>{if(typeof v!=="string")throw Error("Invalid text.");const x=v.trim();if(x.length>n||(required&&!x))throw Error(required?"Required text is missing or too long.":"Text is too long.");return x};
 function decimal(s,max,units,label){
  s=String(s).trim();if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(s))throw Error(label+" must be a nonnegative number with at most 2 decimals.");
  const [w,f=""]=s.split("."),hundredths=Number(w)*100+Number(f.padEnd(2,"0"));
  const value=Math.round(hundredths*units/100);if(!Number.isSafeInteger(value)||value>max)throw Error(label+" is too large.");return value;
 }
 const cents=s=>decimal(s,MAX_CENTS,100,"Amount");
 const minutes=s=>decimal(s,MAX_MINUTES,60,"Hours");
 const int=(v,max,label)=>{if(!Number.isSafeInteger(v)||v<0||v>max)throw Error("Invalid "+label);return v};
 const id=v=>{if(typeof v!=="string"||!/^[-a-zA-Z0-9_]{1,80}$/.test(v))throw Error("Invalid ID");return v};
 const date=v=>{if(v==="")return "";if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error("Invalid date");return v};
 const one=(v,a,label)=>{if(!a.includes(v))throw Error("Invalid "+label);return v};
 function project(x){return {id:id(x.id),name:clean(x.name,100,true),client:clean(x.client,100),clientId:x.clientId?id(x.clientId):"",stage:one(x.stage||"active",STAGES,"stage"),notes:clean(x.notes||"",4000),currency:one(x.currency,CURRENCIES,"currency"),fee:int(x.fee,MAX_CENTS,"fee"),rate:int(x.rate,MAX_CENTS,"rate"),planned:int(x.planned,MAX_MINUTES,"planned hours"),baseMinutes:int(x.baseMinutes,MAX_MINUTES,"logged baseline hours"),revisionLimit:int(x.revisionLimit,999,"revision limit"),usedRevisions:int(x.usedRevisions,999,"used revisions"),deadline:date(x.deadline),deliverables:clean(x.deliverables,4000),exclusions:clean(x.exclusions,4000),sample:x.sample===true}}
 function change(x){
  const item={id:id(x.id),projectId:id(x.projectId),name:clean(x.name,140,true),description:clean(x.description,2000),category:one(x.category,CLASS,"classification"),status:one(x.status,STATUS,"status"),estimate:int(x.estimate,MAX_MINUTES,"estimate"),actual:int(x.actual,MAX_MINUTES,"actual hours"),rate:int(x.rate,MAX_CENTS,"rate"),quote:int(x.quote,MAX_CENTS,"quote"),impact:int(x.impact,3650,"day impact"),date:date(x.date),evidence:clean(x.evidence,1000)};
  if(item.status==="approved"&&!item.evidence)throw Error("Record the client's actual approval reference before marking approved.");
  if(item.category!=="outside"&&item.quote!==0)throw Error("Only confirmed out-of-scope requests may have an extra quote.");
  if(item.category!=="outside"&&["quoted","approved","waived"].includes(item.status))throw Error("Review scope classification before recording a paid change decision.");
  if(item.status==="waived"&&item.quote!==0)throw Error("A waived request must have a zero additional quote.");
  return item;
 }
 function client(x){return {id:id(x.id),name:clean(x.name,100,true),company:clean(x.company||"",100),email:clean(x.email||"",150),phone:clean(x.phone||"",60),notes:clean(x.notes||"",4000),sample:x.sample===true}}
 function event(x){return {id:id(x.id),title:clean(x.title,160,true),date:date(x.date),projectId:x.projectId?id(x.projectId):"",notes:clean(x.notes||"",1000),done:x.done===true}}
 function invoice(x){
  if(!Array.isArray(x.lines)||!x.lines.length||x.lines.length>30)throw Error("Invoice needs 1 to 30 line items.");
  const lines=x.lines.map(l=>({description:clean(l.description,200,true),amount:int(l.amount,MAX_CENTS,"line amount")}));
  const issued=date(x.issued),due=date(x.due);if(!issued||!due||due<issued)throw Error("Invoice due date cannot precede issue date.");
  return {id:id(x.id),projectId:x.projectId?id(x.projectId):"",number:clean(x.number,60,true),seller:clean(x.seller,200,true),sellerDetails:clean(x.sellerDetails||"",1000),buyer:clean(x.buyer,200,true),buyerDetails:clean(x.buyerDetails||"",1000),currency:one(x.currency,CURRENCIES,"currency"),issued,due,lines,notes:clean(x.notes||"",2000),status:one(x.status,INVOICE_STATUS,"invoice status"),sample:x.sample===true};
 }
 const invoiceTotal=x=>x.lines.reduce((a,l)=>a+l.amount,0);
 function validate(data){
  if(!data||data.version!==1||!Array.isArray(data.projects)||!Array.isArray(data.changes)||data.projects.length>LIMIT||data.changes.length>LIMIT)throw Error("Invalid or oversized workspace.");
  const projects=data.projects.map(project),changes=data.changes.map(change),pids=new Set(projects.map(p=>p.id)),cids=new Set(changes.map(c=>c.id));if(pids.size!==projects.length||cids.size!==changes.length||changes.some(c=>!pids.has(c.projectId)))throw Error("Duplicate ID or orphaned request.");
  const optional=(name,validator)=>{const a=data[name]??[];if(!Array.isArray(a)||a.length>LIMIT)throw Error("Invalid "+name);const out=a.map(validator);if(new Set(out.map(x=>x.id)).size!==out.length)throw Error("Duplicate "+name+" ID");return out};
  const clients=optional("clients",client),events=optional("events",event),invoices=optional("invoices",invoice),clientIds=new Set(clients.map(c=>c.id));
  if(projects.some(x=>x.clientId&&!clientIds.has(x.clientId))||events.some(x=>x.projectId&&!pids.has(x.projectId))||invoices.some(x=>x.projectId&&!pids.has(x.projectId)))throw Error("Orphaned workspace item.");
  if(events.some(x=>!x.date))throw Error("Event requires a date.");
  const nums=new Set(invoices.map(x=>x.number.toLowerCase()));if(nums.size!==invoices.length)throw Error("Duplicate invoice number.");
  return {version:1,projects,changes,clients,events,invoices};
 }
 function workspaceSummary(data,from,to){
  date(from);date(to);if(!from||!to||to<from)throw Error("Invalid date range.");
  const realProjects=data.projects.filter(p=>!p.sample),realClients=data.clients.filter(c=>!c.sample);
  const sampleMode=(!realProjects.length&&!realClients.length)&&(data.projects.some(p=>p.sample)||data.clients.some(c=>c.sample));
  const projects=sampleMode?data.projects.filter(p=>p.sample):realProjects,clients=sampleMode?data.clients.filter(c=>c.sample):realClients;
  const ids=new Set(projects.map(p=>p.id)),open=projects.filter(p=>p.stage!=="completed");
  return {sampleMode,hasSample:data.projects.some(p=>p.sample)||data.clients.some(c=>c.sample),openProjects:open.length,clients:clients.length,
   decisions:data.changes.filter(c=>ids.has(c.projectId)&&["draft","quoted"].includes(c.status)).length,
   dueSoon:open.filter(p=>p.deadline&&p.deadline>=from&&p.deadline<=to).length,overdue:open.filter(p=>p.deadline&&p.deadline<from).length};
 }
 const price=(mins,rate)=>Math.round(mins*rate/60);
 function metric(p,changes){
  const rows=changes.filter(c=>c.projectId===p.id),outside=rows.filter(x=>x.category==="outside"),approved=outside.filter(x=>x.status==="approved"),unapproved=outside.filter(x=>["draft","quoted","declined","waived"].includes(x.status));
  const approvedQuote=approved.reduce((s,x)=>s+x.quote,0),loggedExtra=outside.reduce((s,x)=>s+x.actual,0),allLogged=rows.reduce((s,x)=>s+x.actual,0)+p.baseMinutes;
  return {approvedQuote,openQuote:outside.filter(x=>["draft","quoted"].includes(x.status)).reduce((s,x)=>s+x.quote,0),unbilledValue:unapproved.reduce((s,x)=>s+price(x.actual,x.rate),0),loggedExtra,allLogged,expectedFee:p.fee+approvedQuote,blendedRate:allLogged?Math.round((p.fee+approvedQuote)*60/allLogged):null,originalRate:p.planned?Math.round(p.fee*60/p.planned):null,openCount:rows.filter(x=>["draft","quoted"].includes(x.status)).length,overRevisions:Math.max(0,p.usedRevisions-p.revisionLimit),review:rows.filter(x=>x.category==="unclear").length,rows:rows.length}
 }
 function forecast(p,rows,minutes,quote,excludeId=""){
  const approved=rows.filter(x=>x.projectId===p.id&&x.category==="outside"&&x.status==="approved"&&x.id!==excludeId);
  const totalFee=p.fee+approved.reduce((a,x)=>a+x.quote,0),totalMins=p.planned+approved.reduce((a,x)=>a+x.estimate,0);
  if(!p.planned||!totalMins)return null;
  return {before:Math.round(totalFee*60/totalMins),free:Math.round(totalFee*60/(totalMins+minutes)),charged:Math.round((totalFee+quote)*60/(totalMins+minutes))};
 }
 const money=(n,c)=>new Intl.NumberFormat("en",{style:"currency",currency:c,minimumFractionDigits:2}).format(n/100);
 const hours=n=>Number((n/60).toFixed(2)).toString()+" h";
 const fmt=(n)=>Number((n/60).toFixed(2)).toString();
 const quoteDraft=(p,c)=>{
  if(c.category!=="outside")throw Error("Mark as outside agreed scope before generating a paid change request.");
  if(c.status==="approved")return ["Hi "+(p.client||"there")+",","Thanks for confirming the additional work for "+p.name+".","Here is my record of the approved change: "+c.name+".",c.description||"","Additional fee: "+money(c.quote,p.currency)+".","Estimated additional effort: "+hours(c.estimate)+".","Estimated schedule impact: "+c.impact+" day(s), subject to the final schedule.","Please let me know if anything in this summary differs from your confirmation.","Thanks!"].filter(Boolean).join("\n\n");
  if(c.status==="waived")return ["Hi "+(p.client||"there")+",","I have recorded "+c.name+" as additional scope for "+p.name+".","For this request I am waiving the additional fee. Future changes can be quoted separately.","Thanks!"].join("\n\n");
  if(c.status==="declined")return ["Hi "+(p.client||"there")+",","Thanks for discussing "+c.name+". Since the additional work was not agreed, I will continue with the original scope unless we agree otherwise in writing.","Thanks!"].join("\n\n");
  const parts=["Hi "+(p.client||"there")+",","Thanks for sharing the new request for "+p.name+".","The requested addition is outside the original agreed scope: "+c.name+".",c.description||"", "Estimated additional effort: "+hours(c.estimate)+".","Additional fee: "+money(c.quote,p.currency)+".","Estimated schedule impact: "+c.impact+" day(s), subject to confirmation.","Please confirm the additional scope, fee and timing in writing before I start this work. If you'd prefer to keep the original scope, we can continue as planned.","Thanks!"];
  return parts.filter(Boolean).join("\n\n");
 };
 function csvCell(v){let s=String(v??"");if(/^[\s\u0000-\u001f\uFEFF]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
 function csv(p,rows){const h=["request","classification","decision","estimated_hours","logged_hours","quote_"+p.currency,"rate_"+p.currency,"schedule_days","recorded_date","approval_reference","details"];return "\uFEFF"+[h,...rows.filter(x=>x.projectId===p.id).map(c=>[c.name,c.category,c.status,fmt(c.estimate),fmt(c.actual),(c.quote/100).toFixed(2),(c.rate/100).toFixed(2),c.impact,c.date,c.evidence,c.description])].map(x=>x.map(csvCell).join(",")).join("\r\n")+"\r\n"}
 function sample(){return validate({version:1,projects:[{id:"sample-project",name:"Studio website refresh",client:"Example Studio",clientId:"sample-client",stage:"active",notes:"Illustrative project notes: consolidate revision feedback before the next review.",currency:"USD",fee:120000,rate:6000,planned:1200,baseMinutes:1080,revisionLimit:2,usedRevisions:2,deadline:"2027-01-15",deliverables:"Five-page website\nResponsive layout\nTwo rounds of consolidated feedback",exclusions:"New pages after sign-off\nOngoing support\nBrand identity redesign",sample:true}],changes:[{id:"sample-a",projectId:"sample-project",name:"Add a pricing page",description:"Design and build one extra responsive page.",category:"outside",status:"approved",estimate:240,actual:180,rate:6000,quote:24000,impact:2,date:"2026-12-28",evidence:"Illustrative written approval (sample)"},{id:"sample-b",projectId:"sample-project",name:"Third homepage revision",description:"Rework layout after the included revisions.",category:"outside",status:"quoted",estimate:180,actual:60,rate:6000,quote:18000,impact:1,date:"2026-12-29",evidence:""},{id:"sample-c",projectId:"sample-project",name:"Update headline copy",description:"Included small text revision.",category:"included",status:"draft",estimate:30,actual:15,rate:6000,quote:0,impact:0,date:"2026-12-29",evidence:""}],clients:[{id:"sample-client",name:"Example Studio",company:"Fictional client",email:"",phone:"",notes:"Illustrative record only.",sample:true}],events:[{id:"sample-event",title:"Send revision quote (sample)",date:"2027-01-02",projectId:"sample-project",notes:"Example calendar planning",done:false}],invoices:[]})}
 return {CURRENCIES,CLASS,STATUS,STAGES,INVOICE_STATUS,LIMIT,project,change,client,event,invoice,invoiceTotal,validate,workspaceSummary,cents,minutes,price,metric,forecast,money,hours,fmt,quoteDraft,csv,sample}
})();
if(typeof module==="object"&&module.exports)module.exports=Sticklance;
