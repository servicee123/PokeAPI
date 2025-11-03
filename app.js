/* =====================
   Modern Pokédex Final JS
===================== */

const API = "https://pokeapi.co/api/v2";
const GRID = document.getElementById("pokemonGrid");
const LOADING = document.getElementById("loading");
const SEARCH = document.getElementById("searchInput");
const TYPE_CHIPS = document.getElementById("typeChips");
const THEME_SWITCH = document.getElementById("themeSwitch");

const MODAL = document.getElementById("modal");
const MODAL_CLOSE = document.getElementById("modalClose");

// Modal elements
const MODAL_SPRITE = document.getElementById("modalSprite");
const MODAL_NAME = document.getElementById("modalName");
const MODAL_ID = document.getElementById("modalId");
const MODAL_TYPES = document.getElementById("modalTypes");
const MODAL_MOVES = document.getElementById("modalMoves");
const MODAL_EVO = document.getElementById("modalEvo");

let offset = 0;
let master = [];
let selectedTypes = new Set();
let loading = false;
const LIMIT = 48;

// type labels
const TYPES = ["normal","fire","water","electric","grass","ice","fighting","poison","ground","flying","psychic","bug","rock","ghost","dragon","dark","steel","fairy"];
const TYPE_EMOJI = {normal:"◻️",fire:"🔥",water:"💧",electric:"⚡",grass:"🍃",ice:"❄️",fighting:"🥊",poison:"☠️",ground:"🟫",flying:"🕊️",psychic:"🔮",bug:"🐛",rock:"🪨",ghost:"👻",dragon:"🐉",dark:"🌑",steel:"⚙️",fairy:"✨"};

// build filter chips
TYPES.forEach(t=>{
  const chip = document.createElement("button");
  chip.className = "chip";
  chip.innerHTML = `${TYPE_EMOJI[t]} ${t}`;
  chip.onclick = ()=>{
    if(selectedTypes.has(t)){ selectedTypes.delete(t); chip.classList.remove("active"); }
    else { selectedTypes.add(t); chip.classList.add("active"); }
    render();
  };
  TYPE_CHIPS.appendChild(chip);
});

// theme switch
THEME_SWITCH.addEventListener("change",()=> {
  if (THEME_SWITCH.checked) document.documentElement.setAttribute("data-theme","dark");
  else document.documentElement.removeAttribute("data-theme");
});

// debounce
function debounce(fn,delay=200){
  let t;
  return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),delay); };
}

// fetch pokemon batch
async function fetchBatch(){
  if(loading) return; loading = true;
  LOADING.style.display = "block";

  try {
    const list = await (await fetch(`${API}/pokemon?offset=${offset}&limit=${LIMIT}`)).json();
    offset += LIMIT;

    const details = await Promise.all(list.results.map(async p=>{
      const d = await fetch(p.url).then(r=>r.json());
      return {
        id: d.id,
        name: d.name,
        img: d.sprites.other["official-artwork"].front_default,
        sprite: d.sprites.front_default,
        types: d.types.map(t=>t.type.name),
        stats: d.stats.map(s=>({name:s.stat.name, base:s.base_stat})),
        height: d.height,
        weight: d.weight,
        moves: d.moves.map(m=>m.move.name),
        speciesUrl: d.species.url
      };
    }));

    master.push(...details);
    render();
  } catch(e){ console.log(e); }

  loading = false;
  LOADING.style.display = "none";
}

// filter + search
function filterList(){
  const q = SEARCH.value.toLowerCase();
  let list = master.filter(p=>p.name.includes(q));
  const filters = Array.from(selectedTypes);

  if(filters.length){
    list = list.filter(p=>{
      const same = filters.filter(f=>p.types.includes(f)).length;
      return filters.length >= 2 ? same===filters.length : same>0;
    });
  }
  return list;
}

// render grid
function render(){
  const list = filterList();
  GRID.innerHTML = "";

  list.forEach(p=>{
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <img src="${p.img}">
      <div class="poke-id">#${String(p.id).padStart(3,"0")}</div>
      <div class="poke-name">${p.name}</div>
      <div class="type-row">${p.types.map(t=>`<span class="chip">${TYPE_EMOJI[t]} ${t}</span>`).join("")}</div>
    `;
    card.onclick = ()=>openModal(p);
    GRID.appendChild(card);
  });
}

// close modal
MODAL_CLOSE.onclick = ()=>MODAL.setAttribute("aria-hidden","true");
MODAL.onclick = e=>{ if(e.target===MODAL) MODAL.setAttribute("aria-hidden","true") };

// draw stats chart
let chartInstance = null;
function drawStats(p){
  const ctx = document.getElementById("statsChart").getContext("2d");
  if(chartInstance) chartInstance.destroy();

  chartInstance = new Chart(ctx,{
    type:"radar",
    data:{
      labels: p.stats.map(s=>s.name),
      datasets:[{
        data: p.stats.map(s=>s.base),
        borderWidth:2,
        pointRadius:3,
        backgroundColor:"rgba(80,150,255,.25)",
        borderColor:"#4f8cff"
      }]
    },
    options:{
      responsive:true,
      maintainAspectRatio:false,
      plugins:{ legend:{display:false}},
      scales:{ r:{min:0,max:150,ticks:{display:false}}}
    }
  });
}

// modal open
async function openModal(p){
  MODAL.setAttribute("aria-hidden","false");

  // set base info
  MODAL_SPRITE.src = p.img;
  MODAL_ID.textContent = `#${String(p.id).padStart(3,"0")}`;
  MODAL_NAME.textContent = p.name;
  MODAL_TYPES.innerHTML = p.types.map(t=>`<span class="chip">${TYPE_EMOJI[t]} ${t}</span>`).join("");
  MODAL_MOVES.innerHTML = `<div style="opacity:.6;font-size:12px">loading...</div>`;
  MODAL_EVO.innerHTML = `<div style="opacity:.6;font-size:12px">loading...</div>`;

  try {
    const species = await fetch(p.speciesUrl).then(r=>r.json());
    const evo = await fetch(species.evolution_chain.url).then(r=>r.json());

    let names = [];
    let cur = evo.chain;
    while(cur){ names.push(cur.species.name); cur = cur.evolves_to[0]; }

    const evoData = await Promise.all(names.map(n=>fetch(`${API}/pokemon/${n}`).then(r=>r.json())));

    MODAL_MOVES.innerHTML =
      p.moves.slice(0,20).map(m=>`<span class="chip">${m}</span>`).join("");

    MODAL_EVO.innerHTML =
      evoData.map(e=>`
        <div style="text-align:center;">
          <img src="${e.sprites.front_default}" width="55" height="55">
          <div style="font-size:11px;text-transform:capitalize">${e.name}</div>
        </div>`).join("");

    drawStats(p);

    document.getElementById("playCry").onclick = ()=>playCry(p.name);

  } catch(err){
    console.log(err);
  }
}

// cry sound
function playCry(name){
  new Audio(`https://play.pokemonshowdown.com/audio/cries/${name}.mp3`).play();
}

// events
SEARCH.addEventListener("input", debounce(render,200));
window.addEventListener("scroll", debounce(()=> {
  if(window.innerHeight + window.scrollY >= document.body.offsetHeight - 800){
    fetchBatch();
  }
},200));

// init
fetchBatch();
fetchBatch();
