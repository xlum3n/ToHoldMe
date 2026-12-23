(() => {
  'use strict';
  const $ = (query, root=document) => root.querySelector(query);
  const all = (query, root=document) => Array.from(root.querySelectorAll(query));
  const header = $('#topbar');
  const nav = $('#links');
  const menu = $('.mobile-toggle');
  function toggle(open) {
    menu.setAttribute('aria-expanded',String(open));
    $('use',menu).setAttribute('href',open?'#close':'#menu');
    header.classList.toggle('expanded',open);
  }
  menu.onclick=()=>toggle(!header.classList.contains('expanded'));
  document.addEventListener('click', e => { if(!menu.contains(e.target)) toggle(false); });
  function position() {
    header.classList.toggle('scrolled',scrollY>30);
    let id='inicio';
    for (const section of all('main>section')) {
      if(section.getBoundingClientRect().top<innerHeight*.42) id=section.id;
    }
    if(scrollY+innerHeight>=document.documentElement.scrollHeight-4) id='galeria';
    for(const a of all('a',nav)) {
      if(a.hash==='#'+id) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
  }
  addEventListener('scroll',position,{passive:true});
  addEventListener('resize',position);
  position();

  // La persona que lee elige la ilustración. No se cambia sola.
  const hero=$('.hero'), scenes=all('.scene'), thumbs=all('.thumbs button');
  let current=0;
  function choose(n) {
    current=(n+scenes.length)%scenes.length;
    hero.classList.toggle('alt',current!==0);
    scenes.forEach((img,i)=>{
      img.classList.toggle('current',i===current);
      img.setAttribute('aria-hidden',String(i!==current));
      thumbs[i].setAttribute('aria-pressed',String(i===current));
    });
  }
  thumbs.forEach((button,i)=>{
    button.onclick=()=>choose(i);
    button.onkeydown=e=>{
      if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
      e.preventDefault();
      choose(i+(e.key==='ArrowLeft'?-1:1));
      thumbs[current].focus({preventScroll:true});
    };
  });
  function swipe(node,action){
    let start=null;
    node.addEventListener('touchstart',e=>{
      start=e.touches.length===1&&!e.target.closest('button,a')?e.touches[0]:null;
    },{passive:true});
    node.addEventListener('touchcancel',()=>{start=null});
    node.addEventListener('touchend',e=>{
      if(!start)return;
      const x=e.changedTouches[0].clientX-start.clientX,y=e.changedTouches[0].clientY-start.clientY;
      start=null;
      if(Math.abs(x)>55 && Math.abs(x)>Math.abs(y)*1.7) action(-Math.sign(x));
    },{passive:true});
  }
  swipe(hero,step=>choose(current+step));
  const embers=$('.embers');
  for(let i=0;i<52;i++){
    const particle=document.createElement('i');
    particle.style.left=Math.random()*100+'%';
    particle.style.top=Math.random()*100+'%';
    particle.style.setProperty('--size',(1.1+Math.random()*2.1)+'px');
    particle.style.setProperty('--time',(5+Math.random()*8)+'s');
    particle.style.setProperty('--delay',(-Math.random()*14)+'s');
    embers.append(particle);
  }
  new IntersectionObserver(([item])=>hero.classList.toggle('paused',!item.isIntersecting)).observe(hero);

  // Galería de la web original.
  const viewer=$('#gallery-box');
  const pictures=[
    ['despertar','El despertar'],['sueno','Entre la hojarasca'],['cuervo','El cuervo'],
    ['acantilado','El acantilado'],['sendero','La bifurcación'],['ladera','La ladera'],
    ['diario','El diario'],['arroyo','El arroyo'],['bosque','Rue en el bosque']
  ];
  let slide=0;
  function view(i) {
    slide=(i+pictures.length)%pictures.length;
    const [file,label]=pictures[slide];
    $('img',viewer).src='assets/'+file+'.webp';
    $('img',viewer).alt=label;
    $('figcaption',viewer).textContent=label;
    if(!viewer.open)viewer.showModal();
  }
  $('.still').onclick=()=>view(0);
  pictures.slice(1).forEach(([file,label],i)=>{
    const b=document.createElement('button');
    b.innerHTML='<img src="assets/'+file+'.webp" loading="lazy" alt=""><span>'+label+'<svg aria-hidden="true"><use href="#expand"/></svg></span>';
    b.setAttribute('aria-haspopup','dialog');
    b.onclick=()=>view(i+1);
    $('.grid').append(b);
  });
  $('.left',viewer).onclick=()=>view(slide-1);
  $('.right',viewer).onclick=()=>view(slide+1);
  swipe(viewer,step=>view(slide+step));
  for (const dlg of all('dialog')) {
    $('[data-dismiss]',dlg).onclick=()=>dlg.close();
    dlg.addEventListener('click',e=>{
      if(e.target!==dlg)return;
      const r=dlg.getBoundingClientRect();
      if(dlg===viewer||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
    });
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&header.classList.contains('expanded')){toggle(false);menu.focus()}
    if(viewer.open&&['ArrowLeft','ArrowRight'].includes(e.key))view(slide+(e.key==='ArrowLeft'?-1:1));
  });

  // El acto se descifra en este dispositivo. Solo se escribe en el DOM del lector.
  const access=$('#access'),gate=$('#gate'),pass=$('#pass'),show=$('#show');
  const feedback=$('#feedback'),submit=$('button[type=submit]',gate);
  let attempt=0;
  function reveal(open) {
    pass.type=open?'text':'password';
    show.setAttribute('aria-label',open?'Ocultar contraseña':'Mostrar contraseña');
    show.setAttribute('aria-pressed',String(open));
  }
  function reset(){
    attempt++;
    gate.reset();
    pass.value='';
    reveal(false);
    pass.removeAttribute('aria-invalid');
    feedback.textContent='';
    submit.disabled=false;
    $('span',submit).textContent='Abrir el libro';
  }
  function bookmark() {
    let progress=0;
    try{progress=Number(localStorage.getItem('thm.acto1.progreso'))}catch{}
    const resume=progress>0&&progress<100;
    $('.hero [data-read] span').textContent=resume?'Seguir leyendo':'Leer la novela';
    $('#novela .actions [data-read] span').textContent=resume?'Continuar · '+Math.round(progress)+' %':'Leer el Acto I';
  }
  function askForKey() {
    if($('#reader')||access.open)return;
    toggle(false);
    reset();
    access.showModal();
    pass.focus({preventScroll:true});
  }
  function restoreURL(){
    if(location.hash==='#leer-1'||location.hash==='#continuar') history.replaceState(null,'',location.pathname+location.search+'#novela');
  }
  for(const a of all('[data-read]'))a.onclick=e=>{e.preventDefault();askForKey()};
  show.onclick=()=>{reveal(pass.type==='password');pass.focus()};
  access.addEventListener('close',()=>{if(!access.open){reset();restoreURL()}});
  addEventListener('pagehide',()=>{if(access.open)access.close();reset()});
  function route(){
    if(location.hash==='#leer-1'||location.hash==='#continuar')askForKey();
  }
  bookmark();
  addEventListener('hashchange',route);
  route();
  const bytes=value=>Uint8Array.from(atob(value),letter=>letter.charCodeAt(0));
  gate.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    if(!window.crypto?.subtle){
      feedback.textContent='Abre la página mediante HTTPS en un navegador actualizado.';
      return;
    }
    if(!window.edicion||!window.abrirLectura){
      feedback.textContent='Faltan archivos del lector. Vuelve a cargar la página.';
      return;
    }
    const turn=++attempt;
    submit.disabled=true;
    $('span',submit).textContent='Abriendo…';
    feedback.textContent='';
    pass.removeAttribute('aria-invalid');
    const {rounds,salt,iv,payload}=window.edicion;
    const encoded=new TextEncoder().encode(pass.value.trim());
    pass.value='';
    reveal(false);
    try{
      const api=crypto.subtle;
      const material=await api.importKey('raw',encoded,'PBKDF2',false,['deriveKey']);
      encoded.fill(0);
      const key=await api.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:rounds,salt:bytes(salt)},material,{name:'AES-GCM',length:256},false,['decrypt']);
      const data=await api.decrypt({name:'AES-GCM',iv:bytes(iv)},key,bytes(payload));
      try{
        if(!access.open||turn!==attempt)return;
        const groups=JSON.parse(new TextDecoder().decode(data));
        access.close();
        window.abrirLectura(groups,bookmark);
      }finally{new Uint8Array(data).fill(0)}
    }catch(err){
      if(!access.open||turn!==attempt)return;
      feedback.textContent=err.name==='OperationError'?'Contraseña incorrecta. Inténtalo otra vez.':'No se pudo abrir el libro. Vuelve a cargar la página.';
      pass.setAttribute('aria-invalid','true');
      pass.focus();
    }finally{
      encoded.fill(0);
      if(turn===attempt){
        submit.disabled=false;
        $('span',submit).textContent='Abrir el libro';
      }
    }
  };
})();