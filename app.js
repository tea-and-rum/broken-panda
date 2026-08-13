const $ = id => document.getElementById(id);

const TARGETS = {
  chlorine: { ta:[100,120,110], ph:[7.4,7.6,7.5], cya:[30,50,40], fc:[2,4,3] },
  salt:     { ta:[70,90,80],   ph:[7.4,7.6,7.5], cya:[60,80,70], fc:[3,5,4] }
};
const HARDNESS = {
  vinyl:[150,250,200],
  plaster:[200,400,300],
  fiberglass:[200,300,250]
};

function num(id){ const v=$(id).value.trim(); return v===""?null:Number(v); }
function fmt(n,d=1){ return Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:d}):"—"; }
function weightOz(oz){
  if(oz < 16) return `${fmt(oz,1)} oz by weight`;
  const lb=Math.floor(oz/16), rem=oz-lb*16;
  return rem>=0.25?`${lb} lb ${fmt(rem,1)} oz by weight`:`${fmt(oz/16,2)} lb`;
}
function fluidOz(oz){
  if(oz < 32) return `${fmt(oz,1)} fl oz`;
  if(oz < 128) return `${fmt(oz,1)} fl oz (${fmt(oz/32,2)} qt)`;
  return `${fmt(oz,1)} fl oz (${fmt(oz/128,2)} gal)`;
}
function cc(){
  const fc=num("fc"),tc=num("tc");
  return fc===null||tc===null?null:Math.max(0,tc-fc);
}
function updateCC(){ const v=cc(); $("cc").textContent=v===null?"—":fmt(v,2); }

function targets(){
  const base=TARGETS[$("sanitizer").value];
  return {...base,hardness:HARDNESS[$("surface").value]};
}
function updateTargets(){
  const t=targets();
  const chips=[
    `TA ${t.ta[0]}–${t.ta[1]} ppm`,
    `pH ${t.ph[0]}–${t.ph[1]}`,
    `Hardness ${t.hardness[0]}–${t.hardness[1]} ppm`,
    `CYA ${t.cya[0]}–${t.cya[1]} ppm`,
    `FC ${t.fc[0]}–${t.fc[1]} ppm`,
    `CC ≤ 0.5 ppm`,
    `Iron ≤ 0.2 ppm`,
    `Copper ≤ 0.2 ppm`,
    `Phosphates: action > 500 ppb`
  ];
  $("targetSummary").innerHTML=chips.map(x=>`<span class="target-chip">${x}</span>`).join("");
}
function status(v,r){
  if(v===null)return["unknown","Not tested"];
  if(v>=r[0]&&v<=r[1])return["ok","In range"];
  return["adjust",v<r[0]?"Low":"High"];
}
function item(i,title,product,cls,label,body,dose="",note=""){
  return `<article class="plan-item">
    <div class="plan-order">${i}</div>
    <div>
      <h3>${title}</h3>
      ${product?`<span class="product-name">${product}</span>`:""}
      <p>${body}</p>
      ${dose?`<p class="dose">${dose}</p>`:""}
      ${note?`<p class="note">${note}</p>`:""}
    </div>
    <span class="status ${cls}">${label}</span>
  </article>`;
}

function calculate(){
  const gal=num("gallons");
  if(!gal||gal<=0){alert("Enter a valid pool volume.");$("gallons").focus();return;}
  const scale=gal/10000, t=targets(), sanitizer=$("sanitizer").value;
  const v={ta:num("ta"),ph:num("ph"),hardness:num("hardness"),cya:num("cya"),fc:num("fc"),tc:num("tc"),cc:cc(),iron:num("iron"),copper:num("copper"),phosphates:num("phosphates")};
  let out=[], attention=0;

  // 1 TA
  {
    let [cls,label]=status(v.ta,t.ta),body="No result entered.",dose="",note="",product="";
    if(v.ta!==null && v.ta<t.ta[0]){
      attention++; product="Baking soda (sodium bicarbonate)";
      const delta=t.ta[2]-v.ta, oz=24*scale*(delta/10);
      body=`Raise total alkalinity from ${fmt(v.ta,0)} ppm toward ${t.ta[2]} ppm. Baking soda is the correct product for this job.`;
      dose=`Add approximately ${weightOz(oz)} of baking soda total.`;
      note="Dose basis: 1.5 lb per 10,000 gallons raises TA about 10 ppm. For a large correction, split the addition, circulate about 4 hours, and retest.";
    }else if(v.ta!==null && v.ta>t.ta[1]){
      attention++; product="Leslie's Dry Acid";
      const delta=v.ta-t.ta[2], oz=32*scale*(delta/10);
      body=`TA is high at ${fmt(v.ta,0)} ppm. Leslie's Dry Acid lowers both TA and pH. The full mathematical amount below is NOT a single-dose instruction; lower TA in repeated stages while watching pH.`;
      dose=`Theoretical total to reach about ${t.ta[2]} ppm: ${weightOz(oz)} Leslie's Dry Acid, divided across multiple treatments.`;
      note="Label basis: 2 lb per 10,000 gallons lowers TA about 10 ppm. Never let pH crash; retest TA and pH after each staged treatment.";
    }else if(v.ta!==null){
      body=`TA is ${fmt(v.ta,0)} ppm. No alkalinity chemical is needed.`;
    }
    out.push(item(1,"Total alkalinity",product,cls,label,body,dose,note));
  }

  // 2 pH
  {
    let [cls,label]=status(v.ph,t.ph),body="No result entered.",dose="",note="",product="";
    if(v.ph!==null && v.ph<t.ph[0]){
      attention++; product="Soda ash";
      const delta=t.ph[2]-v.ph;
      // conservative planning approximation
      const taFactor=v.ta?Math.min(1.5,Math.max(.75,v.ta/100)):1;
      const oz=6*scale*(delta/.2)*taFactor;
      body=`Raise pH from ${fmt(v.ph,2)} toward ${t.ph[2]} using soda ash. Because pH response depends strongly on alkalinity, treat this as a staged estimate.`;
      dose=`Start with about ${weightOz(oz/2)} soda ash (roughly half of the estimated ${weightOz(oz)} full correction), circulate, then retest.`;
      note="Do not automatically add the remaining half; use the new pH result to decide.";
    }else if(v.ph!==null && v.ph>t.ph[1]){
      attention++; product="Leslie's Dry Acid";
      let oz;
      if(v.ph<=7.8) oz=15*scale;
      else oz=20*scale;
      body=`Lower pH from ${fmt(v.ph,2)} using Leslie's Dry Acid.`;
      dose=`Add ${weightOz(oz)} Leslie's Dry Acid, then circulate for about 4 hours and retest.`;
      note=v.ph>8.0
        ?"Your pH is above the highest 7.8–8.0 label bracket used here. The calculator deliberately gives only one 20 oz/10,000-gallon treatment, then requires a retest instead of extrapolating a huge dose."
        :"Label basis: 15 oz per 10,000 gallons when pH is 7.6–7.8; 20 oz per 10,000 gallons when pH is 7.8–8.0.";
    }else if(v.ph!==null){
      body=`pH is ${fmt(v.ph,2)}. No pH chemical is needed.`;
    }
    out.push(item(2,"pH",product,cls,label,body,dose,note));
  }

  // 3 hardness
  {
    let [cls,label]=status(v.hardness,t.hardness),body="No result entered.",dose="",note="",product="";
    if(v.hardness!==null && v.hardness<t.hardness[0]){
      attention++; product="Leslie's Hardness Plus";
      const delta=t.hardness[2]-v.hardness, oz=20*scale*(delta/10);
      body=`Raise calcium hardness from ${fmt(v.hardness,0)} toward ${t.hardness[2]} ppm.`;
      dose=`Add approximately ${weightOz(oz)} Leslie's Hardness Plus.`;
      note="Label basis: 1.25 lb per 10,000 gallons raises calcium hardness 10 ppm. Do not add Hardness Plus on the same day as baking soda or soda ash.";
    }else if(v.hardness!==null && v.hardness>t.hardness[1]){
      attention++; cls="attention";label="High";
      body=`Hardness is ${fmt(v.hardness,0)} ppm. Do not add Hardness Plus. There is no chemical on your list that removes calcium; partial water replacement is the normal correction.`;
      if(v.hardness>400) note="Also remember that your cal-hypo shock adds calcium, so repeated shocking is less desirable when hardness is already high.";
    }else if(v.hardness!==null){
      body=`Hardness is ${fmt(v.hardness,0)} ppm. No Hardness Plus is needed.`;
    }
    out.push(item(3,"Calcium / total hardness",product,cls,label,body,dose,note));
  }

  // 4 CYA
  {
    let [cls,label]=status(v.cya,t.cya),body="No result entered.",dose="",note="",product="";
    if(v.cya!==null && v.cya<t.cya[0]){
      attention++; product="Leslie's Instant Conditioner Plus";
      const delta=t.cya[2]-v.cya, fl=4*scale*delta;
      body=`Raise CYA from ${fmt(v.cya,0)} toward ${t.cya[2]} ppm.`;
      dose=`Add approximately ${fluidOz(fl)} Leslie's Instant Conditioner Plus.`;
      note="Label basis: 4 fl oz per 10,000 gallons raises CYA by 1 ppm. Shake well and apply with circulation according to the bottle directions.";
    }else if(v.cya!==null && v.cya>t.cya[1]){
      attention++; cls="attention";label="High";
      const frac=Math.max(0,1-t.cya[2]/v.cya);
      body=`CYA is high at ${fmt(v.cya,0)} ppm. Do NOT add Instant Conditioner Plus. Water replacement is the predictable way to lower CYA.`;
      dose=`If replacement water contains essentially no CYA, replacing about ${fmt(frac*100,0)}% of the water would theoretically move CYA toward ${t.cya[2]} ppm.`;
      note=sanitizer==="chlorine"
        ?"Your In The Swim 3-inch trichlor tablets also add CYA as they dissolve. If CYA is already high, continuing heavy tablet use will push it higher."
        :"Your salt system itself does not add CYA.";
    }else if(v.cya!==null){
      body=`CYA is ${fmt(v.cya,0)} ppm. No conditioner is needed.`;
    }
    out.push(item(4,"Cyanuric acid (CYA)",product,cls,label,body,dose,note));
  }

  // 5 FC - routine sanitizer vs urgent correction
  {
    let [cls,label]=status(v.fc,t.fc),body="No result entered.",dose="",note="",product="";
    if(v.fc!==null && v.fc<t.fc[0]){
      attention++;
      if(sanitizer==="chlorine"){
        const tabs=Math.max(1,Math.round(gal/5000));
        if(v.fc<1){
          product='In The Swim Calcium Hypochlorite Pool Shock + 3" tablets';
          const delta=t.fc[2]-v.fc;
          const lb=1.3*scale*(delta/10);
          body=`FC is very low at ${fmt(v.fc,2)} ppm. Tablets are too slow for an immediate correction, so use cal-hypo to restore chlorine now, then use the chlorinator to maintain it.`;
          dose=`Fast correction: about ${weightOz(lb*16)} In The Swim Cal-Hypo Shock to target roughly ${t.fc[2]} ppm FC. Then keep about ${tabs} tablet${tabs===1?"":"s"} worth of weekly feed as a starting point and adjust the chlorinator dial from testing.`;
          note=`In The Swim's tablet guidance is roughly one 3-inch tablet per 5,000 gallons every 5–7 days. Cal-hypo calculation uses about 1.3 lb per 10,000 gallons for a 10 ppm FC rise.`;
        }else{
          product='In The Swim 3" Chlorine Tablets';
          body=`FC is a little low at ${fmt(v.fc,2)} ppm. Use the chlorinator for routine correction rather than trying to calculate tablets as an instant ppm dose.`;
          dose=`Starting maintenance load: approximately ${tabs} tablet${tabs===1?"":"s"} per 5–7 days for ${fmt(gal,0)} gallons, then adjust the feeder setting so FC stays around ${t.fc[2]} ppm.`;
          note="Actual tablet consumption varies with sun, water temperature, bather load, and feeder setting.";
        }
      }else{
        product="Saltwater chlorine generator";
        body=`FC is low at ${fmt(v.fc,2)} ppm. Increase SWG output/runtime. If FC is near zero or you need an immediate recovery, your In The Swim Cal-Hypo Shock can be used as the fast chlorine source.`;
        if(v.fc<1){
          const delta=t.fc[2]-v.fc, lb=1.3*scale*(delta/10);
          dose=`Fast correction estimate: ${weightOz(lb*16)} In The Swim Cal-Hypo Shock to target roughly ${t.fc[2]} ppm FC.`;
        }
      }
    }else if(v.fc!==null && v.fc>t.fc[1]){
      attention++; body=`FC is high at ${fmt(v.fc,2)} ppm. Do not add tablets or shock right now. Reduce/close the feeder or reduce SWG output and allow FC to come down while circulating.`;
    }else if(v.fc!==null){
      if(sanitizer==="chlorine"){
        const tabs=Math.max(1,Math.round(gal/5000));
        product='In The Swim 3" Chlorine Tablets';
        body=`FC is ${fmt(v.fc,2)} ppm and is in range. Keep using the chlorinator as the maintenance source.`;
        dose=`A reasonable starting consumption estimate for this pool is about ${tabs} tablet${tabs===1?"":"s"} every 5–7 days, but use your FC test—not the calendar—to set the feeder.`;
      }else{
        product="Saltwater chlorine generator";
        body=`FC is ${fmt(v.fc,2)} ppm and is in range. Keep the SWG output/runtime where it is unless your trend changes.`;
      }
    }
    if(v.cya!==null && v.cya>t.cya[1] && sanitizer==="chlorine"){
      note += (note?" ":"") + "Because CYA is high, minimize trichlor tablet use until CYA is corrected; tablets continuously add stabilizer.";
    }
    out.push(item(5,"Free chlorine",product,cls,label,body,dose,note));
  }

  // 6 CC
  {
    let cls="unknown",label="Need FC + TC",body="Enter both free chlorine and total chlorine to calculate CC.",dose="",note="",product="";
    if(v.cc!==null && v.cc<=0.5){
      cls="ok";label="In range";body=`Combined chlorine is ${fmt(v.cc,2)} ppm. No shock is called for solely because of CC.`;
    }else if(v.cc!==null){
      attention++;cls="attention";label="Shock";product="In The Swim Calcium Hypochlorite Pool Shock";
      const target=10*v.cc, current=v.fc||0, delta=Math.max(0,target-current), lb=1.3*scale*(delta/10);
      body=`CC is ${fmt(v.cc,2)} ppm. This plan uses a breakpoint target of approximately 10 × CC, or ${fmt(target,1)} ppm FC.`;
      dose=delta>0
        ?`To raise FC from ${fmt(current,1)} to about ${fmt(target,1)} ppm, add approximately ${weightOz(lb*16)} In The Swim Cal-Hypo Shock.`
        :"Your measured FC is already at or above the calculated breakpoint target. Retest before adding more shock.";
      note="Keep swimmers out until chlorine returns to the appropriate range and the water is balanced. Never put cal-hypo into a chlorinator containing trichlor tablets.";
      if(v.hardness!==null && v.hardness>t.hardness[1]) note+=" Your hardness is already high; cal-hypo will add additional calcium.";
    }
    out.push(item(6,"Combined chlorine",product,cls,label,body,dose,note));
  }

  // 7 iron
  {
    let cls="unknown",label="Not tested",body="No result entered.",dose="",note="",product="";
    if(v.iron!==null && v.iron<=0.2){cls="ok";label="Acceptable";body=`Iron is ${fmt(v.iron,2)} ppm. No treatment is suggested.`;}
    else if(v.iron!==null){attention++;cls="attention";label="Elevated";body=`Iron is ${fmt(v.iron,2)} ppm. None of the chemicals you listed is an iron sequestrant/removal product, so this calculator will not invent a dose.`;note="Avoid aggressively oxidizing elevated metals without a plan because iron can stain or discolor pool surfaces.";}
    out.push(item(7,"Iron",product,cls,label,body,dose,note));
  }

  // 8 copper
  {
    let cls="unknown",label="Not tested",body="No result entered.",dose="",note="",product="";
    if(v.copper!==null && v.copper<=0.2){cls="ok";label="Acceptable";body=`Copper is ${fmt(v.copper,2)} ppm. No treatment is suggested.`;}
    else if(v.copper!==null){attention++;cls="attention";label="Elevated";body=`Copper is ${fmt(v.copper,2)} ppm. None of the chemicals you listed is a copper sequestrant/removal product, so this calculator will not invent a dose.`;note="Investigate the source, such as copper-based algaecide, heater corrosion, or source water.";}
    out.push(item(8,"Copper",product,cls,label,body,dose,note));
  }

  // 9 phosphates
  {
    let cls="unknown",label="Not tested",body="No result entered.",dose="",note="",product="";
    if(v.phosphates!==null && v.phosphates<=500){
      cls="ok";label="No action";body=`Phosphates are ${fmt(v.phosphates,0)} ppb. This calculator does not recommend NoPHOS at this level.`;
    }else if(v.phosphates!==null){
      attention++;cls="adjust";label="Treat";product="Leslie's NoPHOS";
      const fl=4*(gal/8000);
      body=`Phosphates are elevated at ${fmt(v.phosphates,0)} ppb. Use NoPHOS after the core water balance and sanitizer issues above are handled.`;
      dose=`Add ${fluidOz(fl)} Leslie's NoPHOS to the skimmer for a pool-volume treatment.`;
      note="Leslie's lists a dosage of 4 fl oz per 8,000 gallons. The calculator intentionally does not multiply that dose by phosphate ppm/ppb because Leslie's published dose is volume-based rather than a simple linear ppm-reduction formula.";
    }
    out.push(item(9,"Phosphates",product,cls,label,body,dose,note));
  }

  $("plan").innerHTML=out.join("");
  $("overallStatus").textContent=attention===0
    ?"Everything you tested is within the calculator's selected ranges."
    :`${attention} tested item${attention===1?"":"s"} need attention. Follow the cards from top to bottom and re-test between major corrections.`;
  $("resultsSection").classList.remove("hidden");
  $("resultsSection").scrollIntoView({behavior:"smooth",block:"start"});
  saveProfile();
}

function saveProfile(){
  localStorage.setItem("poolPlannerV2",JSON.stringify({
    gallons:$("gallons").value,sanitizer:$("sanitizer").value,surface:$("surface").value
  }));
}
function loadProfile(){
  try{
    const d=JSON.parse(localStorage.getItem("poolPlannerV2")||"{}");
    if(d.gallons)$("gallons").value=d.gallons;
    if(d.sanitizer)$("sanitizer").value=d.sanitizer;
    if(d.surface)$("surface").value=d.surface;
  }catch{}
}
function clearTests(){
  ["ta","ph","hardness","cya","fc","tc","iron","copper","phosphates"].forEach(id=>$(id).value="");
  updateCC();$("resultsSection").classList.add("hidden");
}
["fc","tc"].forEach(id=>$(id).addEventListener("input",updateCC));
["sanitizer","surface"].forEach(id=>$(id).addEventListener("change",()=>{updateTargets();saveProfile();}));
$("gallons").addEventListener("change",saveProfile);
$("calculateBtn").addEventListener("click",calculate);
$("clearBtn").addEventListener("click",clearTests);

loadProfile(); updateCC(); updateTargets();
