/* Meals live in meals.js (loaded first). */
const $ = s => document.querySelector(s);
const money = p => p==="$$$"?"$25+":p==="$$"?"$15–$25":"Under $15";
const PAGE = 18;
let mood="All", deferredPrompt=null, mealLimit=PAGE, recipeLimit=PAGE, lastSurprise=null;
let saved=JSON.parse(localStorage.getItem("craveSaved")||"[]");

const TILES=["linear-gradient(135deg,#d96e35,#8a3a14)","linear-gradient(135deg,#5f7654,#2f4228)","linear-gradient(135deg,#b94f22,#4a1f0c)","linear-gradient(135deg,#7a6a58,#2a211a)","linear-gradient(135deg,#c98a3a,#6b4310)","linear-gradient(135deg,#8a5a44,#33201a)","linear-gradient(135deg,#6b8a6a,#27402f)","linear-gradient(135deg,#a8583a,#3b1b12)"];
function tile(cuisine){let h=0;for(const c of cuisine)h=(h*31+c.charCodeAt(0))>>>0;return TILES[h%TILES.length]}
function photoStyle(m){return m.image?`background-image:url('${m.image}')`:`background:${tile(m.cuisine)}`}
function photoLabel(m){return m.image?"":`<span class="photo-cuisine">${escapeHTML(m.cuisine)}</span>`}

function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function isSaved(id){return saved.includes(id)}
function persist(){localStorage.setItem("craveSaved",JSON.stringify(saved));$("#savedCount").textContent=saved.length}
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}

/* ---------- automatic photos ----------
   Meals without an image get a photo from Wikipedia/Wikimedia Commons, looked up the first time the card scrolls into view
   and remembered on this device. Set "wiki" in meals.js to point a meal at a different article title, or "-" to skip the lookup. */
const PHOTO_KEY="cravePhotos-v1";
let photoCache={};try{photoCache=JSON.parse(localStorage.getItem(PHOTO_KEY)||"{}")}catch(e){}
const inflight={};
function photoAttr(m){return m.image?"":` data-pid="${m.id}"`}
async function wikiThumb(title){
  const r=await fetch("https://en.wikipedia.org/api/rest_v1/page/summary/"+encodeURIComponent(title.replace(/ /g,"_")));
  if(r.status===404)return "";
  if(!r.ok)throw new Error("HTTP "+r.status);
  const j=await r.json();
  if(j.type!=="standard")return "";
  return (j.thumbnail&&j.thumbnail.source)||"";
}
function findPhoto(m){
  if(m.image)return Promise.resolve(m.image);
  if(m.wiki==="-")return Promise.resolve("");
  if(m.id in photoCache)return Promise.resolve(photoCache[m.id]);
  if(!inflight[m.id])inflight[m.id]=wikiThumb(m.wiki||m.name).then(url=>{
    photoCache[m.id]=url;try{localStorage.setItem(PHOTO_KEY,JSON.stringify(photoCache))}catch(e){}return url;
  }).catch(()=>"").finally(()=>{delete inflight[m.id]});
  return inflight[m.id];
}
async function applyPhoto(el){
  const m=meals.find(x=>x.id===el.dataset.pid);if(!m)return;
  const url=await findPhoto(m);if(!url)return;
  const img=new Image();
  img.onload=()=>{el.style.background=`linear-gradient(0deg,#17130f66,transparent 45%),url('${url}') center/cover`;const l=el.querySelector(".photo-cuisine");if(l)l.remove()};
  img.src=url;
}
const photoObserver="IntersectionObserver" in window?new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){photoObserver.unobserve(e.target);applyPhoto(e.target)}}),{rootMargin:"250px"}):null;
function hydratePhotos(root){(root||document).querySelectorAll("[data-pid]:not([data-seen])").forEach(el=>{el.dataset.seen="1";photoObserver?photoObserver.observe(el):applyPhoto(el)})}

function card(m){return `<article class="meal-card"><div class="card-photo" style="${photoStyle(m)}"${photoAttr(m)}><span class="price-tag">${m.price} · ${money(m.price)}</span>${photoLabel(m)}</div><div class="card-body"><div class="card-top"><h3>${escapeHTML(m.name)}</h3><button class="save-btn" data-save="${m.id}" aria-label="Save ${escapeHTML(m.name)}">${isSaved(m.id)?"♥":"♡"}</button></div><div class="card-meta">${escapeHTML(m.cuisine)} · ${m.meal} · ${m.time} min · ${m.cal} cal</div><div class="card-desc">${escapeHTML(m.desc)}</div><div class="card-bottom"><button class="text-btn" data-detail="${m.id}">Explore meal →</button><span class="tiny muted">${m.protein}g protein</span></div></div></article>`}

function discoverList(){
  const meal=$("#mealFilter").value,budget=$("#budgetFilter").value,diet=$("#dietFilter").value,cuisine=$("#cuisineFilter").value;
  return meals.filter(m=>(mood==="All"||m.tags.includes(mood))&&(meal==="All"||m.meal===meal)&&(budget==="All"||m.price===budget)&&(diet==="All"||m.tags.includes(diet))&&(cuisine==="All"||m.cuisine===cuisine));
}
function renderMeals(){
  const list=discoverList();
  $("#mealGrid").innerHTML=list.length?list.slice(0,mealLimit).map(card).join(""):'<p class="muted">No matches yet. Try changing a filter.</p>';
  $("#resultCount").textContent=`${list.length} delicious ideas`;
  $("#moreMeals").hidden=list.length<=mealLimit;
  hydratePhotos();
}
function renderRecipes(){
  const q=$("#recipeSearch").value.toLowerCase(),goal=$("#recipeGoal").value;
  const list=meals.filter(m=>(!q||`${m.name} ${m.cuisine} ${m.desc} ${m.ingredients.join(" ")}`.toLowerCase().includes(q))&&(goal==="All"||m.tags.includes(goal)));
  $("#recipeGrid").innerHTML=list.length?list.slice(0,recipeLimit).map(card).join(""):'<p class="muted">No recipes match that search.</p>';
  $("#moreRecipes").hidden=list.length<=recipeLimit;
  hydratePhotos();
}
function renderSaved(){const list=meals.filter(m=>isSaved(m.id));$("#savedGrid").innerHTML=list.length?list.map(card).join(""):'<div class="status-note">Nothing saved just yet. Tap the heart on a meal to keep it here.</div>'}
function renderAll(){persist();renderMeals();renderRecipes();renderSaved();hydratePhotos()}

function openDetail(id,surprise){
  const m=meals.find(x=>x.id===id);if(!m)return;
  const extra=[m.fiber!=null?`<span>🌾 ${m.fiber}g fiber</span>`:"",m.sodium!=null?`<span>🧂 ${m.sodium}mg sodium</span>`:""].join("");
  $("#detailContent").innerHTML=`<div class="detail-inner"><div class="detail-hero" style="${photoStyle(m)}"${photoAttr(m)}>${photoLabel(m)}</div><p class="eyebrow">${escapeHTML(m.cuisine.toUpperCase())} · ${m.meal.toUpperCase()}</p><h2>${escapeHTML(m.name)}</h2><p class="muted">${escapeHTML(m.desc)}</p><div class="nutrition"><span>🔥 ${m.cal} kcal</span><span>💪 ${m.protein}g protein</span><span>🍞 ${m.carbs}g carbs</span><span>🥑 ${m.fat}g fat</span>${extra}<span>⏱ ${m.time} min</span></div><h3>Ingredients</h3><ul class="ingredients">${m.ingredients.map(x=>`<li>${escapeHTML(x)}</li>`).join("")}</ul>${m.qty?'<p class="tiny muted">Quantities serve 2.</p>':""}<h3>How to make it</h3><ol class="steps">${m.steps.map(x=>`<li>${escapeHTML(x)}</li>`).join("")}</ol><p class="tiny muted">Nutrition is an estimate per serving and varies by ingredients and portions.</p><div class="detail-actions">${surprise?'<button class="secondary-btn" data-again>↻ Spin again</button>':""}<button class="secondary-btn" data-nearby="${escapeHTML(m.cuisine)}">◎ Find ${escapeHTML(m.cuisine)} nearby</button></div><button class="primary-btn full" data-save="${m.id}" data-surprise="${surprise?1:0}">${isSaved(m.id)?"♥ Saved — remove favorite":"♡ Save this meal"}</button></div>`;
  $("#detailDialog").showModal();
  hydratePhotos($("#detailDialog"));
}
function toggleSave(id){saved=isSaved(id)?saved.filter(x=>x!==id):[...saved,id];renderAll();toast(isSaved(id)?"Added to your cravings":"Removed from saved")}

function switchView(name){
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.view===name));
  document.querySelectorAll(".view").forEach(x=>x.classList.remove("active-view"));
  $("#"+name+"View").classList.add("active-view");
}
function surprise(){
  let pool=discoverList();if(!pool.length){pool=meals;toast("No match for those filters, so here's any meal")}
  let pick=pool[Math.floor(Math.random()*pool.length)];
  if(pool.length>1)while(pick.id===lastSurprise)pick=pool[Math.floor(Math.random()*pool.length)];
  lastSurprise=pick.id;openDetail(pick.id,true);
}

document.addEventListener("click",e=>{
  const s=e.target.closest("[data-save]");
  if(s){toggleSave(s.dataset.save);if($("#detailDialog").open)openDetail(s.dataset.save,s.dataset.surprise==="1")}
  const d=e.target.closest("[data-detail]");if(d)openDetail(d.dataset.detail);
  if(e.target.closest("[data-again]"))surprise();
  const n=e.target.closest("[data-nearby]");
  if(n){const c=n.dataset.nearby;$("#detailDialog").close();if([...$("#placeCuisine").options].some(o=>o.value===c))$("#placeCuisine").value=c;switchView("restaurants");window.scrollTo({top:0,behavior:"smooth"})}
  if(e.target.matches("[data-close]"))e.target.closest("dialog").close();
});
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));

/* filters */
[...new Set(meals.map(m=>m.cuisine))].sort().forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;$("#cuisineFilter").appendChild(o)});
$("#moodFilters").addEventListener("click",e=>{const b=e.target.closest("[data-mood]");if(!b)return;mood=b.dataset.mood;document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("selected",x===b));mealLimit=PAGE;renderMeals()});
["mealFilter","budgetFilter","dietFilter","cuisineFilter"].forEach(id=>$("#"+id).addEventListener("change",()=>{mealLimit=PAGE;renderMeals()}));
$("#recipeSearch").addEventListener("input",()=>{recipeLimit=PAGE;renderRecipes()});
$("#recipeGoal").addEventListener("change",()=>{recipeLimit=PAGE;renderRecipes()});
$("#moreMeals").addEventListener("click",()=>{mealLimit+=PAGE;renderMeals()});
$("#moreRecipes").addEventListener("click",()=>{recipeLimit+=PAGE;renderRecipes()});
$("#surpriseBtn").addEventListener("click",surprise);
$("#profileBtn").addEventListener("click",()=>$("#accountDialog").showModal());

/* ---------- nearby restaurants: OpenStreetMap, straight from the browser (no API key, no server function) ---------- */
const OSM={"American":"american|burger|steak_house|bbq|sandwich|chicken","Breakfast":"breakfast|brunch|pancake|diner|bakery","British":"british|fish_and_chips|pub|english","Brazilian":"brazilian|latin_american|churrascaria","Caribbean":"caribbean|jamaican|cuban","Chinese":"chinese|dim_sum|noodle","Ethiopian":"ethiopian|african","Filipino":"filipino|asian","French":"french|crepe|bistro","German":"german|bavarian|schnitzel","Greek":"greek|gyro|souvlaki","Hawaiian":"hawaiian|poke|polynesian","Indian":"indian|curry","Indonesian":"indonesian|malaysian|asian","Italian":"italian|pizza|pasta","Japanese":"japanese|sushi|ramen|noodle","Korean":"korean","Latin American":"latin_american|peruvian|brazilian|argentinian|colombian|venezuelan","Mediterranean":"mediterranean|greek|turkish|lebanese","Mexican":"mexican|tex-mex|taco|burrito","Middle Eastern":"middle_eastern|lebanese|falafel|kebab|shawarma|arab","Moroccan":"moroccan|north_african|african","Polish":"polish|eastern_european|european","Southern":"southern|soul_food|cajun|bbq|american","Spanish":"spanish|tapas","Tex-Mex":"tex-mex|mexican|nachos|burrito","Thai":"thai","Turkish":"turkish|kebab|doner","Vietnamese":"vietnamese|pho","West African":"african|nigerian|west_african|ghanaian"};
const HEALTHY_RX="salad|vegetarian|vegan|juice|sushi|poke|mediterranean|greek|healthy|bowl";
Object.keys(OSM).forEach(c=>{const o=document.createElement("option");o.value=c;o.textContent=c;$("#placeCuisine").appendChild(o)});

function setStatus(text,linkText,href){const st=$("#restaurantStatus");st.textContent=text;if(href){st.append(" ");const a=document.createElement("a");a.textContent=linkText;a.href=href;a.target="_blank";a.rel="noopener";a.style.color="var(--orange-dark)";a.style.fontWeight="700";st.appendChild(a)}}
function mapsSearchLink(){const cu=$("#placeCuisine").value,g=$("#placeGoal").value;return "https://www.google.com/maps/search/"+encodeURIComponent([g==="Healthy"?"healthy":g==="Cheap"?"cheap":"",cu!=="All"?cu:"","restaurants near me"].filter(Boolean).join(" "))}

const ENDPOINTS=["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter","https://overpass.private.coffee/api/interpreter"];
async function overpass(query){
  let last;
  for(const ep of ENDPOINTS){
    try{
      const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),20000);
      const r=await fetch(ep,{method:"POST",body:"data="+encodeURIComponent(query),headers:{"Content-Type":"application/x-www-form-urlencoded"},signal:ctl.signal});
      clearTimeout(to);if(!r.ok)throw new Error("HTTP "+r.status);return await r.json();
    }catch(e){last=e}
  }
  throw last||new Error("No server responded");
}
function miles(a,b,c,d){const R=3958.8,t=x=>x*Math.PI/180,dl=t(c-a),dn=t(d-b),h=Math.sin(dl/2)**2+Math.cos(t(a))*Math.cos(t(c))*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function buildQuery(lat,lon,useCuisine){
  const cu=$("#placeCuisine").value,goal=$("#placeGoal").value,r=$("#placeRadius").value;
  const amen=goal==="Cheap"?"fast_food|food_court|cafe":"restaurant|fast_food|cafe";
  let rx="";if(useCuisine){if(cu!=="All")rx=OSM[cu];else if(goal==="Healthy")rx=HEALTHY_RX}
  let f=`["amenity"~"^(${amen})$"]["name"]`;if(rx)f+=`["cuisine"~"${rx}",i]`;
  return{q:`[out:json][timeout:25];nwr${f}(around:${r},${lat},${lon});out center 120;`,filtered:!!rx};
}
function showRestaurants(items,note){
  const grid=$("#restaurantGrid");
  if(!items.length){grid.innerHTML="";setStatus("No restaurants found in that area. Try a bigger distance, a different cuisine, or","search in Google Maps ↗",mapsSearchLink());return}
  setStatus(`${note}Found ${items.length} nearby places, closest first.`,"Open this search in Google Maps ↗",mapsSearchLink());
  grid.innerHTML=items.map(p=>`<article class="restaurant-card"><p class="eyebrow">${escapeHTML(p.type)}</p><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML([p.cuisine,p.dist.toFixed(1)+" mi",p.address].filter(Boolean).join(" · "))}</p><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}">Directions ↗</a></article>`).join("");
}
async function searchOverpass(lat,lon){
  setStatus("Looking for delicious places nearby…");$("#restaurantGrid").innerHTML="";
  try{
    const first=buildQuery(lat,lon,true);let data=await overpass(first.q),note="";
    if(!data.elements.length&&first.filtered){data=await overpass(buildQuery(lat,lon,false).q);note="No exact cuisine match in that distance, so these are all nearby places. "}
    const TYPE={restaurant:"RESTAURANT",fast_food:"FAST FOOD",cafe:"CAFE",food_court:"FOOD COURT"};
    const seen=new Set();
    const items=data.elements.map(e=>{const la=e.lat??(e.center&&e.center.lat),lo=e.lon??(e.center&&e.center.lon);if(la==null||!e.tags||!e.tags.name)return null;
      return{name:e.tags.name,type:TYPE[e.tags.amenity]||"FOOD & DRINK",cuisine:(e.tags.cuisine||"").replace(/[_;]/g," ").replace(/\b\w/g,c=>c.toUpperCase()),address:[e.tags["addr:housenumber"],e.tags["addr:street"]].filter(Boolean).join(" "),lat:la,lon:lo,dist:miles(lat,lon,la,lo)}}).filter(Boolean).sort((a,b)=>a.dist-b.dist).filter(p=>{const k=p.name+p.address;if(seen.has(k))return false;seen.add(k);return true}).slice(0,24);
    showRestaurants(items,note);
  }catch(err){
    console.error("Crave restaurant search failed:",err);
    setStatus("The restaurant data service didn't respond. Wait a moment and try again, or","search in Google Maps ↗",mapsSearchLink());
  }
}
function geocode(q){return fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`).then(r=>{if(!r.ok)throw new Error("Location search failed");return r.json()})}
$("#locateBtn").addEventListener("click",()=>{if(!navigator.geolocation){toast("Location isn't supported by this browser");return}setStatus("Requesting your location…");navigator.geolocation.getCurrentPosition(p=>searchOverpass(p.coords.latitude,p.coords.longitude),()=>setStatus("Location permission wasn't available. Enter a city or ZIP code instead."),{enableHighAccuracy:false,timeout:10000})});
async function searchPlace(){const q=$("#locationInput").value.trim();if(!q){toast("Enter a city or ZIP code first");return}setStatus("Finding that location…");try{const results=await geocode(q);if(!results.length)throw new Error("No location");await searchOverpass(Number(results[0].lat),Number(results[0].lon))}catch(e){setStatus("Couldn't find that location. Check the spelling and try again.")}}
$("#searchPlacesBtn").addEventListener("click",searchPlace);
$("#locationInput").addEventListener("keydown",e=>{if(e.key==="Enter")searchPlace()});

/* install + offline */
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("#installBtn").hidden=false});
$("#installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("#installBtn").hidden=true});
renderAll();
window.__craveReady=true;
