(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const KEY = "gullak.v2.data";
  const OLD_KEYS = ["gullak.entries.v1","gullak.goal.v1"];
  const categories = {
    income:["Pocket money","Gift","Scholarship","Other income"],
    expense:["Food & snacks","Books & stationery","Travel","Entertainment","Shopping","Other expense"]
  };
  const palette=["#ff866d","#5b49ed","#ffc94e","#2497b8","#57b994","#8a82b7","#efad8d"];
  let entries=[], goal=null, editingId=null, toastTimer=null, undoAction=null, audioUrl=null;
  const today=()=>localISO(new Date());
  function localISO(d){const x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,10)}
  function parseDate(s){const [y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)}
  function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=parseDate(s);return d.getFullYear()===+s.slice(0,4)&&d.getMonth()===+s.slice(5,7)-1&&d.getDate()===+s.slice(8,10)}
  function dateDiff(a,b){return Math.round((parseDate(b)-parseDate(a))/86400000)}
  function money(n){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(n)||0)}
  function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function formatDate(s){return parseDate(s).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}
  function load(){
    try{const raw=localStorage.getItem(KEY);if(raw){const d=JSON.parse(raw);entries=Array.isArray(d.entries)?d.entries:[];goal=d.goal||null;}}
    catch(e){console.warn("Could not read Gullak data",e)}
    if(!entries.length&&!goal){try{const old=localStorage.getItem(OLD_KEYS[0]);if(old)entries=JSON.parse(old)||[];const oldGoal=localStorage.getItem(OLD_KEYS[1]);if(oldGoal)goal=JSON.parse(oldGoal)}catch{}}
    entries=entries.filter(x=>x&&x.id&&Number(x.amount)>0&&validDate(x.date)).map(x=>({...x,amount:Number(x.amount)}));
    materializeRecurring();
    persist();
  }
  function persist(){localStorage.setItem(KEY,JSON.stringify({version:2,entries,goal,updatedAt:new Date().toISOString()}))}
  function materializeRecurring(){
    const now=today(), originals=entries.filter(x=>x.repeatRule&&!x.generated);
    originals.forEach(base=>{
      let cursor=parseDate(base.date), guard=0;
      while(guard++<240){
        if(base.repeatRule==="weekly")cursor.setDate(cursor.getDate()+7);
        else {const day=cursor.getDate();cursor.setMonth(cursor.getMonth()+1);if(cursor.getDate()<day)cursor.setDate(0)}
        const date=localISO(cursor);if(date>now)break;
        const id=`${base.id}-${date}`;
        if(!entries.some(x=>x.id===id))entries.push({...base,id,date,generated:true,createdAt:Date.now()+guard});
      }
    });
  }
  function totals(list=entries){const income=list.filter(x=>x.type==="income").reduce((s,x)=>s+x.amount,0),expense=list.filter(x=>x.type==="expense").reduce((s,x)=>s+x.amount,0);return{income,expense,balance:income-expense}}
  function savedAmount(){return Math.max(0,totals().balance)}
  function toast(message,undo){
    const t=$("toast");t.innerHTML="";const span=document.createElement("span");span.textContent=message;t.append(span);
    if(undo){const b=document.createElement("button");b.textContent="Undo";b.addEventListener("click",()=>{undoAction?.();undoAction=null;t.classList.remove("show");render()},{once:true});t.append(b)}
    t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.classList.remove("show");undoAction=null},5000);
  }
  function openModal(id){const el=$(id);el.classList.add("open");el.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");const focus=el.querySelector("input,button,select");setTimeout(()=>focus?.focus(),30)}
  function closeModal(id){const el=$(id);if(!el)return;el.classList.remove("open");el.setAttribute("aria-hidden","true");if(!document.querySelector(".modal-backdrop.open"))document.body.classList.remove("modal-open")}
  function render(){
    const t=totals(),saved=savedAmount();
    $("balanceValue").textContent=money(t.balance);$("incomeValue").textContent=money(t.income);$("expenseValue").textContent=money(t.expense);$("savedValue").textContent=money(saved);
    $("savedFoot").textContent=goal?`of ${money(goal.amount)} target`:"Available balance";$("heroBalance").textContent=money(t.balance);
    renderChart();renderGoal();renderInsights();renderRows();updateCategoryFilter();
  }
  function renderChart(){
    const period=$("chartPeriod").value,now=parseDate(today());
    const list=entries.filter(x=>x.type==="expense"&&(period==="all"||(dateDiff(parseDate(x.date),now)>=0&&dateDiff(parseDate(x.date),now)<Number(period))));
    const grouped={};list.forEach(x=>grouped[x.category]=(grouped[x.category]||0)+x.amount);
    const items=Object.entries(grouped).sort((a,b)=>b[1]-a[1]),total=items.reduce((s,x)=>s+x[1],0);$("chartTotal").textContent=money(total);
    if(!total){$("donutChart").style.background="conic-gradient(#e9e7f2 0 100%)";$("chartLegend").innerHTML='<p class="muted-note">Add expenses to see your spending breakdown.</p>';return}
    let cursor=0;const stops=items.map(([name,val],i)=>{const start=cursor;cursor+=val/total*100;return `${palette[i%palette.length]} ${start}% ${cursor}%`});
    $("donutChart").style.background=`conic-gradient(${stops.join(",")})`;
    $("chartLegend").innerHTML=items.map(([name,val],i)=>`<div class="legend-item"><span class="legend-dot" style="background:${palette[i%palette.length]}"></span><span>${esc(name)}</span><strong>${Math.round(val/total*100)}%</strong></div>`).join("");
  }
  function renderGoal(){
    const saved=savedAmount();
    if(!goal){$("goalName").textContent="Your next big thing";$("goalTarget").textContent="Set a target to get started";$("goalProgress").style.width="0%";$("goalPercent").textContent="0%";$("goalRemaining").textContent="Set your goal";$("goalDate").textContent="Not set";$("goalPlan").textContent="Set a goal and date to get a daily savings plan.";$("goalCta").innerHTML='Set a savings goal <span>→</span>';$("goalRing").style.background="conic-gradient(#5945f5 0%,#f0edff 0)";$("heroGoalName").textContent="Your next big thing";$("heroGoalProgress").textContent="Start saving today";$("heroGoalBar").style.width="0%";$("heroGoalPct").textContent="0%";return}
    const pct=Math.min(100,Math.max(0,saved/goal.amount*100)),left=Math.max(0,goal.amount-saved),days=dateDiff(today(),goal.date);
    $("goalName").textContent=goal.name;$("goalTarget").textContent=`${money(saved)} of ${money(goal.amount)}`;$("goalProgress").style.width=pct+"%";$("goalPercent").textContent=Math.round(pct)+"%";$("goalRemaining").textContent=left===0?"Goal reached!":money(left);$("goalDate").textContent=formatDate(goal.date);$("goalRing").style.background=`conic-gradient(#5945f5 ${pct}%,#f0edff ${pct}% 100%)`;
    $("goalPlan").textContent=left===0?"You did it! Your current balance has reached this goal.":days>0?`Save about ${money(left/days)} a day or ${money(left/days*7)} a week to reach your goal by ${formatDate(goal.date)}.`:days===0?`${money(left)} is still needed to reach your goal today.`:`Your target date has passed. ${money(left)} remains — update your date for a fresh plan.`;
    $("goalCta").innerHTML="Move money to my goal <span>→</span>";$("heroGoalName").textContent=goal.name;$("heroGoalProgress").textContent=`${money(saved)} of ${money(goal.amount)}`;$("heroGoalBar").style.width=pct+"%";$("heroGoalPct").textContent=Math.round(pct)+"%";
  }
  function renderInsights(){
    const expenses=entries.filter(x=>x.type==="expense"),ins=[];
    if(goal){const left=Math.max(0,goal.amount-savedAmount()),days=dateDiff(today(),goal.date);ins.push(["◎","Your daily savings plan",left===0?`You've reached your ${goal.name} goal. Keep the habit going!`:days>0?`Save ${money(left/days)} a day to reach your goal in ${days} days.`:`${money(left)} remains for your goal. Update the target date to plan again.`])}
    else ins.push(["✧","Give your savings a destination","Set a goal and target date to get a daily savings plan."]);
    if(expenses.length){const by={};expenses.forEach(x=>by[x.category]=(by[x.category]||0)+x.amount);const [name,val]=Object.entries(by).sort((a,b)=>b[1]-a[1])[0];const share=Math.round(val/expenses.reduce((s,x)=>s+x.amount,0)*100);ins.push(["◈",`${name} are ${share}% of your spending.`,`You've spent ${money(val)} on ${name.toLowerCase()}.`])}
    else ins.push(["♧","Your spending picture is waiting","Add an expense to discover which category takes the biggest share."]);
    const last=entries.reduce((m,x)=>!m||x.date>m?x.date:m,null);if(last){const gap=dateDiff(parseDate(last),parseDate(today()));if(gap>=3)ins.push(["☀","A gentle check-in",`It's been ${gap} days since your latest entry. Add recent activity to keep your picture current.`])}
    $("insightsGrid").innerHTML=ins.slice(0,3).map(([ico,title,desc])=>`<article class="insight-card"><span class="insight-symbol">${ico}</span><div><strong>${esc(title)}</strong><p>${esc(desc)}</p></div></article>`).join("");
  }
  function updateCategoryFilter(){const s=$("categoryFilter"),current=s.value,cats=[...new Set(entries.map(x=>x.category))].sort();s.innerHTML='<option value="all">All categories</option>'+cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");if(cats.includes(current))s.value=current}
  function renderRows(){
    const q=$("searchInput").value.trim().toLowerCase(),cat=$("categoryFilter").value,from=$("fromDate").value,to=$("toDate").value;
    let list=[...entries].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);
    list=list.filter(x=>(cat==="all"||x.category===cat)&&(!from||x.date>=from)&&(!to||x.date<=to)&&(!q||`${x.category} ${x.note||""} ${x.type} ${x.amount}`.toLowerCase().includes(q)));
    $("recordCount").textContent=`${list.length} ${list.length===1?"record":"records"}`;
    if(!list.length){$("transactionRows").innerHTML=`<tr><td colspan="5" class="empty-row">${entries.length?"No matching transactions. Try clearing your filters.":"No transactions yet. Add your first entry."}</td></tr>`;return}
    $("transactionRows").innerHTML=list.map(x=>`<tr><td><div class="transaction-name"><span class="transaction-icon ${x.type==="expense"?"out":""}">${x.type==="income"?"↙":"↗"}</span>${esc(x.note||x.category)}</div></td><td><span class="category-tag">${esc(x.category)}</span></td><td>${formatDate(x.date)}</td><td class="${x.type==="income"?"amount-in":"amount-out"}">${x.type==="income"?"+":"−"}${money(x.amount)}</td><td><div class="row-actions"><button class="row-action" data-edit="${esc(x.id)}" aria-label="Edit transaction">✎</button><button class="row-action delete" data-delete="${esc(x.id)}" aria-label="Delete transaction">×</button></div></td></tr>`).join("");
  }
  function fillCategories(type,selected){const s=$("entryCategory");s.innerHTML=categories[type].map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");if(selected&&categories[type].includes(selected))s.value=selected}
  function openEntry(id=null){
    editingId=id;$("entryForm").reset();$("entryError").textContent="";const item=id?entries.find(x=>x.id===id):null;
    $("entryModalTitle").textContent=item?"Edit transaction":"Add a transaction";
    document.querySelector(`input[name="type"][value="${item?.type||"income"}"]`).checked=true;fillCategories(item?.type||"income",item?.category);
    $("amountInput").value=item?.amount??"";$("dateInput").value=item?.date||today();$("noteInput").value=item?.note||"";$("repeatInput").checked=!!item?.repeatRule;$("repeatFrequency").value=item?.repeatRule||"weekly";$("repeatFrequency").disabled=!$("repeatInput").checked;openModal("entryModal");
  }
  function saveEntry(e){
    e.preventDefault();const type=document.querySelector('input[name="type"]:checked').value,amount=Number($("amountInput").value),date=$("dateInput").value,category=$("entryCategory").value,note=$("noteInput").value.trim();
    let error="";if(!Number.isFinite(amount)||amount<=0||amount>10000000)error="Enter an amount greater than ₹0 and no more than ₹1,00,00,000.";else if(!category)error="Please choose a category.";else if(!validDate(date))error="Please enter a valid calendar date.";else if(date>today())error="A transaction date cannot be in the future.";
    if(error){$("entryError").textContent=error;return}
    const repeatRule=$("repeatInput").checked?$("repeatFrequency").value:null;
    const record={id:editingId||`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,type,amount,category,date,note,repeatRule,createdAt:editingId?(entries.find(x=>x.id===editingId)?.createdAt||Date.now()):Date.now()};
    if(editingId)entries=entries.map(x=>x.id===editingId?record:x);else entries.push(record);
    materializeRecurring();persist();render();closeModal("entryModal");toast(editingId?"Transaction updated":"Transaction saved");
  }
  function openGoal(){$("goalError").textContent="";$("goalNameInput").value=goal?.name||"";$("goalAmountInput").value=goal?.amount||"";$("goalDateInput").value=goal?.date||today();openModal("goalModal")}
  function saveGoal(e){e.preventDefault();const name=$("goalNameInput").value.trim(),amount=Number($("goalAmountInput").value),date=$("goalDateInput").value;let err="";if(!name)err="Give your savings goal a name.";else if(!Number.isFinite(amount)||amount<=0||amount>100000000)err="Enter a valid target amount.";else if(!validDate(date)||date<today())err="Choose today or a future target date.";if(err){$("goalError").textContent=err;return}goal={name,amount,date};persist();render();closeModal("goalModal");toast("Savings goal updated")}
  function demoData(){if(entries.length&&!confirm("Replace your current transactions with fictional demo data? Your goal will stay."))return;const base=parseDate(today()),sample=[["income","Pocket money",800,"Weekly pocket money",-12],["expense","Food & snacks",120,"After-school snacks",-11],["expense","Travel",60,"Bus fare",-10],["expense","Books & stationery",180,"Notebook and pens",-9],["income","Gift",500,"Birthday gift",-8],["expense","Food & snacks",90,"Juice and sandwich",-7],["expense","Entertainment",150,"Movie ticket",-5],["expense","Travel",50,"Bus fare",-3],["income","Pocket money",700,"Pocket money",-2],["expense","Food & snacks",110,"Weekend snacks",-1]];entries=sample.map((a,i)=>({id:`demo-${i}-${Date.now()}`,type:a[0],category:a[1],amount:a[2],note:a[3],date:localISO(new Date(base.getFullYear(),base.getMonth(),base.getDate()+a[4])),createdAt:Date.now()+i}));if(!goal)goal={name:"New headphones",amount:2000,date:localISO(new Date(base.getFullYear(),base.getMonth(),base.getDate()+20))};persist();render();toast("Fictional demo data loaded")}
  function deleteEntry(id){const removed=entries.find(x=>x.id===id);if(!removed)return;entries=entries.filter(x=>x.id!==id);persist();render();undoAction=()=>{entries.push(removed);persist()};toast("Transaction deleted",true)}
  function download(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
  function exportJSON(){download("gullak-backup.json",JSON.stringify({app:"Gullak",version:2,exportedAt:new Date().toISOString(),entries,goal},null,2),"application/json")}
  function exportCSV(){const rows=[["Date","Type","Category","Amount INR","Note","Repeat"],...entries.map(x=>[x.date,x.type,x.category,x.amount,x.note||"",x.repeatRule||""])];const csv=rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");download("gullak-transactions.csv",csv,"text/csv;charset=utf-8")}
  async function importJSON(file){try{const d=JSON.parse(await file.text());if(!d||!Array.isArray(d.entries))throw Error("This file is not a Gullak JSON backup.");const clean=d.entries.filter(x=>x&&["income","expense"].includes(x.type)&&Number(x.amount)>0&&Number(x.amount)<=10000000&&validDate(x.date)&&typeof x.category==="string").map(x=>({...x,amount:Number(x.amount),id:String(x.id||`${Date.now()}-${Math.random()}`)}));if(!confirm(`Restore ${clean.length} transactions from this backup? Current data will be replaced.`))return;entries=clean;goal=d.goal&&Number(d.goal.amount)>0&&validDate(d.goal.date)?d.goal:null;persist();render();closeModal("dataModal");toast("Backup restored successfully")}catch(e){alert(e.message||"Could not import this backup.")}finally{$("importJsonInput").value=""}}
  function resetData(){if(!confirm("First confirmation: permanently clear all Gullak transactions and savings goal from this browser?"))return;if(!confirm("Final confirmation: this cannot be undone. Have you exported a backup if needed?"))return;entries=[];goal=null;localStorage.removeItem(KEY);persist();render();closeModal("dataModal");toast("All Gullak data has been cleared")}
  const legal={
    terms:["Terms & Conditions",`<p>Gullak is a free, browser-based educational tool intended to help students practise recording fictional pocket-money income, expenses and savings goals.</p><h3>Using the app</h3><p>You are responsible for the information you enter and for keeping your own backups. Do not enter bank credentials, payment-card details, passwords or sensitive personal information.</p><h3>Availability</h3><p>The app is provided as-is for learning and demonstration. Local browser data can be lost if site data is cleared, private browsing is used, or the device/browser is changed.</p>`],
    privacy:["Privacy Policy",`<p>Gullak does not require an account or sign-up. It does not ask for bank details, card numbers or payment credentials.</p><h3>What is stored</h3><p>Your transactions, savings goal and consent preference are stored in your browser's <code>localStorage</code> on this device. This information is not automatically sent to a Gullak server and does not sync between devices.</p><h3>Audio</h3><p>If you choose an MP3 file, it is read locally by your browser for playback. The file is not uploaded by Gullak.</p><h3>Your choices</h3><p>You can export a CSV or JSON backup, import a backup, or reset app data using Data & Privacy. Clearing browser site data also removes locally stored records.</p>`],
    storage:["Cookie & Local Storage Policy",`<p>Gullak does not use advertising cookies or tracking cookies. It uses browser Local Storage to remember transactions, savings goals and whether you dismissed the local-storage notice.</p><p>Local Storage remains in the browser until you clear site data or reset Gullak. It is specific to the current browser and device. No MP3 file is stored by Gullak; selected audio is accessed locally for the current page session.</p>`],
    disclaimer:["Disclaimer",`<p>Gullak is an educational student tracker only, not financial advice. It is designed for learning basic budgeting and saving habits.</p><p>All calculations are estimates based on the entries you provide. Check your records before relying on totals or exports. Use fictional data for demonstrations and school submissions.</p>`],
    about:["About / Contact",`<p><strong>gullak · गुल्लक</strong> is a student-focused pocket money and savings tracker built around the idea: <em>पैसे की समझ — अपनी बचत, अपनी उड़ान.</em></p><p>It works in a modern browser without an account or backend. For project questions, contact the project creator through the GitHub repository.</p><p><a href="https://github.com/yourGURU-exe/Gullak" target="_blank" rel="noopener">Gullak on GitHub ↗</a></p>`]
  };
  function showLegal(key){const item=legal[key];if(!item)return;$("legalTitle").textContent=item[0];$("legalContent").innerHTML=item[1];openModal("legalModal")}
  function setupAudio(){const audio=$("backgroundAudio"),input=document.createElement("input");input.type="file";input.accept="audio/mpeg,.mp3";input.hidden=true;document.body.append(input);const player=document.createElement("button");player.className="audio-fab";player.type="button";player.textContent="♫ Add mood MP3";player.setAttribute("aria-label","Choose local MP3 for background music");player.addEventListener("click",()=>input.click());document.querySelector(".header-actions").prepend(player);input.addEventListener("change",()=>{const f=input.files?.[0];if(!f)return;if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl=URL.createObjectURL(f);audio.src=audioUrl;audio.play().then(()=>{player.textContent="Ⅱ Music playing"}).catch(()=>{player.textContent="▶ Play mood music";player.onclick=()=>audio.play()});toast("Your MP3 stays on this device")});audio.addEventListener("pause",()=>{player.textContent="♫ Add mood MP3"});window.addEventListener("beforeunload",()=>{if(audioUrl)URL.revokeObjectURL(audioUrl)})}
  $("entryForm").addEventListener("submit",saveEntry);$("goalForm").addEventListener("submit",saveGoal);
  document.querySelectorAll('input[name="type"]').forEach(el=>el.addEventListener("change",e=>fillCategories(e.target.value)));
  ["addTopBtn","addHeroBtn","addTableBtn","addClosingBtn","mobileAddBtn"].forEach(id=>$(id).addEventListener("click",()=>openEntry()));
  ["editGoalBtn","goalCta"].forEach(id=>$(id).addEventListener("click",openGoal));
  $("demoBtn").addEventListener("click",demoData);
  document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close)));
  document.querySelectorAll(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal(m.id)}));
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){const opened=document.querySelector(".modal-backdrop.open");if(opened)closeModal(opened.id)}});
  $("transactionRows").addEventListener("click",e=>{const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");if(edit)openEntry(edit.dataset.edit);if(del)deleteEntry(del.dataset.delete)});
  ["searchInput","categoryFilter","fromDate","toDate"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",renderRows));
  $("chartPeriod").addEventListener("change",renderChart);
  $("clearFilters").addEventListener("click",()=>{$("searchInput").value="";$("categoryFilter").value="all";$("fromDate").value="";$("toDate").value="";renderRows()});
  $("repeatInput").addEventListener("change",()=>{$("repeatFrequency").disabled=!$("repeatInput").checked});
  document.querySelectorAll("[data-legal]").forEach(b=>b.addEventListener("click",()=>showLegal(b.dataset.legal)));
  $("dataSettingsBtn").addEventListener("click",()=>openModal("dataModal"));$("mobilePrivacyBtn").addEventListener("click",()=>openModal("dataModal"));
  $("exportCsvBtn").addEventListener("click",exportCSV);$("exportJsonBtn").addEventListener("click",exportJSON);$("importJsonInput").addEventListener("change",e=>{if(e.target.files?.[0])importJSON(e.target.files[0])});$("resetDataBtn").addEventListener("click",resetData);
  $("consentOk").addEventListener("click",()=>{localStorage.setItem("gullak.consent.v1","accepted");$("consentBanner").classList.add("hidden")});
  if(localStorage.getItem("gullak.consent.v1")==="accepted")$("consentBanner").classList.add("hidden");
  $("todayLabel")?.remove();
  $("dateInput").max=today();$("goalDateInput").min=today();fillCategories("income");load();render();setupAudio();
  // Keep navigation state clear as sections enter the viewport.
  if("IntersectionObserver"in window){const links=[...document.querySelectorAll(".desktop-nav a")],observer=new IntersectionObserver(items=>items.forEach(item=>{if(item.isIntersecting){links.forEach(a=>a.classList.toggle("active",a.getAttribute("href")==="#"+item.target.id))}}),{rootMargin:"-35% 0px -55% 0px"});["overview","activity","goal","insights"].forEach(id=>observer.observe($(id)))}
})();