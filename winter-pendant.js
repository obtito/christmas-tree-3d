// The six arms are sampled from their design coordinates. The final four routes
// follow the projected heads of the actual WebGL ribbons, including on resize.
function createPendantTransfer(cover, opening, camera, renderer) {
    const overlay = document.getElementById('ui-overlay');
    const night = cover.querySelector('.night-curtain');
    const swing = cover.querySelector('.swing');
    const thread = swing.querySelector('.thread');
    const stone = swing.querySelector('.gem');
    const light = swing.querySelector('.spark');
    const aura = swing.querySelector('.lit');
    const title = cover.querySelector('.signature');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
    const ctx=canvas.getContext('2d');
    if(!ctx) return null;
    cover.appendChild(canvas);
    const TAU=2*Math.PI, turn=CONFIG.treeTurnRate;
    // One moving trail per colour, from pendant to treetop.
    const liftAt=2.625, duration=3.65;
    let lastTick=null;
    const smooth=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
    const mix=(a,b,k)=>a+(b-a)*k;
    let seed=783352;
    function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const normal=()=>rnd()+rnd()+rnd()-1.5;
    const palette=['255,121,169','255,194,103','157,207,255','255,220,204'];
    function sprite(color,style) {
        const tile=document.createElement('canvas');
        tile.width=tile.height=64;
        const g=tile.getContext('2d');
        const grad=g.createRadialGradient(32,32,0,32,32,32);
        const rgba=a=>'rgba('+color+','+a+')';
        grad.addColorStop(0,style==='mist'?rgba(.9):'#fffbe9');
        grad.addColorStop(.105,style==='mist'?rgba(.78):'#fff2d6');
        grad.addColorStop(.24,rgba(style==='mist' ? .63:.75));
        grad.addColorStop(.54,rgba(style==='mist' ? .31:.18));
        grad.addColorStop(1,rgba(0));
        g.fillStyle=grad;
        g.fillRect(0,0,64,64);
        if(style==='star'){
            g.translate(32,32);
            for(let j=0;j<4;j++){
                g.beginPath();g.moveTo(-2,0);g.quadraticCurveTo(0,-5,0,-32);
                g.quadraticCurveTo(0,-5,2,0);g.fillStyle='#fff7da';g.fill();
                g.rotate(Math.PI/2);
            }
        }
        return tile;
    }
    const lamps=palette.map(c=>sprite(c)), stars=palette.map(c=>sprite(c,'star'));
    const haze=palette.map(c=>sprite(c,'mist'));
    const snow=sprite('250,238,255','mist');
    const narrow=window.innerWidth<650;
    const grains=[];
    // Sample the ornament's cut glass, metal edges, pearl tips and centre.
    const strokes=[
        [0,-4,0,-87],[-7,-34,0,-83],[7,-34,0,-83],
        [-24,-70,0,-43],[24,-70,0,-43],[-27,-49,0,-24],[27,-49,0,-24],
        [0,-20,0,-62],[0,-73,0,-49],[0,-41,11,-22],[-11,-22,0,-41]
    ];
    for(let i=0,n=narrow?864:1392;i<n;i++){
        const arm=i%6, segment=i%13;
        const [ax,ay,bx,by]=strokes[segment%strokes.length];
        const along=rnd();
        let x=mix(ax,bx,along)+normal()*3,y=mix(ay,by,along)+normal()*3;
        if(segment>=11){x=normal()*14;y=-16*rnd()}
        const rotation=arm*TAU/6+(segment>=8&&segment<=10?TAU/12:0);
        const angle=rotation+Math.atan2(y,x);
        const radius=Math.hypot(x,y)/100;
        const spread=rnd(), loose=rnd()<.18;
        const birth=.35+.64*(1-radius)+normal()*.07;
        const phase=TAU*rnd(), z=normal();
        const lane=[0,3,1,2][((angle+TAU+.9)*4/TAU|0)%4];
        const size=rnd()**3;
        grains.push({angle,radius,phase,birth,lane,size,loose,z,
            ink:rnd()<.47?1:rnd()<.7?0:3,
            spin:.65+normal()*.65+spread*.63,
            reach:.085+.18*spread+.07*radius,
            finish:2.15+.42*rnd()+.06*z,
            start:.89+spread*.31+.12*normal(),
            blink:rnd()<.052});
    }
    const chain=Array.from({length:narrow?89:136},(_,i)=>({
        f:rnd(),speed:normal(),phase:rnd()*TAU,drift:rnd(),ink:i%3===0?0:1
    }));
    const flakes=Array.from({length:narrow?135:244},(_,i)=>{
        const depth=rnd()**2;
        return {x:rnd(),y:rnd(),phase:rnd()*TAU,depth,focus:i%19===0,size:1.8+depth*6+rnd()*3};
    });
    // Four arcs from the jewel to the rising ribbons, in viewport units.
    // P0=P1 holds the instant of release; P4 is set by the spiral's velocity.
    const routes=[[.39,-.46,-.13,.17],[.46,.18,.235,.23],[-.42,.22,-.12,.24],[-.39,-.4,-.21,.04]];
    const dust=Array.from({length:narrow?357:596},(_,i)=>({
        lane:i%4,delay:rnd()**1.6*.5,side:normal(),phase:TAU*rnd(),weight:rnd()
    }));
    const pathHz=120, pathSteps=Math.ceil(duration*pathHz)+2;
    const paths=routes.map(()=>new Float32Array(pathSteps*2));
    const heads=routes.map(()=>new THREE.Vector3());
    const projected=routes.map(()=>new THREE.Vector3());
    const strand={x:0,y:0};
    const launch=k=>.84+k*.033;
    // Only rebuild after a viewport change. The same sampled curve supplies
    // the light, all of its trailing specks and the last grains of the jewel.
    function buildPaths(){
        const step=.001;
        opening.traceLights(0,0,heads,w,h);
        opening.traceLights(step,turn*step,projected,w,h);
        for(let k=0;k<4;k++){
            const p=heads[k], dp=projected[k], r=routes[k];
            const span=liftAt-launch(k);
            const bx=p.x-(dp.x-p.x)*span/(5*step), by=p.y-(dp.y-p.y)*span/(5*step);
            const path=paths[k];
            for(let i=0;i/pathHz<liftAt;i++){
                const u=Math.max(0,(i/pathHz-launch(k))/span), v=1-u;
                const b0=v**4*(1+4*u), b2=10*v**3*u*u, b3=10*v*v*u**3, b4=5*v*u**4, b5=u**5;
                path[2*i]=b0*cx+b2*(cx+extent*r[0])+b3*(p.x+extent*r[2])+b4*bx+b5*p.x;
                path[2*i+1]=b0*cy+b2*(cy+extent*r[1])+b3*(p.y+extent*r[3])+b4*by+b5*p.y;
            }
        }
        for(let i=Math.ceil(liftAt*pathHz);i<pathSteps;i++){
            const t=i/pathHz-liftAt;
            opening.traceLights(t,turn*t,projected,w,h);
            for(let k=0;k<4;k++){
                paths[k][2*i]=projected[k].x;
                paths[k][2*i+1]=projected[k].y;
            }
        }
    }
    function follow(k,time,out){
        const fi=Math.min(pathSteps-2,Math.max(0,time*pathHz)), i=Math.floor(fi);
        const p=paths[k], a=fi-i, j=2*i;
        out.x=mix(p[j],p[j+2],a);
        out.y=mix(p[j+1],p[j+3],a);
    }
    let w,h,cx,cy,r,extent,unit,halo,auraStart;
    function resize(){
        w=cover.clientWidth;h=cover.clientHeight;
        cx=w/2;cy=swing.offsetHeight;r=swing.offsetWidth/2;
        extent=Math.min(h,w*1.07);
        unit=Math.min(1.42,Math.max(.77,extent/710));
        const dpr=Math.min(devicePixelRatio||1,1.6,Math.sqrt(1650000/Math.max(1,w*h)));
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
        ctx.setTransform(dpr,0,0,dpr,0,0);
        halo=extent*.36;
        buildPaths();
    }
    function dot(img,x,y,size,alpha,aspect=1) {
        if(alpha<.006||size<=0)return;
        ctx.globalAlpha=Math.min(1,alpha);
        ctx.drawImage(img,x-size*.5,y-size*aspect*.5,size,size*aspect);
    }
    function flare(x,y,s,a,ink){
        dot(haze[ink],x,y,s*2.3,a*.33);
        dot(stars[ink],x,y,s*.85,a);
        dot(lamps[ink],x,y,s*2.5,a*.86,.032);
        dot(lamps[3],x,y,s*.054,a*.75,22);
    }
    function drawChain(t){
        const cut=smooth(0,.48,t), len=cy-r*.9;
        const p=100*cut;
        thread.style.maskImage='linear-gradient(transparent '+(p-3)+'%, black '+(p+3)+'%)';
        thread.style.opacity=1-smooth(.43,.48,t);
        if(t>=1.46)return;
        flare(cx,cut*len,unit*29,smooth(0,.10,t)*(1-smooth(.4,.63,t)),1);
        for(const q of chain){
            if(cut<q.f)continue;
            const dt=Math.max(0,t-.48*(.5-Math.sin(Math.asin(1-2*q.f)/3)));
            const a=(1-smooth(.11,.63+q.drift*.36,dt))*(.48+.49*q.drift);
            const x=cx+unit*dt*(q.speed*92+23*Math.sin(q.phase+dt*5));
            const y=q.f*len+dt*dt*unit*96;
            dot(lamps[q.ink],x,y,unit*(3.4+5*q.drift),a);
        }
    }
    function dissolve(t){
        const edge=1-(t-.35)/.64;
        const cutoff=100*edge;
        stone.style.maskImage='radial-gradient(circle closest-side,black '+(cutoff-6)+'%,transparent '+(cutoff+6)+'%)';
        stone.style.opacity=1-smooth(.94,1.03,t);
        light.style.opacity=1-smooth(.8,1.15,t);
        aura.style.opacity=mix(auraStart,1,smooth(0,.45,t))*(1-smooth(.66,1.42,t));
        if(t>1.62)return;
        const heat=smooth(0,.67,t)*(1-smooth(.91,1.49,t));
        dot(haze[0],cx,cy,halo*(.8+heat),heat*.35);
        dot(haze[1],cx,cy,r*1.95,heat*.47);
        flare(cx,cy,(45+64*heat)*unit,heat*.82,1);
        if(edge>0&&edge<1){
            for(let j=0;j<6;j++){
                const a=j*TAU/6;
                const radiance=smooth(.34,.52,t)*(1-smooth(.70,.98,t));
                dot(lamps[1],cx+r*edge*Math.sin(a),cy-r*edge*Math.cos(a),unit*30,.8*radiance);
            }
        }
    }
    function scatter(t,elapsed) {
        if(t<.25||t>2.88)return;
        for(const g of grains) {
            const age=t-g.birth;
            if(age<-.055)continue;
            const u=Math.max(0,age);
            const gather=smooth(g.start,g.finish,t);
            const life=g.loose?1-smooth(.55,1.41+.21*g.z,u):1-smooth(g.finish-.14,g.finish+.16,t);
            if(life<.004)continue;
            const depth=1+.18*g.z;
            const theta=g.angle+g.spin*u+.16*Math.sin(4*u+g.phase)*u;
            const distance=g.radius*r+extent*g.reach*depth*(1-Math.exp(-2.05*u));
            const dx=distance*Math.cos(theta), dy=distance*Math.sin(theta);
            let x=cx+dx+extent*.05*u*u;
            let y=cy+dy*.78+extent*(.074*u*u-.102*u+.033*g.z*u);
            const k=g.lane;
            if(!g.loose){
                const head=strand;
                follow(k,elapsed-(.06+.18*g.size+.035*g.z),head);
                const bend=Math.sin(Math.PI*gather);
                x=mix(x,head.x,gather)+bend*extent*(.024*g.z+.06*Math.sin(1.4*k+u*2));
                y=mix(y,head.y,gather)+bend*extent*(.04*g.z+.058*Math.cos(k+u*2));
            }
            const twinkle=.70+.30*Math.sin(g.phase+t*(5.3+g.z*2));
            const a=life*twinkle*smooth(-.055,.025,age)*(.97-.43*gather);
            const size=(3.7+6.1*g.size)*unit*depth*(1-.30*gather);
            const hue=smooth(.21,.68,gather);
            dot(lamps[g.ink],x,y,size,a*(1-hue));
            dot(lamps[k],x,y,size,a*hue);
            if(g.blink&&twinkle>.8)dot(stars[hue<.5?g.ink:k],x,y,size*2.9,a*(twinkle-.8)*3.75);
        }
    }
    function comet(t,k,delay,side,phase,weight,leader) {
        const past=t-delay;
        if(past<launch(k))return;
        const enter=smooth(launch(k),launch(k)+.36,past);
        const fade=leader?smooth(liftAt,liftAt+.43,t):smooth(liftAt+.06,liftAt+.62,past);
        const amplitude=enter*(1-fade);
        if(amplitude<.004)return;
        if(leader){
            const {x,y}=heads[k];
            flare(x,y,unit*32,amplitude*.81,k);
            dot(lamps[k],x,y,unit*23,amplitude);
        }else{
            follow(k,past,strand);
            const wander=extent*side*(.003+.047*delay)*enter;
            const x=strand.x+wander*Math.sin(phase+past*2.3);
            const y=strand.y+wander*Math.cos(phase+past*2.3);
            const alpha=amplitude*(1-delay*1.72)*(.43+.33*Math.sin(phase+t*6.6)+.19*weight);
            dot(lamps[k],x,y,unit*(4+weight*8),alpha);
        }
    }
    function wind(t) {
        const gust=smooth(.66,1.65,t)*(1-smooth(1.65,2.81,t));
        if(!gust)return;
        const breeze=smooth(.58,2.87,t);
        for(const s of flakes){
            const depth=.23+s.depth;
            const x=((s.x*(w+160)+extent*depth*(.76*breeze+.1*t))%(w+160))-80;
            const y=((s.y*(h+160)+h*depth*.155*t+extent*.095*Math.sin(t*2+s.phase)*breeze+2*(h+160))%(h+160))-80;
            const size=s.size*unit;
            if(s.focus){
                dot(snow,x,y,unit*(43+76*s.depth),gust*(.075+.13*s.depth));
            }else{
                dot(snow,x,y,size*(1+.26*gust),gust*(.21+.48*s.depth),.89);
            }
        }
        const px=w*(-.13+1.23*breeze);
        dot(snow,px,h*(.22+.26*breeze),extent*.58,.12*gust,1.18);
        dot(haze[0],px-extent*.28,h*.68,extent*1.1,.105*gust,.48);
    }
    function paint(t) {
        if(w!==cover.clientWidth||h!==cover.clientHeight)resize();
        title.style.opacity=1-smooth(0,.38,t);
        title.style.transform='translateY('+(-10*smooth(0,.38,t))+'px)';
        const release=t/1.14;
        const edge=-48+196*smooth(.69,2.22,release);
        night.style.maskImage='linear-gradient(158deg, transparent '+(edge-47)+'%,black '+(edge+47)+'%)';
        night.style.opacity=1-smooth(.89,2.18,release);
        overlay.style.opacity=smooth(2.51,3.59,t);
        renderer.domElement.style.opacity=smooth(liftAt,liftAt+.43,t);
        const seconds=Math.max(0,t-liftAt);
        if(t>=liftAt-.08)opening.render(seconds,scene,turn*seconds);
        for(let k=0;k<4;k++)follow(k,t,heads[k]);
        ctx.clearRect(0,0,w,h);
        ctx.globalCompositeOperation='lighter';
        drawChain(release);
        dissolve(release);
        scatter(release,t);
        if(t>=launch(0)){
            for(const d of dust)comet(t,d.lane,d.delay,d.side,d.phase,d.weight,false);
            for(let k=0;k<4;k++)comet(t,k,0,0,0,0,true);
        }
        const glimmer=smooth(1.94,2.39,t)*(1-smooth(2.47,3.32,t));
        if(glimmer){
            const x=w*(w>h ? .637:.5),y=h*(w>h ? .748:.76);
            dot(haze[0],x,y,.55*extent,.52*glimmer,.15);
            dot(haze[1],x,y,.33*extent,.76*glimmer,.046);
        }
        wind(release);
        ctx.globalAlpha=1;
        ctx.globalCompositeOperation='source-over';
    }
    function cleanup(){
        renderer.domElement.style.removeProperty('opacity');
        overlay.style.removeProperty('opacity');
        overlay.style.removeProperty('transition');
        canvas.remove();
        canvas.width=canvas.height=1;
    }
    function play(reduced,playSky,playSnow) {
        overlay.style.transition='none';
        auraStart=Number(getComputedStyle(aura).opacity);
        cover.classList.add('dissolving');
        resize();
        return new Promise(resolve=>{
            let time=0,prev,started=false;
            function onFocus(){prev=undefined}
            document.addEventListener('visibilitychange',onFocus);
            function transferFrame(now) {
                if(!document.hidden){
                    if(prev!==undefined)time+=Math.max(0,Math.min(.1,(now-prev)/1000));
                    prev=now;
                }
                if(!started&&(time>=.75||reduced.matches)){
                    started=true;
                    playSky?.();playSnow?.();
                }
                try {
                    if(!reduced.matches)paint(Math.min(duration,time));
                } catch(error) {
                    console.warn('Pendant effect interrupted',error);
                    document.removeEventListener('visibilitychange',onFocus);
                    cleanup();
                    if(!started){playSky?.();playSnow?.();}
                    resolve(Math.max(0,time-liftAt));
                    return;
                }
                if(time<duration&&!reduced.matches)requestAnimationFrame(transferFrame);
                else{
                    document.removeEventListener('visibilitychange',onFocus);
                    cleanup();
                    // Carry fractional frame time into the first interactive frame.
                    lastTick=now-1000*Math.max(0,time-duration);
                    resolve(reduced.matches?0:duration-liftAt);
                }
            }
            transferFrame(performance.now());
        });
    }
    return {play,get lastTick(){return lastTick;}};
}

const prelude=(()=>{
    const cover=document.getElementById('loading');
    const swing=cover.querySelector('.swing');
    function sizeSwing(){
        // Fit the entire pendant from the first paint, including while assets load.
        const reach=(cover.clientWidth-swing.offsetWidth)/2-12;
        const halfAngle=Math.asin(Math.min(.5,Math.max(0,reach/swing.offsetHeight)));
        cover.style.setProperty('--angle',halfAngle+'rad');
    }
    sizeSwing();
    window.addEventListener('resize',sizeSwing);
    let seed=4839;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    cover.querySelectorAll('.frost').forEach((sky,n)=>{
        const frag=document.createDocumentFragment();
        for(let j=0;j<(innerWidth<650?39:73);j++){
            const dot=document.createElement('i');
            const glint=j%13===0;
            if(glint)dot.className='glint';
            const d=glint?5+9*random():.65+2.1*random()**2;
            dot.style.cssText='left:'+100*random()+'%;top:'+100*random()+'%;opacity:'+(.19+.68*random())+';width:'+d+'px;height:'+d+'px';
            frag.appendChild(dot);
        }
        sky.appendChild(frag);
    });
    const marks=cover.querySelectorAll('.marks b');
    const step=n=>marks[n].classList.add('on');
    function fail(){
        cover.classList.remove('counting','dissolving');
        cover.querySelector('#loading-text').textContent='星光迷路了，请重试';
        cover.querySelector('.retry').hidden=false;
        cover.querySelector('.marks').hidden=true;
    }
    async function enter(){
        step(2);
        const reduced=matchMedia('(prefers-reduced-motion: reduce)');
        if(!reduced.matches){
            const pause=()=>cover.classList.toggle('paused',document.hidden);
            document.addEventListener('visibilitychange',pause);
            sizeSwing();
            pause();
            cover.classList.add('counting');
            const clock=swing.getAnimations().find(a=>a.animationName==='three-beats');
            // A mid-count switch to reduced motion cancels the animation.
            if(clock)await clock.finished.catch(()=>{});
            document.removeEventListener('visibilitychange',pause);
        }
        window.removeEventListener('resize',sizeSwing);
    }
    return {step,fail,enter};
})();
