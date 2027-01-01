// Review desk: approve, edit or skip each tweet. Decisions save to the Worker (/api/reviews).
{

const T={
 ar:{h1:"مراجعة تغريدات الشيخ ماهر القحطاني",sub:"كل هذه التغريدات تظهر في الموقع. أخفِ ما لا تريده، وعدّل ما يحتاج، والحساسة تظهر أولاً.",lang:"English",stats:"الإحصاءات",groups:"للمجموعات",lessons:"الدروس",
  pending:"لم تُراجع",approved:"أُبقيت",skipped:"مخفية",all:"الكل",total:"الإجمالي",
  q:"ابحث في النص…",newest:"الأحدث أولاً",oldest:"الأقدم أولاً",liked:"الأكثر تفاعلاً",sensFirst:"الحساسة أولاً",featFirst:"المختارة أولاً",feat:"مختارة",sens:"حساسة",rt:"إظهار إعادات التغريد",
  approve:"إبقاء",edit:"تعديل",skip:"إخفاء",undo:"إرجاع",save:"حفظ التعديل",cancel:"إلغاء",view:"عرض على X",
  reply:"رد",retweet:"إعادة تغريد",quote:"اقتباس",edited:"معدّلة",origT:"النص الأصلي",
  likes:"إعجاب",rts:"إعادة",pic:"صورة",topic:"الموضوع",allTopics:"كل الموضوعات",noTopic:"بلا موضوع",addTopic:"+ موضوع",rmTopic:"إزالة",sugTopic:"مقترح",
  loading:"جارٍ تحميل التغريدات…",err:"تعذّر تحميل التغريدات. حدّث الصفحة.",none:"لا توجد تغريدات هنا.",
  showing:(n,m)=>`عرض ${n} من ${m}`,more:"عرض المزيد",
  exH:"تحديث الموقع",exP:n=>`أخفيت ${n} تغريدة في هذه السنة. اضغط الزر ليُحدَّث الموقع بما أخفيته وعدّلته.`,
  dlJson:"تنزيل JSON",dlCsv:"تنزيل CSV",cp:"نسخ JSON",copied:"تم النسخ.",saved:"تم التنزيل.",failed:"لم يكتمل. جرّب النسخ.",
  saveErr:"لم يُحفظ القرار. حاول مرة أخرى.",year:"السنة",out:"خروج",signedOut:"انتهت الجلسة. سجّل الدخول من جديد.",
  pub:"تحديث الموقع",pubQ:()=>"سيُحدَّث موقع الشيخ خلال دقائق بما أخفيته وعدّلته في كل السنوات. هل تريد المتابعة؟",pubYes:"نعم، حدّث الموقع",pubNo:"إلغاء",pubOk:j=>`حُدّث الموقع: ${j.hidden} مخفية، ${j.edited||0} معدّلة.`,pubOff:"الإرسال إلى الموقع غير مفعّل بعد. استخدم التنزيل.",allYears:"كل السنوات",
  fetch:"جلب الجديد",fetching:"بدأ جلب التغريدات الجديدة من X. سيظهر الجديد هنا وفي الموقع خلال دقائق.",fetchOff:"الجلب غير مفعّل بعد: يحتاج مفتاح GitHub الذي يشغّل المهام.",fetchNo:"مفتاح GitHub لا يسمح بتشغيل الجلب. أضف له صلاحية Actions.",fetchOk:"انتهى الجلب. حدّث الصفحة لترى الجديد إن وُجد.",fetchBad:"لم يكتمل الجلب. تحقق من مفتاح X في GitHub."},
 en:{h1:"Sheikh Maher Al-Qahtani tweet review",sub:"All these tweets show on the site. Hide what you don't want and edit what needs it; sensitive ones come first.",lang:"العربية",stats:"Statistics",groups:"For the groups",lessons:"Lessons",
  pending:"Not checked",approved:"Kept",skipped:"Hidden",all:"All",total:"Total",
  q:"Search the text…",newest:"Newest first",oldest:"Oldest first",liked:"Most engagement",sensFirst:"Sensitive first",featFirst:"Featured first",feat:"Featured",sens:"Sensitive",rt:"Show retweets",
  approve:"Keep",edit:"Edit",skip:"Hide",undo:"Undo",save:"Save edit",cancel:"Cancel",view:"View on X",
  reply:"Reply",retweet:"Retweet",quote:"Quote",edited:"Edited",origT:"Original text",
  likes:"likes",rts:"retweets",pic:"Picture",topic:"Topic",allTopics:"All topics",noTopic:"No topic",addTopic:"+ Topic",rmTopic:"Remove",sugTopic:"suggested",
  loading:"Loading tweets…",err:"The tweets couldn't load. Refresh the page.",none:"No tweets here.",
  showing:(n,m)=>`Showing ${n} of ${m}`,more:"Show more",
  exH:"Update the site",exP:n=>`You hid ${n} tweets this year. Press the button to update the site with what you hid and edited.`,
  dlJson:"Download JSON",dlCsv:"Download CSV",cp:"Copy JSON",copied:"Copied.",saved:"Downloaded.",failed:"That didn't finish. Try Copy.",
  saveErr:"The decision wasn't saved. Try again.",year:"Year",out:"Sign out",signedOut:"Your session ended. Sign in again.",
  pub:"Update the site",pubQ:()=>"The Sheikh's site updates within minutes with what you hid and edited, in all years. Go ahead?",pubYes:"Yes, update the site",pubNo:"Cancel",pubOk:j=>`Site updated: ${j.hidden} hidden, ${j.edited||0} edited.`,pubOff:"Sending to the site isn't switched on yet. Use the download.",allYears:"All years",
  fetch:"Fetch new tweets",fetching:"Started fetching new tweets from X. Anything new shows here and on the site within minutes.",fetchOff:"Fetching isn't switched on yet: it needs the GitHub token that runs workflows.",fetchNo:"The GitHub token can't run the fetch. Give it the Actions permission.",fetchOk:"The fetch finished. Refresh the page to see anything new.",fetchBad:"The fetch didn't finish. Check the X key in GitHub."}
};
let lang="ar";try{lang=localStorage.getItem("smt-lang")||"ar"}catch(e){}
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let topics=[],topicF="",years=[],year=0,tweets=[],reviews={},filter="pending",sort="sens",q="",showRt=false,shown=40,editing=null,loaded=false;
const t=k=>T[lang][k];
const fmt=iso=>{const d=new Date(iso);
 const g=new Intl.DateTimeFormat(lang==="ar"?"ar-SA-u-ca-gregory-nu-latn":"en-GB",{day:"numeric",month:"short",year:"numeric"}).format(d);
 let h="";try{h=new Intl.DateTimeFormat((lang==="ar"?"ar":"en")+"-u-ca-islamic-umalqura-nu-latn",{day:"numeric",month:"long",year:"numeric"}).format(d)}catch(e){}
 return g+(h?" · "+h:"")};
const st=id=>reviews[id]?.status||"pending";
const finalText=tw=>reviews[tw.id]?.text??tw.text;
const topicsOf=tw=>reviews[tw.id]?.topics??tw.sug??[];
const tname=k=>topics.find(x=>x.key===k)?.t||k;

async function call(path,opt={}){
 const r=await fetch(path,{credentials:"same-origin",headers:{"Content-Type":"application/json"},...opt});
 if(r.status===401){location.href="/login";throw new Error("signed out")}
 if(!r.ok)throw new Error(r.status);
 return r.json();
}
function labels(){
 document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";
 for(const k of["h1","sub","lang","exH","out","stats","groups","lessons"])$(k).textContent=t(k);
 $("q").placeholder=t("q");$("rtLbl").textContent=t("rt");$("year").setAttribute("aria-label",t("year"));
 $("sort").innerHTML=[["sens","sensFirst"],["feat","featFirst"],["oldest","oldest"],["newest","newest"],["liked","liked"]].map(([v,k])=>`<option value="${v}"${v===sort?" selected":""}>${esc(t(k))}</option>`).join("");
 $("topicF").innerHTML=`<option value="">${esc(t("allTopics"))}</option>`+topics.map(x=>`<option value="${esc(x.key)}"${x.key===topicF?" selected":""}>${esc(x.t)}</option>`).join("")+`<option value="none"${topicF==="none"?" selected":""}>${esc(t("noTopic"))}</option>`;$("topicF").setAttribute("aria-label",t("topic"));
 $("year").innerHTML=years.map(y=>`<option value="${y.year}"${y.year===year?" selected":""}>${y.year} (${y.count})</option>`).join("");
 for(const k of["dlJson","dlCsv","pub","fetch"])$(k).textContent=t(k);$("cpJson").textContent=t("cp");$("more").textContent=t("more");
 $("confYes").textContent=t("pubYes");$("confNo").textContent=t("pubNo");
}
function pool(){return tweets.filter(x=>showRt||x.kind!=="retweet")}
function counts(){
 const p=pool(),c={pending:0,approved:0,skipped:0};for(const x of p)c[st(x.id)]++;
 const n=p.length||1;$("ba").style.width=c.approved/n*100+"%";$("bs").style.width=c.skipped/n*100+"%";
 $("counts").innerHTML=["approved","skipped","pending"].map(k=>`<span><b>${c[k]}</b>${esc(t(k))}</span>`).join("")+`<span><b>${p.length}</b>${esc(t("total"))}</span>`;
 $("chips").innerHTML=["pending","approved","skipped","all"].map(k=>`<button type="button" class="chip" data-f="${k}" aria-pressed="${k===filter}">${esc(t(k))} ${k==="all"?p.length:c[k]}</button>`).join("");
 $("exP").textContent=t("exP")(tweets.filter(x=>st(x.id)==="skipped").length);
}
function view(){
 let v=pool().filter(x=>filter==="all"||st(x.id)===filter);
 if(topicF)v=v.filter(x=>topicF==="none"?!topicsOf(x).length:topicsOf(x).includes(topicF));
 if(q){const s=q.toLowerCase();v=v.filter(x=>finalText(x).toLowerCase().includes(s)||x.text.toLowerCase().includes(s))}
 const by=(f,g)=>(a,b)=>(b[f]-a[f])||g(a,b),dateAsc=(a,b)=>a.date.localeCompare(b.date);
 if(sort==="sens"){v.sort(by("sens",by("feat",dateAsc)));return v}
 if(sort==="feat"){v.sort(by("feat",by("sens",dateAsc)));return v}
 v.sort(sort==="liked"?(a,b)=>(b.likes+b.retweets)-(a.likes+a.retweets):sort==="newest"?(a,b)=>b.date.localeCompare(a.date):(a,b)=>a.date.localeCompare(b.date));
 return v;
}
function card(x){
 const s=st(x.id),r=reviews[x.id]||{},ed=r.text!=null&&r.text!==x.text,id=esc(x.id);
 const kind=x.kind!=="original"?`<span class="tag">${esc(t(x.kind))}${x.replyTo?" @"+esc(x.replyTo):""}${x.retweetOf?" @"+esc(x.retweetOf):""}</span>`:"";
 const flags=(x.sens?`<span class="tag sens">${esc(t("sens"))}</span>`:"")+(x.feat?`<span class="tag ok">${esc(t("feat"))}</span>`:"");
 const sTag=s!=="pending"?`<span class="tag ${s==="approved"?"ok":""}">${esc(t(s))}</span>`:"";
 const tps=topicsOf(x),mine=reviews[x.id]?.topics!=null;
 const tpRow=`<div class="tp">${tps.map(k=>`<span class="tchip${mine?"":" sug"}">${esc(tname(k))}${mine?"":` <small>${esc(t("sugTopic"))}</small>`}<button type="button" class="x" data-a="untopic" data-k="${esc(k)}" data-id="${id}" aria-label="${esc(t("rmTopic"))} ${esc(tname(k))}">×</button></span>`).join("")}${tps.length<3?`<select class="addt" data-addtopic="${id}" aria-label="${esc(t("addTopic"))}"><option value="">${esc(t("addTopic"))}</option>${topics.filter(o=>!tps.includes(o.key)).map(o=>`<option value="${esc(o.key)}">${esc(o.t)}</option>`).join("")}</select>`:""}</div>`;
 const eTag=ed?`<span class="tag ed">${esc(t("edited"))}</span>`:"";
 const link=/^https:\/\/(x|twitter)\.com\//.test(x.url)?`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(t("view"))}</a>`:"";
 const body=editing===x.id
  ?`<textarea id="ed-${id}" dir="auto" aria-label="${esc(t("edit"))}">${esc(finalText(x))}</textarea>
    <div class="acts"><button type="button" class="ap" data-a="save" data-id="${id}">${esc(t("save"))}</button><button type="button" data-a="cancel" data-id="${id}">${esc(t("cancel"))}</button></div>`
  :`<p class="txt" dir="auto">${esc(finalText(x))}</p>
    ${(x.media||[]).filter(m=>/^https:\/\/pbs\.twimg\.com\//.test(m.url)).map((m,i)=>`<a class="media" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(t("pic"))} ${i+1}</a>`).join(" ")}
    ${ed?`<details class="orig"><summary>${esc(t("origT"))}</summary><p class="txt" dir="auto">${esc(x.text)}</p></details>`:""}
    ${tpRow}
    <div class="acts">${s==="pending"
     ?`<button type="button" class="ap" data-a="approve" data-id="${id}">${esc(t("approve"))}</button><button type="button" data-a="edit" data-id="${id}">${esc(t("edit"))}</button><button type="button" data-a="skip" data-id="${id}">${esc(t("skip"))}</button>`
     :`<button type="button" data-a="edit" data-id="${id}">${esc(t("edit"))}</button><button type="button" data-a="undo" data-id="${id}">${esc(t("undo"))}</button>`}${link}</div>`;
 return `<article class="card ${s}" id="c-${id}">
  <div class="meta"><span>${esc(fmt(x.date))}</span>${flags}${kind}${sTag}${eTag}<span>${Number(x.likes)||0} ${esc(t("likes"))} · ${Number(x.retweets)||0} ${esc(t("rts"))}</span></div>${body}</article>`;
}
function render(){
 labels();counts();
 if(!loaded)return;
 const v=view();
 $("note").textContent=t("showing")(Math.min(shown,v.length),v.length);
 $("list").innerHTML=v.length?v.slice(0,shown).map(card).join(""):`<p class="empty">${esc(t("none"))}</p>`;
 $("more").hidden=v.length<=shown;
 if(editing){const e=$("ed-"+editing);if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}}
}
const saving={};
async function saveReview(id,data){
 if(saving[id])return;saving[id]=1;
 const prev=reviews[id];reviews[id]={...(prev||{}),...data};render();
 try{const r=reviews[id];reviews[id]=await call("/api/reviews/"+id,{method:"PUT",body:JSON.stringify({year,status:r.status||"pending",text:r.text??null,topics:r.topics??null})});$("msg").textContent=""}
 catch(e){reviews[id]=prev;render();$("msg").textContent=t("saveErr")}
 finally{delete saving[id]}
}
async function loadYear(y){
 year=y;loaded=false;tweets=[];reviews={};editing=null;shown=40;render();$("note").textContent=t("loading");
 try{const [tw,rv]=await Promise.all([call("/api/tweets?year="+y),call("/api/reviews?year="+y)]);
  if(year!==y)return;tweets=tw;reviews=rv;loaded=true;try{localStorage.setItem("smt-year",y)}catch(_){}render()}
 catch(e){$("note").textContent=t("err")}
}
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.id==="lang"){lang=lang==="ar"?"en":"ar";try{localStorage.setItem("smt-lang",lang)}catch(_){}render();return}
 if(b.dataset.f){filter=b.dataset.f;shown=40;render();return}
 if(b.id==="more"){shown+=40;render();return}
 const id=b.dataset.id,a=b.dataset.a;if(!a)return;
 const tw=tweets.find(x=>x.id===id);
 if(a==="approve")saveReview(id,{status:"approved"});
 else if(a==="skip")saveReview(id,{status:"skipped"});
 else if(a==="undo")saveReview(id,{status:"pending"});
 else if(a==="edit"){editing=id;render()}
 else if(a==="cancel"){editing=null;render()}
 else if(a==="untopic"){saveReview(id,{topics:topicsOf(tw).filter(k=>k!==b.dataset.k)})}
 else if(a==="save"){const v=$("ed-"+id).value.trim();editing=null;saveReview(id,{status:"approved",text:v&&v!==tw.text?v:null})}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&editing){editing=null;render()}});
$("q").addEventListener("input",e=>{q=e.target.value.trim();shown=40;render()});
$("sort").addEventListener("change",e=>{sort=e.target.value;render()});
$("year").addEventListener("change",e=>loadYear(Number(e.target.value)));
$("topicF").addEventListener("change",e=>{topicF=e.target.value;shown=40;render()});
document.addEventListener("change",e=>{const sel=e.target.closest("select[data-addtopic]");if(!sel||!sel.value)return;const id=sel.dataset.addtopic,tw=tweets.find(x=>x.id===id);saveReview(id,{topics:[...topicsOf(tw),sel.value]})});
$("showRt").addEventListener("change",e=>{showRt=e.target.checked;render()});

// exports cover every year, so they come from the Worker
const stamp=()=>{const d=new Date(),p=n=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const csv=rows=>{const c=v=>'"'+String(v).replace(/"/g,'""')+'"';return "\ufeff"+["id,date,text,edited,url"].concat(rows.map(r=>[r.id,r.date,r.text,r.edited,r.url].map(c).join(","))).join("\r\n")};
function save(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
$("dlJson").addEventListener("click",()=>call("/api/approved").then(r=>{save(`approved-tweets-${stamp()}.json`,JSON.stringify(r,null,1),"application/json");$("msg").textContent=t("saved")}).catch(()=>$("msg").textContent=t("failed")));
$("dlCsv").addEventListener("click",()=>call("/api/approved").then(r=>{save(`approved-tweets-${stamp()}.csv`,csv(r),"text/csv");$("msg").textContent=t("saved")}).catch(()=>$("msg").textContent=t("failed")));
$("cpJson").addEventListener("click",()=>call("/api/approved").then(r=>navigator.clipboard.writeText(JSON.stringify(r,null,1))).then(()=>$("msg").textContent=t("copied")).catch(()=>$("msg").textContent=t("failed")));
let pending=0;
$("pub").addEventListener("click",()=>{$("confP").textContent=t("pubQ")();$("conf").hidden=false;$("confYes").focus()});
$("confNo").addEventListener("click",()=>{$("conf").hidden=true});
$("confYes").addEventListener("click",async()=>{
 $("confYes").disabled=true;
 try{const r=await fetch("/api/publish",{method:"POST",credentials:"same-origin"});const j=await r.json().catch(()=>({}));
  $("msg").textContent=r.status===501?t("pubOff"):r.ok?t("pubOk")(j):t("failed")}
 catch(e){$("msg").textContent=t("failed")}
 finally{$("confYes").disabled=false;$("conf").hidden=true}
});

// «جلب الجديد»: start the nightly X fetch now, then check on it every 20 seconds for up to six minutes
$("fetch").addEventListener("click",async()=>{
 const b=$("fetch");b.disabled=true;
 try{const r=await fetch("/api/fetch",{method:"POST",credentials:"same-origin"});
  if(r.status===501){$("msg").textContent=t("fetchOff");return}
  if(r.status===403){$("msg").textContent=t("fetchNo");return}
  if(!r.ok)throw 0;$("msg").textContent=t("fetching");
  const since=Date.now()-5000;
  for(let i=0;i<18;i++){await new Promise(z=>setTimeout(z,20000));
   const j=await fetch("/api/fetch",{credentials:"same-origin"}).then(x=>x.json()).catch(()=>({}));
   if(j.status==="completed"&&Date.parse(j.at)>=since){$("msg").textContent=j.conclusion==="success"?t("fetchOk"):t("fetchBad");return}}
 }catch(e){$("msg").textContent=t("failed")}
 finally{b.disabled=false}
});
$("dlJson").hidden=$("dlCsv").hidden=false;
render();$("note").textContent=t("loading");
call("/api/topics").then(r=>{topics=r;render()}).catch(()=>{});
call("/api/years").then(r=>{years=r.years;if(!years.length){$("note").textContent=t("none");return}
 let y=0;try{y=Number(localStorage.getItem("smt-year"))}catch(_){}
 loadYear(years.some(x=>x.year===y)?y:years[0].year)}).catch(()=>$("note").textContent=t("err"));
}
