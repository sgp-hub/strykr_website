(()=>{const g=document.getElementById('build-grid');if(!g)return;const bs=[...document.querySelectorAll('.filters button')];
const c=document.getElementById('build-count');const cards=[...g.querySelectorAll('.build')];
function apply(f){let n=0;cards.forEach(x=>{const on=f==='all'||x.dataset.s===f;x.classList.toggle('hidden',!on);if(on)n++;});
bs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.f===f)));c.textContent=n+' of '+cards.length+' builds shown';}
bs.forEach(b=>b.addEventListener('click',()=>apply(b.dataset.f)));apply('all');})();