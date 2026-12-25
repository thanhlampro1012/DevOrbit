import {progress,esc as h} from './core.js';
const $=s=>document.querySelector(s), view=$('#view'), key='devorbit.demo.1';
const seed=await fetch('/samples.json').then(r=>r.json());
let state={};
try{state=JSON.parse(localStorage.getItem(key))||{}}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{document.querySelector('.notice').textContent='Bản mẫu · Trình duyệt không cho lưu. Thay đổi chỉ ở trong phiên.'}}
function theme(){document.documentElement.classList.toggle('dark',!!state.dark)}
theme();
$('#theme').onclick=()=>{state.dark=!state.dark;theme();save()};
function tasks(i){
 return ['Xác định mục tiêu',seed[i][6],'Kiểm thử và nghiệm thu'].map((name,j)=>{
 const done=state[i]?.[j]??(j===0&&i<6);
 return {name,state:done?'accepted':'todo',evidence:done?'Xác nhận trong bản mẫu':'',weight:[2,5,3][j]};
 });
}
function meter(i){
 const {percent,accepted,total}=progress(tasks(i));
 return `<progress value="${percent}" max="100" aria-label="Tiến độ"></progress><div class="row"><small>${accepted}/${total} điểm đã duyệt</small><strong>${percent}%</strong></div>`;
}
function render(){
 const [mode,id]=location.hash.slice(1).split('/'), i=Number(id);
 const gallery=['gallery','product'].includes(mode);
 for(const a of document.querySelectorAll('nav a')){if(a.hash===(gallery?'#gallery':'#home'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 if(['edit','product'].includes(mode)&&Number.isInteger(i)&&id===String(i)&&seed[i]&&(!gallery||i<4)){
 const [name,repo,type,desc,a,b]=seed[i];
 const intro=state[i]?.summary||desc;
 const back=`<a href="#${gallery?'gallery':'home'}">← ${gallery?'Trưng bày':'Tiến độ'}</a>`;
 if(gallery){
 view.innerHTML=back+`<article><small>${h(type)} · Minh họa</small><h1>${h(name)}</h1><p class="lead">${h(intro)}</p><ul><li>${h(a)}</li><li>${h(b)}</li></ul></article>`;
 return;
 }
 view.innerHTML=back+`<h1>${h(name)}</h1><p>${h(repo||'Chưa liên kết repo')} · Mốc thử nghiệm</p><div id="meter">${meter(i)}</div><h2>Nghiệm thu</h2>`+
 tasks(i).map((t,j)=>`<label class="task"><input type="checkbox" data-j="${j}" ${t.evidence?'checked':''}><span>${h(t.name)}</span><small>${t.weight} điểm</small></label>`).join('')+
 (i<4?`<form><label>Lời giới thiệu<textarea rows="3" required maxlength="200">${h(intro)}</textarea></label><div class="actions"><button class="primary">Lưu và xem thử</button><small>Chỉ lưu trên trình duyệt này</small></div></form>`:'<p>Chưa chọn để trưng bày trong bản mẫu.</p>');
 view.querySelectorAll('[data-j]').forEach(el=>el.onchange=()=>{(state[i]??={})[el.dataset.j]=el.checked;save();$('#meter').innerHTML=meter(i)});
 if($('form')) $('form').onsubmit=e=>{e.preventDefault();(state[i]??={}).summary=$('textarea').value.trim();save();location.hash='product/'+i};
 return;
 }
 view.innerHTML=`<div class="row"><h1>${gallery?'Sản phẩm chọn lọc':'Dự án của tôi'}</h1><input type="search" aria-label="Tìm dự án" placeholder="Tìm dự án…"></div><div class="grid"></div><p hidden>Không tìm thấy dự án phù hợp.</p>`;
 const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
 function draw(){
 const query=normalize($('input').value.trim());
 $('.grid').innerHTML=seed.map(([name,repo,type,desc],i)=>{
 if((gallery&&i>=4)||!normalize([name,type,gallery?'':repo].join(' ')).includes(query))return '';
 const art=`<div aria-hidden="true" class="cover c${i}">${h(name.split(' ').map(w=>w[0]).join(''))}</div>`;
 return `<a class="tile" href="#${gallery?'product':'edit'}/${i}">${gallery?art:''}<div class="row"><small>${h(type)}</small><span class="pill">${gallery?'Minh họa':'Bản nháp'}</span></div><h2>${h(name)}</h2>${gallery?'<p>'+h(state[i]?.summary||desc)+'</p>Xem chi tiết →':'<small>'+h(repo||'Chưa liên kết repo')+'</small>'+meter(i)}</a>`;
 }).join('');
 view.querySelector(':scope > p').hidden=!!$('.grid').children.length;
 }
 $('input').oninput=draw;draw();
}
window.onhashchange=()=>{render();window.scrollTo(0,0)};
render();
