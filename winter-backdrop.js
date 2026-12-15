// Paint only the changing light behind the existing snow, text shading and tree.
// All coordinates are in the 1672 x 941 artwork, including the 68% portrait crop.
function startNoelLandscape(snow,photo) {
    const scene = snow.parentNode;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const panel = document.createElement('div');
    panel.style.cssText = 'position:absolute;inset:0;z-index:-1;pointer-events:none;';
    panel.setAttribute('aria-hidden', 'true');
    const canvas = panel.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    let gl, program, time, crop, frame, previous, elapsed = 0, ready = false;
    const vertex = `
        attribute vec2 point;
        varying vec2 uv;
        void main() {
            uv = point * vec2(.5, -.5) + .5;
            gl_Position = vec4(point,0.,1.);
        }`;
    const fragment = `precision highp float;
uniform sampler2D plate, grain;
uniform float t;
uniform vec2 crop;
varying vec2 uv;
const vec2 size = vec2(1672.,941.);
float noise2(vec2 q){
    vec2 f = fract(q);
    return texture2D(grain,(floor(q)+f*f*(3.-2.*f)+.5)/256.).r;
}
float haze(vec2 q){
    return .54*noise2(q)+.28*noise2(q*2.03+4.2)+.13*noise2(q*4.05)+.05*noise2(q*8.2);
}
float bell(float x){return exp2(-x*x);}
float glow(vec2 p,vec2 at,vec2 radius){
    vec2 a=(p-at)/radius;
    return exp2(-dot(a,a));
}
// A travelling fold gets brighter as its luminous sheets converge.
float surge(float x){
    return .53+.29*sin(x*16.-t*.81)+.18*cos(x*30.-t*1.11);
}
float curtain(vec2 p, float phase, float base, float width){
    float x=p.x;
    float wave=x*17.-t*.52+phase;
    float fold=.029*sin(wave)+.013*sin(x*32.+t*.65+phase)+.006*sin(x*59.-t*.94+phase);
    float slope=base+fold;
    float d=(slope-p.y)/width;
    float u=x-.009*d+.005*sin(wave+d*.82)-t*.012;
    float filaments=.46*noise2(vec2(u*108.,phase+t*.26))+.34*noise2(vec2(u*269.,phase+t*.42))
                   +.20*noise2(vec2(u*620.,phase+t*.4));
    float light=surge(x+phase*.039);
    float strand=.47+.53*filaments*filaments+.34*light;
    float veil=exp2(-abs(d)*1.45)*smoothstep(-.42,.11,d);
    float fringe=bell((d-.03-.24*filaments)*5.);
    float plume=bell((d-.59)*1.15)*filaments*filaments;
    return strand*(.69*veil+.41*fringe+.68*plume+.095*bell(d*.55));
}
// A short, tapered meteor well above the mountain line.
vec3 meteor(vec2 p) {
    float pass=floor((t+15.)/21.);
    float age=mod(t+15.,21.)-1.6*abs(sin(pass*18.2));
    if(age>1.64) return vec3(0.);
    vec2 start=vec2(.627+.05*sin(pass*11.),.028+.067*abs(cos(pass*14.)));
    vec2 heading=normalize(vec2(-1.,.52+.17*sin(pass*7.)));
    vec2 ray=(p-start)*size;
    float along=dot(ray,heading);
    float front=age*318.-along;
    float dist=dot(ray,vec2(-heading.y,heading.x));
    float tail=smoothstep(-2.,1.,front)*exp2(-max(0.,front)*.024);
    float glowLine=tail*(.83*bell(dist/.97)+.2*bell(dist/3.6));
    float tip=bell(front/4.)*bell(dist/2.4)+.32*bell(front/11.)*bell(dist/8.);
    float envelope=smoothstep(0.,.26,age)*(1.-smoothstep(.74,1.58,age));
    return envelope*(vec3(1.,.76,.68)*glowLine+vec3(1.,.92,.87)*tip);
}
vec3 night(vec2 p,vec3 old) {
    float x=p.x, y=p.y;
    float rise = smoothstep(.28,.79,x);
    float hill=.487+.049*bell((x-.351)*5.)-.073*smoothstep(.52,.85,x);
    float mask=smoothstep(.0,.053,hill-y)*smoothstep(.067,.17,x)*(1.-smoothstep(.928,.983,x));
    if(mask<.001) return old;
    float s=x-.4;
    float upper=.495-.324*s-1.13*s*s;
    float lower=.51-.231*s-.89*s*s;
    float wind=.023*sin(x*16.-t*.52)+.014*sin(x*32.+t*.65)+.008*sin(x*54.-t*.91);
    float zone=smoothstep(.36,.69,x)*bell((y-.5*(upper+lower))/.21);
    vec2 a=p-vec2(.009*cos(19.*x+6.*y-t*.64),wind)*zone;
    float clearStar=glow(p,vec2(.896,.344),vec2(.012,.018))+glow(p,vec2(.682,.04),vec2(.008,.012));
    vec3 sky=mix(old, texture2D(plate,a).rgb,zone*(1.-clearStar));
    vec2 windfield=p*vec2(4.4,9.2)+vec2(-.072*t,.023*t);
    float mist=haze(windfield+.53*noise2(windfield*1.8+vec2(.03*t,0.)));
    float cirrus=haze(vec2(7.*x-.13*t,(y+.27*x)*26.+.43*mist));
    sky+=vec3(.172,.077,.204)*(mist-.38)*(.4+.6*rise);
    sky+=vec3(.067,.041,.10)*(cirrus-.45)*smoothstep(.2,.6,x);
    float curtain1=curtain(p,.0,upper,.086);
    float curtain2=curtain(p,1.65,lower,.066);
    float intensity=.66+.42*surge(x);
    vec3 rose=mix(vec3(.91,.22,.48),vec3(1.,.56,.35),.5+.49*sin(t*.48-12.*x));
    vec3 iris=mix(vec3(.47,.28,.99),vec3(1.,.31,.71),.51+.45*cos(t*.47-x*18.));
    vec3 lum=(rose*curtain1*.74+iris*curtain2*.79)*intensity;
    sky += (1.-sky)*lum*smoothstep(.29,.67,x);
    sky+=vec3(.15,.064,.038)*surge(x)*bell((y-hill+.037)*17.)*rise;
    return mix(old,sky+meteor(p),mask);
}
// Thin parallel bands of light on ice. Use the same travelling maxima as the sky.
vec3 ice(vec2 p,vec3 col){
    float x=p.x,y=p.y;
    float shore=.692+.053*(1.-smoothstep(.04,.34,x))+.021*smoothstep(.59,.73,x)+.037*smoothstep(.89,1.,x);
    float mask=smoothstep(shore,shore+.024,y)*(1.-smoothstep(.811+.06*x,.86+.06*x,y));
    if(mask<=0.)return col;
    float z=y-.71;
    float wave=noise2(vec2(18.*x-.55*t,174.*y+t*.21));
    float streak=noise2(vec2(x*50.+.26*t,490.*y+.14*t+.54*wave));
    float cuts=noise2(vec2(9.*x-.25*t,330.*y+.19*t));
    float lum=surge(x+.21*z+.051*(wave-.5));
    float line=pow(.6*cuts+.4*streak,5.);
    float fire=smoothstep(.14,.4,col.r-col.b);
    float rim=bell((x-.67)*3.2);
    vec3 blush=mix(vec3(.50,.29,.88),vec3(1.,.38,.59),lum);
    vec3 sheen=blush*(.035+.18*lum)*(.37+wave*.47+line*2.9)*(.25+.75*rim);
    float gold=(wave-.5)*.40+(streak-.5)*.19+line*.59;
    return col+mask*(sheen+vec3(1.,.69,.27)*gold*fire);
}
float smoke(vec2 pos, vec2 chimney, float lengthPx, float seed){
    vec2 v=(pos-chimney)/lengthPx;
    float h=-v.y;
    if(h<0.||h>1.||abs(v.x)>.95)return 0.;
    float phase=h*8.-t*1.32+seed;
    float center=h*(.38+.128*sin(phase)+.082*sin(phase*.57+seed));
    float w=.048+.17*h;
    float swirl=haze(vec2(v.x*5.+seed,h*4.-t*.48));
    float edge=(v.x-center+(.5-swirl)*w*1.7)/w;
    return bell(edge)*smoothstep(0.,.045,h)*(1.-smoothstep(.08,.98,h))*(.079+.41*swirl);
}
float windowLight(vec2 pos,vec2 at,vec2 radius,float phase){
    float slow=.5+.5*sin(.93*t+phase+sin(t*1.7+phase));
    float fire=noise2(vec2(t*3.7,phase*19.));
    float halo=glow(pos,at,radius*2.5);
    return (slow*.195+fire*.096-.133)*(glow(pos,at,radius)+halo*.49);
}
void main(){
    vec2 p=vec2(uv.x*crop.y+crop.x,uv.y);
    vec2 px=p*size;
    vec3 old=texture2D(plate,p).rgb;
    vec3 col=old;
    if(p.y<.55)col=night(p,old);
    if(p.y>.69)col=ice(p,col);
    if (p.x<.17||p.x>.69) {
        float steam=smoke(px,vec2(38.,411.),117.,.3)+smoke(px,vec2(1469.,529.),109.,7.2)
                  +smoke(px,vec2(1200.,585.),73.,4.7);
        col=mix(col,vec3(.98,.84,.94),steam);
    }
    if(p.y>.57 && p.y<.694){
        float light=0.;
        if (p.x<.3){
            light+=windowLight(px,vec2(97.,589.),vec2(24.,26.),.4);
            light+=windowLight(px,vec2(135.,589.),vec2(12.,21.),2.5);
            light+=windowLight(px,vec2(288.,618.),vec2(21.,10.),5.);
            light+=windowLight(px,vec2(352.,621.),vec2(16.,9.),1.6);
        }
        if (p.x>.68){
            light+=windowLight(px,vec2(1215.,626.),vec2(20.,13.),.68);
            light+=windowLight(px,vec2(1276.,620.),vec2(18.,10.),2.7);
            light+=windowLight(px,vec2(1422.,578.),vec2(12.,11.),1.2);
            light+=windowLight(px,vec2(1425.,610.),vec2(26.,14.),4.1);
            light+=windowLight(px,vec2(1538.,598.),vec2(20.,12.),5.9);
            light+=windowLight(px,vec2(1602.,596.),vec2(29.,14.),3.);
        }
        col+=vec3(1.,.66,.23)*light*smoothstep(.05,.46,col.r-col.b);
    }
    float delta=length(col-old);
    gl_FragColor=vec4(col,smoothstep(.0001,.005,delta));
}
`;
    function compile(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    function initialize() {
        if (ready || motion.matches || !photo.naturalWidth) return;
        try {
            gl = canvas.getContext('webgl',{alpha:true, antialias:false, depth:false, premultipliedAlpha:false});
            if (!gl) return;
            program = gl.createProgram();
            compile(gl.VERTEX_SHADER,vertex);
            compile(gl.FRAGMENT_SHADER,fragment);
            gl.linkProgram(program);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
            gl.useProgram(program);
            time = gl.getUniformLocation(program,'t');
            crop = gl.getUniformLocation(program,'crop');
            const attribute = gl.getAttribLocation(program,'point');
            gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
            gl.enableVertexAttribArray(attribute);
            gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0);
            function bind(index,name,wrap) {
                gl.activeTexture(gl.TEXTURE0+index);
                gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
                gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
                gl.uniform1i(gl.getUniformLocation(program,name),index);
            }
            bind(0,'plate',gl.CLAMP_TO_EDGE);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
            bind(1,'grain',gl.REPEAT);
            let seed=1701;
            const values=Uint8Array.from({length:256*256*4},()=>{
                seed=(Math.imul(seed,1664525)+1013904223)>>>0;
                return seed>>>24;
            });
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,values);
            ready = true;
            scene.insertBefore(panel,snow);
        } catch (error) {
            console.warn('Landscape unavailable',error);
            panel.hidden = true;
        }
    }
    function draw() {
        gl.uniform1f(time,elapsed);
        gl.drawArrays(gl.TRIANGLES,0,3);
    }
    function resize() {
        if (!ready || motion.matches) return;
        const w = scene.clientWidth, h = scene.clientHeight;
        if (!w || !h) return;
        const resolution = Math.min(devicePixelRatio || 1,1.6,Math.sqrt(1800000/(w*h)));
        canvas.width = Math.round(w*resolution);
        canvas.height = Math.round(h*resolution);
        gl.viewport(0,0,canvas.width,canvas.height);
        const span = w>h ? 1 : (w/h)*(photo.height/photo.width);
        gl.uniform2f(crop,.68*(1-span),span);
        draw();
    }
    function landscapeFrame(now) {
        if (previous===undefined || now-previous >= 1000/30-.6) {
            if (previous!==undefined) elapsed += Math.min(.15,(now-previous)/1000);
            previous = now;
            draw();
        }
        frame = requestAnimationFrame(landscapeFrame);
    }
    let playing=false;
    function resume() {
        cancelAnimationFrame(frame);
        previous=undefined;
        panel.hidden=motion.matches;
        if (motion.matches || document.hidden) return;
        initialize();
        if (ready) {resize(); if(playing) frame=requestAnimationFrame(landscapeFrame);}
    }
    canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault(); ready=false; panel.hidden=true; cancelAnimationFrame(frame);
    });
    canvas.addEventListener('webglcontextrestored',resume);
    window.addEventListener('resize',resize);
    motion.addEventListener('change',resume);
    document.addEventListener('visibilitychange',resume);
    // Hold B to compare with the still background.
    window.addEventListener('keydown',e=>{
        if (e.code==='KeyB' && !e.metaKey && !e.ctrlKey && !e.altKey) panel.style.visibility='hidden';
    });
    window.addEventListener('keyup',e=>{if(e.code==='KeyB') panel.style.visibility='';});
    window.addEventListener('blur',()=>panel.style.visibility='');
    resume();
    return () => {
        playing=true;
        if (ready && !motion.matches && !document.hidden) frame=requestAnimationFrame(landscapeFrame);
    };
}

// Snow and distant points of light move independently of the steady camera.
function startWinterBackdrop(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width, height, frame;
    let last = -Infinity;
    let seed = 251226;
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    const snow = Array.from({ length: 315 }, () => ({
        x: random(), y: random(), phase: random() * 6.28, size: 0.34 + 2.2 * random() ** 3,
        speed: 0.48 + random() * 0.6, near: random() < 0.065
    }));
    const stars = Array.from({ length: 82 }, () => ({
        x: random(), y: random() * 0.56, phase: random() * 6.28,
        size: 0.48 + random() ** 4 * 4.2
    }));

    const flake = document.createElement('canvas');
    flake.width = flake.height = 48;
    const brush = flake.getContext('2d');
    const gradient = brush.createRadialGradient(24, 24, 0, 24, 24, 24);
    gradient.addColorStop(0, '#fffaf8');
    gradient.addColorStop(0.17, '#fff8efcc');
    gradient.addColorStop(0.47, '#ffe6ec42');
    gradient.addColorStop(1, '#ffdaef00');
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 48, 48);

    // Cache a few different sixfold crystals at high resolution for soft edges.
    const crystals = [0,1,2,3].map(kind => {
        const tile = document.createElement('canvas');
        tile.width = tile.height = 96;
        const pen = tile.getContext('2d');
        pen.translate(48,48);
        pen.strokeStyle = kind%2 ? '#fffcff' : '#f1f9ff';
        pen.lineCap = pen.lineJoin = 'round';
        pen.lineWidth = [4.9,5.6,4.6,4.8][kind];
        function twig(y,len) {
            pen.moveTo(-len,-y-len*.88);
            pen.lineTo(0,-y);
            pen.lineTo(len,-y-len*.88);
        }
        pen.beginPath();
        for(let arm=0;arm<6;arm++) {
            pen.moveTo(0,0);
            pen.lineTo(0,-40);
            twig([24,21,27,23][kind],[12,14,10,13][kind]);
            if(kind===0 || kind===2) twig(14,8);
            if(kind===3) twig(32,6);
            if(kind===1 || kind===3) {
                pen.moveTo(0,-11);
                pen.lineTo(9.526,-5.5);
            }
            pen.rotate(Math.PI/3);
        }
        pen.stroke();
        return tile;
    });
    // Soft ice grains, then a separate shallow-focus pass in front of the tree.
    const ice = document.createElement('canvas');
    ice.width=ice.height=40;
    const pencil=ice.getContext('2d');
    const glow=pencil.createRadialGradient(20,20,0,20,20,20);
    glow.addColorStop(0,'#ffffff');
    glow.addColorStop(.26,'#f9fbfff2');
    glow.addColorStop(.54,'#f6f9ff90');
    glow.addColorStop(.80,'#f8faff22');
    glow.addColorStop(1,'#f6fbff00');
    pencil.fillStyle=glow;
    pencil.fillRect(0,0,40,40);
    const layer=document.createElement('div');
    layer.setAttribute('aria-hidden','true');
    layer.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:1';
    const nearCanvas=layer.appendChild(document.createElement('canvas'));
    nearCanvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
    canvas.parentElement.appendChild(layer);
    const front=nearCanvas.getContext('2d');
    function makeLayer(n,depth) {
        return Array.from({length:n},(_,i)=>{
            const z=random(), detail=depth===1 && i%9===0, blur=depth===2 && i%4===0;
            const size=depth===0 ? 1.65+z*2.25 : depth===1 ? (detail?6.2+z*3.5:3.2+z*3.3)
                       : (blur?13+z*12:4.9+z*4.8);
            const speed=depth===0 ? 10+z*15 : depth===1 ? 27+z*25 : 52+z*41;
            const opacity=depth===0 ? .32+.44*random() : depth===1 ? .55+.40*random()
                         : blur ? .12+.18*random() : .28+.37*random();
            return {
                x:random(),y:random(),phase:random()*6.283,turn:(random()-.5)*.82,
                drift:.35+.43*random(),weight:.65+.6*random(),speed,size,opacity,
                detail,sprite:detail?crystals[i%4]:blur?flake:ice
            };
        });
    }
    const banks=[makeLayer(1350,0), makeLayer(550,1), makeLayer(148,2)];
    // Only a few nearer crystals cross the frame between the fine flurries.
    // Each pass starts above the viewport and finishes below it.
    const passes = [0, 5.7, 11, 24, 32.8, 38.2];
    function passingCrystals(t,portrait,breeze) {
        const period=52;
        const now=t+6.8;
        for(let i=0;i<passes.length;i++) {
            if(portrait && i%2) continue;
            const start=now-passes[i];
            const cycle=Math.floor(start/period);
            const age=start-cycle*period;
            const k=i+cycle*passes.length;
            const duration=9.6+1.3*Math.cos(k*4.13);
            if(age>=duration) continue;
            const progress=age/duration;
            const phase=k*2.4+age*.67;
            const lane=.5+.34*Math.sin(1.31+k*2.24);
            const x=width*(lane+.09*(progress-.5))+.8*breeze+15*Math.sin(phase);
            const y=(height+48)*progress-24+3*Math.sin(1.8*phase);
            const scale=portrait ? .87 : 1;
            const size=scale*(17.6+1.9*Math.sin(1.67*k));
            const dx=portrait?(x/width-.5)/.5:(x/width-.219)/.18;
            const dy=portrait?(y/height-.19)/.11:(y/height-.414)/.23;
            const clear=Math.min(1,Math.max(.25,(Math.max(Math.abs(dx),Math.abs(dy))-.62)*2.3));
            front.save();
            front.translate(x,y);
            front.rotate(k+age*.21+.4*Math.sin(phase));
            front.scale(.86+.13*Math.cos(phase),1);
            front.globalAlpha=.16*clear;
            front.drawImage(ice,-size*.58,-size*.58,size*1.16,size*1.16);
            front.globalAlpha=(.68+.12*Math.sin(phase))*clear;
            front.drawImage(crystals[(k+1)&3],-size*.5,-size*.5,size,size);
            front.restore();
        }
    }
    function winterSnow(t) {
        const portrait=width<=height;
        const scale=Math.min(1.1,Math.max(.79,Math.min(width/1280,height/820)));
        const density=Math.min(1.75,Math.max(.24,width*height/(1220000*scale*scale)));
        const spanX=width+64,spanY=height+64;
        const breeze=17*Math.sin(.39*t)+8*Math.sin(.86*t+.7);
        front.clearRect(0,0,width,height);
        for(let depth=0;depth<3;depth++){
            const bank=banks[depth], pen=depth===2?front:ctx;
            const count=Math.min(bank.length,Math.ceil([695,249,68][depth]*density));
            const reach=scale*[.45,.93,1.52][depth];
            for(let i=0;i<count;i++){
                const s=bank[i], sway=s.drift*t+s.phase;
                const drop=t*s.speed*scale+reach*3.2*Math.sin(sway*1.39);
                const y=(s.y*spanY+drop+spanY)%spanY-32;
                const x=(s.x*spanX+drop*.17+reach*(breeze*s.weight+13*Math.sin(sway)+4*Math.sin(sway*1.67))+spanX)%spanX-32;
                if(x < -15 || x>width+15 || y < -15 || y>height+15)continue;
                const nx=x/width,ny=y/height;
                // Broad drifting flurries have soft gaps and different travel times at each depth.
                const patch=.51+.29*Math.sin(8*nx+4.7*ny-t*(.24+.08*depth)+depth)
                               +.18*Math.sin(15*nx-6.4*ny+.19*t+depth*1.75)
                               +.10*Math.cos(5*nx+11*ny-t*.42);
                const flow=Math.min(1,Math.max(.08,patch*1.35-.14));
                const dx=portrait?(nx-.5)/.5:(nx-.219)/.18;
                const dy=portrait?(ny-.19)/.11:(ny-.414)/.23;
                const clear=Math.min(1,Math.max(.29,(Math.max(Math.abs(dx),Math.abs(dy))-.62)*2.3));
                pen.globalAlpha=s.opacity*clear*(.15+.85*flow)*(.89+.11*Math.cos(sway*1.24));
                const size=s.size*scale;
                if(s.detail){
                    pen.save();
                    pen.translate(x,y);
                    pen.rotate(s.phase+t*s.turn+.32*Math.sin(sway));
                    pen.scale(.78+.21*Math.cos(sway*1.34),1);
                    pen.drawImage(s.sprite,-size*.5,-size*.5,size,size);
                    pen.restore();
                }else{
                    pen.drawImage(s.sprite,x-size*.46,y-size*.54,size*.92,size*1.08);
                }
            }
        }
        front.globalAlpha=1;
        passingCrystals(t,portrait,breeze);
    }

    function render(time) {
        ctx.clearRect(0, 0, width, height);
        const density = Math.min(1, Math.max(0.44, width / 1150));
        for (let i = 0; i < stars.length * density; i++) {
            const star = stars[i];
            const pulse = 0.5 + 0.5 * Math.sin(time * 1.37 + star.phase);
            const x = star.x * width, y = star.y * height, r = star.size * (0.83 + pulse * 0.34);
            ctx.globalAlpha = 0.25 + 0.6 * pulse;
            ctx.fillStyle = '#fff2d5';
            if (r < 1.85) {
                ctx.fillRect(x, y, r, r);
                continue;
            }
            ctx.drawImage(flake, x - r * 2.5, y - r * 2.5, r * 5, r * 5);
            ctx.beginPath();
            ctx.moveTo(x, y - r * 1.45);
            ctx.quadraticCurveTo(x + 0.23, y - 0.35, x + r, y);
            ctx.quadraticCurveTo(x + 0.23, y + 0.35, x, y + r * 1.45);
            ctx.quadraticCurveTo(x - 0.23, y + 0.35, x - r, y);
            ctx.quadraticCurveTo(x - 0.23, y - 0.35, x, y - r * 1.45);
            ctx.fill();
        }
        for (let i = 0; i < snow.length * density; i++) {
            const dot = snow[i];
            const fall = time * dot.speed * (10 + dot.size * 6);
            const x = (dot.x * (width + 60) + 18 * Math.sin(dot.phase + time * 0.47) + fall * 0.18) % (width + 60) - 30;
            const y = (dot.y * (height + 40) + fall) % (height + 40) - 20;
            ctx.globalAlpha = (dot.near ? 0.22 : 0.62) * (0.7 + 0.28 * Math.sin(dot.phase + time));
            const size = dot.size * (dot.near ? 5.8 : 2.2);
            if (size > 2) ctx.drawImage(flake, x - size, y - size, size * 2, size * 2);
            else {
                ctx.fillStyle = '#fff5fa';
                ctx.fillRect(x, y, size, size);
            }
        }
        winterSnow(time);
        ctx.globalAlpha = 1;
    }

    function resize() {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        const ratio = Math.min(1.5, window.devicePixelRatio || 1);
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        nearCanvas.width=canvas.width; nearCanvas.height=canvas.height;
        front.setTransform(ratio,0,0,ratio,0,0);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        render(performance.now() / 1000);
    }
    function snowfall(now) {
        if (now - last >= 1000 / 30 - .6) {
            last = now;
            render(now / 1000);
        }
        frame = requestAnimationFrame(snowfall);
    }
    let playing=false;
    function setMotion() {
        if(!playing)return;
        cancelAnimationFrame(frame);
        if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(snowfall);
    }
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', setMotion);
    reduced.addEventListener('change', setMotion);
    resize();
    return () => {playing=true; setMotion();};
}
