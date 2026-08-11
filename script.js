/* =========================================================
   ECHO — interactive 3D portfolio
   Three.js particle system that morphs shape on scroll,
   with mouse parallax + GSAP reveals.
   ========================================================= */

(function(){

  /* ---------- loader ---------- */
  const loader = document.getElementById('loader');
  const loaderFill = document.querySelector('.loader-fill');
  const loaderPct = document.querySelector('.loader-pct');
  let pct = 0;
  const loadTimer = setInterval(()=>{
    pct += Math.random()*18;
    if(pct>=100){
      pct=100;
      clearInterval(loadTimer);
      loaderFill.style.width='100%';
      loaderPct.textContent='100%';
      setTimeout(()=>loader.classList.add('hidden'), 400);
    } else {
      loaderFill.style.width = pct+'%';
      loaderPct.textContent = Math.floor(pct)+'%';
    }
  }, 140);

  /* ---------- three.js setup ---------- */
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth/window.innerHeight, 0.1, 100);
  camera.position.set(0,0,9);

  const isMobile = window.innerWidth < 820;
  const COUNT = isMobile ? 2600 : 5200;

  /* ---- shape generators (return Float32Array of length COUNT*3) ---- */
  function shapeTorus(){
    const arr = new Float32Array(COUNT*3);
    const R = 2.6, r = 0.9;
    for(let i=0;i<COUNT;i++){
      const u = Math.random()*Math.PI*2;
      const v = Math.random()*Math.PI*2;
      const x = (R + r*Math.cos(v)) * Math.cos(u);
      const y = (R + r*Math.cos(v)) * Math.sin(u);
      const z = r*Math.sin(v);
      arr[i*3]=x*0.85; arr[i*3+1]=y*0.85*0.7; arr[i*3+2]=z*0.85;
    }
    return arr;
  }
  function shapeSphere(){
    const arr = new Float32Array(COUNT*3);
    const rad = 2.6;
    for(let i=0;i<COUNT;i++){
      const theta = Math.random()*Math.PI*2;
      const phi = Math.acos(2*Math.random()-1);
      const rr = rad * Math.cbrt(Math.random()*0.35+0.65);
      arr[i*3]   = rr*Math.sin(phi)*Math.cos(theta);
      arr[i*3+1] = rr*Math.sin(phi)*Math.sin(theta);
      arr[i*3+2] = rr*Math.cos(phi);
    }
    return arr;
  }
  function shapeGrid(){
    const arr = new Float32Array(COUNT*3);
    const cols = Math.ceil(Math.sqrt(COUNT*1.6));
    const rows = Math.ceil(COUNT/cols);
    const spacing = 0.24;
    let i=0;
    for(let r0=0;r0<rows && i<COUNT;r0++){
      for(let c0=0;c0<cols && i<COUNT;c0++){
        const x = (c0-cols/2)*spacing;
        const y = (r0-rows/2)*spacing;
        const z = (Math.sin(c0*0.5)+Math.cos(r0*0.5))*0.35;
        arr[i*3]=x; arr[i*3+1]=y; arr[i*3+2]=z;
        i++;
      }
    }
    return arr;
  }
  function shapeCollapse(){
    const arr = new Float32Array(COUNT*3);
    for(let i=0;i<COUNT;i++){
      const theta = Math.random()*Math.PI*2;
      const phi = Math.acos(2*Math.random()-1);
      const rr = 0.35 + Math.random()*0.25;
      arr[i*3]   = rr*Math.sin(phi)*Math.cos(theta);
      arr[i*3+1] = rr*Math.sin(phi)*Math.sin(theta);
      arr[i*3+2] = rr*Math.cos(phi);
    }
    return arr;
  }

  const shapes = [shapeTorus(), shapeSphere(), shapeGrid(), shapeCollapse()];

  /* ---- geometry / material ---- */
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(shapes[0]); // current live positions
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const colors = new Float32Array(COUNT*3);
  const colorA = new THREE.Color(0x6c4cff); // ion
  const colorB = new THREE.Color(0x35e7ff); // signal
  const colorC = new THREE.Color(0xff3d8a); // flare
  for(let i=0;i<COUNT;i++){
    const t = Math.random();
    let c;
    if(t < 0.45) c = colorA.clone().lerp(colorB, t/0.45);
    else c = colorB.clone().lerp(colorC, (t-0.45)/0.55);
    colors[i*3]=c.r; colors[i*3+1]=c.g; colors[i*3+2]=c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: isMobile ? 0.045 : 0.035,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  /* ambient light not needed for points, but a subtle fog helps depth */
  scene.fog = new THREE.FogExp2(0x08090c, 0.035);

  /* ---- morph state driven by scroll ---- */
  let shapeIndexFloat = 0; // 0..3 continuous
  const tmpFrom = new Float32Array(COUNT*3);
  const tmpTo = new Float32Array(COUNT*3);

  function updateMorphTarget(){
    const idx = Math.floor(shapeIndexFloat);
    const frac = shapeIndexFloat - idx;
    const from = shapes[Math.min(idx, shapes.length-1)];
    const to = shapes[Math.min(idx+1, shapes.length-1)];
    for(let i=0;i<COUNT*3;i++){
      positions[i] = from[i] + (to[i]-from[i])*frac;
    }
    geometry.attributes.position.needsUpdate = true;
  }

  /* ---- mouse parallax ---- */
  let mouseX = 0, mouseY = 0;
  let targetRotX = 0, targetRotY = 0;
  window.addEventListener('mousemove', (e)=>{
    mouseX = (e.clientX/window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY/window.innerHeight - 0.5) * 2;
    document.getElementById('coordX').textContent = 'X ' + mouseX.toFixed(3);
    document.getElementById('coordY').textContent = 'Y ' + mouseY.toFixed(3);
  });

  /* ---- scroll progress -> shape morph + camera drift ---- */
  const sections = ['hero','work','about','contact'];
  function getScrollProgress(){
    const doc = document.documentElement;
    const scrollTop = window.scrollY;
    const max = doc.scrollHeight - window.innerHeight;
    return max > 0 ? scrollTop/max : 0;
  }

  function onScroll(){
    const p = getScrollProgress(); // 0..1 across whole page
    shapeIndexFloat = p * (shapes.length-1);
    updateMorphTarget();
    // camera subtle dolly
    camera.position.z = 9 - p*2.2;
    points.rotation.y = p * Math.PI * 0.6;
  }
  window.addEventListener('scroll', onScroll, {passive:true});

  /* ---- fps counter ---- */
  let lastTime = performance.now();
  let frames = 0;
  const fpsEl = document.getElementById('fps');
  function updateFps(now){
    frames++;
    if(now - lastTime >= 1000){
      fpsEl.textContent = frames + ' FPS';
      frames = 0;
      lastTime = now;
    }
  }

  /* ---- render loop ---- */
  const clock = new THREE.Clock();
  function animate(){
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    // gentle ambient rotation always
    points.rotation.x += ( (mouseY*0.25) - points.rotation.x*0 ) * 0.0;
    targetRotX = mouseY * 0.25;
    targetRotY += 0.0009; // slow autorotate
    points.rotation.x += (targetRotX - points.rotation.x) * 0.04;
    points.rotation.y += 0.0012 + (mouseX*0.0004);

    // subtle breathing scale
    const breathe = 1 + Math.sin(t*0.6)*0.015;
    points.scale.set(breathe, breathe, breathe);

    renderer.render(scene, camera);
    updateFps(performance.now());
  }
  animate();

  /* ---- resize ---- */
  window.addEventListener('resize', ()=>{
    camera.aspect = window.innerWidth/window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  onScroll();

  /* =========================================================
     GSAP reveals + nav
     ========================================================= */
  window.addEventListener('DOMContentLoaded', ()=>{
    if(window.gsap){
      gsap.registerPlugin(ScrollTrigger);

      gsap.from('.hero-title', {opacity:0, y:60, duration:1.1, ease:'power3.out', delay:0.6});
      gsap.from('.hero-sub', {opacity:0, y:30, duration:1, ease:'power3.out', delay:0.9});
      gsap.from('.eyebrow', {opacity:0, y:20, duration:.8, ease:'power3.out', delay:0.4});

      document.querySelectorAll('.section-head, .about-lead, .about-copy, .about-grid, .project-intro, .spec-sheet, .cell-chip, .role-card, .skill-row, .case-block, .license-plate, .license-note, .contact-email, .contact-socials').forEach(el=>{
        gsap.fromTo(el, {opacity:0, y:40}, {
          opacity:1, y:0, duration:0.9, ease:'power3.out',
          scrollTrigger:{ trigger: el, start:'top 85%' }
        });
      });
    }
  });

  /* ---- mobile nav toggle (simple: scrolls to sections via existing links; toggle just for future use) ---- */
  const toggle = document.querySelector('.nav-toggle');
  if(toggle){
    toggle.addEventListener('click', ()=>{
      const links = document.querySelector('.nav-links');
      links.style.display = links.style.display === 'flex' ? 'none' : 'flex';
      links.style.position='fixed';
      links.style.top='80px';
      links.style.right='24px';
      links.style.flexDirection='column';
      links.style.background='var(--void-2)';
      links.style.padding='20px';
      links.style.border='1px solid var(--line)';
    });
  }

})();
