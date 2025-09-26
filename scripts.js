const TMDB = {
  BASE: 'https://api.themoviedb.org/3',
  IMG:  'https://image.tmdb.org/t/p/',
  BEARER: ' eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJlNGI5MDMyNzIyN2M4OGRhYWMxNGMwYmQwYzFmOTNjZCIsIm5iZiI6MTc1ODY0ODMyMS43NDg5OTk4LCJzdWIiOiI2OGQyZDgwMTJhNWU3YzBhNDVjZWNmZWUiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.aylEitwtAH0w4XRk8izJNNkF_bet8sxiC9iI-zSdHbU',
  LANG: 'fr-FR',
  REGION: 'FR'
};

// Helpers
const $ = s => document.querySelector(s);
const cache = new Map();
async function apiGet(path, params = {}) {
  const url = new URL(TMDB.BASE + path);
  Object.entries(params).forEach(([k,v]) => url.searchParams.set(k, v));
  const key = url.toString();
  if (cache.has(key)) return cache.get(key);
  const res = await fetch(key, { headers: { Authorization: `Bearer ${TMDB.BEARER}` } });
  if (!res.ok) throw new Error('TMDB ' + res.status);
  const data = await res.json(); cache.set(key, data); return data;
}
const poster = p => p ? TMDB.IMG + 'w342' + p : 'https://via.placeholder.com/342x513?text=No+Image';
const back   = p => p ? TMDB.IMG + 'w1280' + p : '';

// Cartes
function card(movie){
  const el = document.createElement('article');
  el.className = 'card';
  el.dataset.id = movie.id;
  el.innerHTML = `
    <img loading="lazy" src="${poster(movie.poster_path)}" alt="${(movie.title||movie.name||'Affiche').replace(/"/g,'&quot;')}">
    <div class="card__meta">
      <h3 class="card__title">${movie.title || movie.name || 'Sans titre'}</h3>
      <p class="card__sub">${(movie.release_date||movie.first_air_date||'').slice(0,4)||'—'} • Film</p>
    </div>`;
  return el;
}
function renderRow(id, list){
  const row = document.getElementById(id);
  row.innerHTML = '';
  const frag = document.createDocumentFragment();
  list.forEach(m => frag.appendChild(card(m)));
  row.appendChild(frag);
}
function bindArrows(){
  document.querySelectorAll('.arrow').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const id = btn.dataset.target;
      const scroller = document.getElementById(id);
      const delta = scroller.clientWidth * (btn.classList.contains('arrow--r')? 1 : -1);
      scroller.scrollBy({ left: delta, behavior: 'smooth' });
    });
  });
}

// Modal trailer
const modal = $('#modal'), iframe = $('#player'), closeBtn = $('#closeModal');
closeBtn.addEventListener('click', ()=>{ iframe.src=''; modal.classList.remove('open'); });
document.addEventListener('click', (e)=>{
  const c = e.target.closest('.card');
  if (c) openTrailer(c.dataset.id);
});
async function openTrailer(movieId){
  try{
    const vids = await apiGet(`/movie/${movieId}/videos`, { language: TMDB.LANG });
    const v = (vids.results||[]).find(x=>x.site==='YouTube' && (x.type==='Trailer'||x.type==='Teaser'));
    if(!v){ alert('Pas de bande-annonce trouvée.'); return; }
    iframe.src = `https://www.youtube.com/embed/${v.key}?autoplay=1&rel=0`;
    modal.classList.add('open');
  }catch(e){ console.error(e); alert('Erreur bande-annonce.'); }
}

// Hero
async function loadHero(){
  const {results=[]} = await apiGet('/trending/movie/day',{ language: TMDB.LANG });
  const movie = results[0] || results[Math.floor(Math.random()*results.length)] || {};
  $('#heroBg').style.backgroundImage = `url('${back(movie.backdrop_path)}')`;
  $('#heroTitle').textContent = movie.title || 'Films et séries sans limites.';
  $('#heroOverview').textContent = movie.overview || 'Découvre les meilleurs contenus.';
  $('#btnPlay').onclick = ()=> openTrailer(movie.id);
  $('#btnMore').onclick = ()=> window.open(`https://www.themoviedb.org/movie/${movie.id}`, '_blank');

  try{
    const {genres=[]} = await apiGet('/genre/movie/list',{ language: TMDB.LANG });
    const chips = $('#heroChips'); chips.innerHTML = '';
    genres.sort(()=>.5-Math.random()).slice(0,3).forEach(g=>{
      const span = document.createElement('span'); span.className='chip'; span.textContent = g.name; chips.appendChild(span);
    });
  }catch{}
}

// Rows
async function loadRows(){
  const t = await apiGet('/trending/movie/day',{ language: TMDB.LANG });
  renderRow('row-trend', (t.results||[]).slice(0,18));

  const p = await apiGet('/movie/popular',{ language: TMDB.LANG, region: TMDB.REGION });
  renderRow('row-popular', (p.results||[]).slice(0,18));

  const o = await apiGet('/movie/top_rated',{ language: TMDB.LANG, region: TMDB.REGION });
  renderRow('row-top', (o.results||[]).slice(0,18));

  const a = await apiGet('/discover/movie',{ with_genres:'28', language: TMDB.LANG, region: TMDB.REGION, sort_by:'popularity.desc'});
  renderRow('row-action', (a.results||[]).slice(0,18));

  const an = await apiGet('/discover/movie',{ with_genres:'16', language: TMDB.LANG, region: TMDB.REGION, sort_by:'popularity.desc'});
  renderRow('row-anim', (an.results||[]).slice(0,18));

  bindArrows();
}

// Recherche
const debounce = (fn,d=350)=>{ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),d); }; };
$('#searchInput').addEventListener('input', debounce(async (e)=>{
  const q = e.target.value.trim();
  if(q.length<2){ loadRows(); return; }
  const r = await apiGet('/search/movie',{ query:q, language: TMDB.LANG, include_adult:'false' });
  renderRow('row-trend', (r.results||[]).slice(0,24));
}, 350));

// Start
(async ()=>{
  if(!TMDB.BEARER || TMDB.BEARER.includes('PASTE_YOUR_BEARER_TOKEN')) {
    alert('Colle ton Bearer TMDB dans scripts.js (const TMDB.BEARER).');
    return;
  }
  try{
    await apiGet('/configuration'); // ping
    await loadHero();
    await loadRows();
  }catch(e){ console.error(e); alert('Erreur API TMDB. Vérifie ton Bearer.'); }
})();
