// Dates are calendar labels. UTC arithmetic avoids 23/25-hour daylight-saving days.
const logs=new Map();
const asDay=d=>d.toISOString().slice(0,10);
function today(){
 const d=new Date();
 return asDay(new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())));
}
function rangeFor(day,period){
 const d=new Date(day+"T00:00:00Z"),y=d.getUTCFullYear(),m=d.getUTCMonth();
 let start=d.getTime(),days=1;
 if(period==="week"){start-=(d.getUTCDay()+6)%7*86400000;days=7}
 if(period==="month"){start=Date.UTC(y,m,1);days=new Date(Date.UTC(y,m+1,0)).getUTCDate()}
 if(period==="year"){start=Date.UTC(y,0,1);days=(Date.UTC(y+1,0,1)-start)/86400000}
 return {first:asDay(new Date(start)),last:asDay(new Date(start+(days-1)*86400000)),days};
}
function calculatePeriod(day,period,logged){
 const range=rangeFor(day,period);
 const entries=[...logs].filter(([date])=>date>=range.first&&date<=range.last);
 const quantities=new Map();
 if(logged){
  for(const [,list] of entries)for(const [id,n] of list)quantities.set(id,(quantities.get(id)||0)+n);
 }else for(const [id,n] of products)quantities.set(id,n*range.days);
 const label=logged?"Logged":"Projected";
 const caption=label+" · "+range.first+(range.days>1?" – "+range.last:"")+" · "+
 (logged?entries.length+" of "+range.days+" days recorded":range.days+" days at the current daily quantity");
 return {caption,totals:review(quantities,logged?" logged":" projected").totals};
}
function selectedPeriod(){
 return calculatePeriod($("date").value||today(),$("period").value||"day",$("basis").value==="logged");
}
function showPeriod(){
 const day=$("date").value||today(),actual=$("basis").value==="logged";
 const {caption,totals}=selectedPeriod();
 $("range").textContent=caption;
 $("stats").replaceChildren();
 if(!totals.length)$("stats").append(element("p",actual?"No entries in this period. Unrecorded days are unknown.":"Add products to calculate a projection."));
 for(const t of totals){
  const row=element("div","","row");
  row.append(element("strong",t.label),element("div",t.sources));
  $("stats").append(row);
 }
 const stored=logs.get(day);
 $("saved").textContent=stored?"Recorded for "+day+" · "+review(stored).items.map(x=>x[1]).join(" / "):"No entry saved for "+day+".";
 $("log").disabled=!products.size||day>today()||!$("date").value;
 $("log").textContent=stored?"Replace this date’s entry":"Log list for selected day";
 $("erase").disabled=!stored;
}
function setupDates(){
 $("date").value=today();
 for(const id of ["date","basis","period"])$(id).onchange=showPeriod;
 $("log").onclick = () => {

  const day = $("date").value;

  if (!day || day > today() || !products.size) {
    return;
  }

  if (
    logs.has(day) &&
    !confirm("Replace the previously logged list for " + day + "?")
  ) {
    return;
  }

  logs.set(day, new Map(products));

  if (!record.live) {

    const success = saveHistory();

    console.log(
      success
        ? "History saved successfully."
        : "History save failed."
    );

  }

  $("basis").value = "logged";

  showPeriod();

 };
 $("erase").onclick=()=>{
  const day=$("date").value;
  if (
  logs.has(day) &&
  confirm(
    "Delete the supplement entry for " +
    day +
    "?"
  )
) {

  logs.delete(day);

  if (!record.live) {

    const success = saveHistory();

    $("history-status").textContent = success
      ? "Entry deleted."
      : "Deletion was not saved to this device.";

  }

}
  showPeriod();
 };
}
