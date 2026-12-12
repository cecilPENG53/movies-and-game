'use strict';
const $=q=>document.querySelector(q),canvas=$('#world');
const G=canvas.getContext('webgl2',{alpha:false,depth:true,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
if(!G){$('#loadingText').textContent='请用开启硬件加速、支持 WebGL 2 的浏览器打开。';throw Error('WebGL2 required')}
const pi=Math.PI,tau=pi*2,deg=pi/180,{max,min,cos,sin,abs,pow,sqrt,hypot,atan2,floor}=Math,
 clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(x,y,t)=>x+(y-x)*t,smooth=t=>clamp(t)**2*(3-2*clamp(t)),ease=(a,b,x)=>smooth((x-a)/(b-a)),
 mul=(v,k)=>v.map(x=>x*k),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)),
 len=a=>hypot(...a),unit=v=>mul(v,1/(len(v)||1)),cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
 X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0],ID=[X,Y,Z],rx=a=>[X,[0,cos(a),sin(a)],[0,-sin(a),cos(a)]],ry=a=>[[cos(a),0,-sin(a)],Y,[sin(a),0,cos(a)]],rz=a=>[[cos(a),sin(a),0],[-sin(a),cos(a),0],Z],
 transform=(m,[x,y,z])=>[m[0][0]*x+m[1][0]*y+m[2][0]*z,m[0][1]*x+m[1][1]*y+m[2][1]*z,m[0][2]*x+m[1][2]*y+m[2][2]*z],mm=(a,b)=>b.map(v=>transform(a,v));
let seed=1281;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const sun=unit([-.49,.241,-.88]),lightX=unit(cross(sun,Y)),lightY=cross(lightX,sun);
function cam(p,target,fov=55,roll=0){
 const f=unit(sub(target,p)),r=unit(cross(f,Y)),u=cross(r,f);
 return {p,F:f,R:add(mul(r,cos(roll)),mul(u,sin(roll))),U:add(mul(u,cos(roll)),mul(r,-sin(roll))),fov,roll}
}
const ext=G.getExtension('EXT_color_buffer_float'),hdr=ext?G.RGBA16F:G.RGBA8;
const vert=`out vec2 uv;
void main(){uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(uv,0.,1.);}`;
const meshV=`layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec3 C;layout(location=3)in vec3 T;
out vec3 pos,normal,tint,hullPos,hullN;out vec2 st;flat out int kind;
void main(){pos=rot*(P-pivot)+pivot+offset;normal=rot*N;hullN=N;hullPos=P;tint=C;kind=int(T.x+.2);st=T.yz;gl_Position=proj(pos);}`;
let active;
function program(v,f){
 const p=G.createProgram();
 for(const [type,s] of [[G.VERTEX_SHADER,v],[G.FRAGMENT_SHADER,f]]){
  const h=G.createShader(type);G.shaderSource(h,'#version 300 es\n'+src.common+'\n'+s);G.compileShader(h);
  if(!G.getShaderParameter(h,G.COMPILE_STATUS)) throw Error(G.getShaderInfoLog(h));
  G.attachShader(p,h);
 }
 G.linkProgram(p);if(!G.getProgramParameter(p,G.LINK_STATUS))throw Error(G.getProgramInfoLog(p));
 let loc={};for(let i=0;i<G.getProgramParameter(p,G.ACTIVE_UNIFORMS);i++){let u=G.getActiveUniform(p,i);loc[u.name]=[G.getUniformLocation(p,u.name),u.type]}
 return {p,loc};
}
function uniform(values){
 for(let k in values){
  if(!active.loc[k])continue;
  let [l,t]=active.loc[k],v=values[k];
  if(t===G.FLOAT)G.uniform1f(l,v);
  else if(t===G.FLOAT_VEC3)G.uniform3fv(l,v);
  else if(t===G.FLOAT_VEC2)G.uniform2fv(l,v);
  else if(t===G.FLOAT_MAT3)G.uniformMatrix3fv(l,false,v.flat());
  else G.uniform1i(l,v);
 }
}
let globalU={};
function use(pr,local={}){G.useProgram(pr.p);active=pr;uniform(globalU);uniform(local)}
function bind(i,t){G.activeTexture(G.TEXTURE0+i);G.bindTexture(G.TEXTURE_2D,t)}
function texture(w,h,format,data=null,mip=false,shadow=false){
 const t=G.createTexture(),a=G.TEXTURE_2D,depth=format===G.DEPTH_COMPONENT24;bind(0,t);
 G.texParameteri(a,G.TEXTURE_WRAP_S,mip?G.REPEAT:G.CLAMP_TO_EDGE);G.texParameteri(a,G.TEXTURE_WRAP_T,mip?G.REPEAT:G.CLAMP_TO_EDGE);
 let mag=depth&&!shadow?G.NEAREST:G.LINEAR;
 G.texParameteri(a,G.TEXTURE_MAG_FILTER,mag);G.texParameteri(a,G.TEXTURE_MIN_FILTER,mip?G.LINEAR_MIPMAP_LINEAR:mag);
 if(shadow){G.texParameteri(a,G.TEXTURE_COMPARE_MODE,G.COMPARE_REF_TO_TEXTURE);G.texParameteri(a,G.TEXTURE_COMPARE_FUNC,G.LEQUAL)}
 if(data&&data.width)G.texImage2D(a,0,format,G.RGBA,G.UNSIGNED_BYTE,data);
 else G.texImage2D(a,0,format,w,h,0,depth?G.DEPTH_COMPONENT:format===G.R8?G.RED:G.RGBA,depth?G.UNSIGNED_INT:format===G.RGBA16F?G.HALF_FLOAT:G.UNSIGNED_BYTE,data);
 if(mip)G.generateMipmap(a);return t
}
function target(w,h,type=0){
 w=Math.ceil(w);h=Math.ceil(h);
 let f=G.createFramebuffer(),c=type==2?null:texture(w,h,hdr),z=type?texture(w,h,G.DEPTH_COMPONENT24,null,false,type==2):null;
 G.bindFramebuffer(G.FRAMEBUFFER,f);
 if(c)G.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,c,0);
 else {G.drawBuffers([G.NONE]);G.readBuffer(G.NONE)}
 if(z)G.framebufferTexture2D(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.TEXTURE_2D,z,0);
 if(G.checkFramebufferStatus(G.FRAMEBUFFER)!==G.FRAMEBUFFER_COMPLETE)throw Error('显卡无法建立场景缓冲区');
 return {f,c,z,w,h};
}
function dest(t){G.bindFramebuffer(G.FRAMEBUFFER,t?t.f:null);G.viewport(0,0,t?t.w:canvas.width,t?t.h:canvas.height)}
function quad(){G.bindVertexArray(null);G.drawArrays(G.TRIANGLES,0,3)}
const shaders={};
function compile(){
 shaders.mesh=program(meshV,src.mesh);
 shaders.shadow=program('layout(location=0)in vec3 P;void main(){gl_Position=vec4(shadowCoord(P),1.);}','void main(){}');
 for(let name of ['sky','ocean','look'])shaders[name]=program(vert,src[name]);
 shaders.blur=program(vert,`in vec2 uv;uniform sampler2D screenMap;uniform float threshold;out vec4 pixel;
 void main(){
 vec2 d=.79/vec2(textureSize(screenMap,0));vec2 a=uv*.5+.5;
 vec3 c=(texture(screenMap,a+d).rgb+texture(screenMap,a-d).rgb+texture(screenMap,a+d*vec2(-1.,1.)).rgb+texture(screenMap,a+d*vec2(1.,-1.)).rgb)*.25;
 pixel=vec4(max(vec3(0.),c-threshold),1.);}`);
 shaders.motes=program(`out float value;out vec3 tone;uniform highp sampler2D zMap;
 vec3 hsh(float k){return fract(sin(vec3(k,k+.832,k+2.14))*vec3(3278.,17874.,1321.));}
 void main(){
 float id=float(gl_VertexID);
 vec3 q=hsh(id*.717);
 vec3 p=eye+mod(q*96.-eye+clock*vec3(1.2+q.x,-.69-q.y*.62,.26),96.)-48.;
 p.x+=sin(clock*.52+q.y*345.);
 vec3 a=p-eye;float l=length(a);value=.45*(1.-smoothstep(20.,48.,l));tone=vec3(.66,.836,1.);
 if(id>6500.){
  float h=fract(q.y+clock*.034);
  float r=11.+q.z*22.;float theta=q.x*6.28+clock*.28;
  p=vec3(r*cos(theta),h*118.+11.,55.+r*sin(theta));
  value=2.2*(1.-h);tone=plasma;l=length(p-eye);
 }
 vec4 c=proj(p);
 gl_Position=c;gl_PointSize=clamp(res.y*(id>6500.?.33:.066)/l,1.,6.);
 if(texture(zMap,c.xy/c.w*.5+.5).r<c.z/c.w*.5+.5-.000002)value=0.;
 }`,`in float value;in vec3 tone;out vec4 pixel;
 void main(){pixel=vec4(tone*value*max(0.,1.-length(gl_PointCoord-.5)*2.),1.);}`);
}
let world=[],shadow,rt,ref,glows=[],texs=[];
function upload(v,i,move=null){
 const vao=G.createVertexArray();G.bindVertexArray(vao);
 let b=G.createBuffer();G.bindBuffer(G.ARRAY_BUFFER,b);G.bufferData(G.ARRAY_BUFFER,v instanceof Float32Array?v:new Float32Array(v),G.STATIC_DRAW);
 for(let k=0;k<4;k++){G.enableVertexAttribArray(k);G.vertexAttribPointer(k,3,G.FLOAT,false,48,k*12)}
 b=G.createBuffer();G.bindBuffer(G.ELEMENT_ARRAY_BUFFER,b);G.bufferData(G.ELEMENT_ARRAY_BUFFER,i instanceof Uint32Array?i:new Uint32Array(i),G.STATIC_DRAW);
 world.push({vao,count:i.length,move});G.bindVertexArray(null)
}
function drawMeshes(shadowPass,t){
 for(let m of world){
  if(shadowPass&&m.move)continue;
  if(!shadowPass)uniform(m.move?m.move(t):{offset:O,pivot:O,rot:ID});
  G.bindVertexArray(m.vao);G.drawElements(G.TRIANGLES,m.count,G.UNSIGNED_INT,0)
 }
 G.bindVertexArray(null)
}
function resize(w,h){
 if(rt&&canvas.width===w&&canvas.height===h)return;
 for(let t of [rt,ref,...glows])if(t){G.deleteTexture(t.c);G.deleteTexture(t.z);G.deleteFramebuffer(t.f)}
 canvas.width=w;canvas.height=h;rt=target(w,h,1);ref=target(w*.47,h*.47,1);glows=[2,4,8,16,32].map(x=>target(w/x,h/x));
}
async function startup(){
 compile();
 const images=await Promise.all(materials.map(async data=>{let i=new Image();i.src='data:image/jpeg;base64,'+data;await i.decode();return i}));
 const field=new Uint8Array(512*512);for(let i=0;i<field.length;i++)field[i]=rand()*256;
 texs=[texture(512,512,G.R8,field,true),...images.map(i=>texture(0,0,G.RGBA8,i,true))];
 const label=document.createElement('canvas');label.width=1024;label.height=1024;
 let ctx=label.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,1024,1024);ctx.fillStyle='#fff';
 ['07   /   HAVEN','02   /   ARRAY','03   /   ECHO','04   /   TIDE','↗    07    ↗','KEEP  CLEAR','T I D A L','≡    47    ≡'].forEach((x,i)=>{ctx.font='bold 106px Bahnschrift, Arial';ctx.textAlign='center';ctx.fillText(x,512,128*i+103,958)});
 texs.push(texture(0,0,G.RGBA8,label,true));
 terrain();complexes();
 shadow=target(min(4096,G.getParameter(G.MAX_TEXTURE_SIZE)),min(4096,G.getParameter(G.MAX_TEXTURE_SIZE)),2);
 globalU={sun,lightX,lightY};
 dest(shadow);G.enable(G.DEPTH_TEST);G.clear(G.DEPTH_BUFFER_BIT);use(shaders.shadow);drawMeshes(true,0);
 console.log('triangles',world.reduce((n,m)=>n+m.count/3,0));
}
function render(view,t,charge=0,flash=0,exposure=.89,sweep=-10,links=0,release=-1){
 let w=rt.w,h=rt.h,half=Math.tan(view.fov*deg*.5);
 texs.forEach((tex,i)=>bind(i>5?20-i:i,tex));bind(6,shadow.z);
 globalU={eye:view.p,R:view.R,F:view.F,U:view.U,plane:[half*w/h,half],res:[w,h],clock:t,charge,flash,exposure,sweep,links,release,sun,lightX,lightY,noiseMap:0,stone:1,stoneN:2,iron:4,ironN:5,stencil:13,metalPBR:14,depthMap:6,mirror:7,screenMap:8,zMap:9,haze1:10,haze2:11,haze3:12,flip:1};
 function pass(fbo,flip){
  dest(fbo);
  let o={flip};for(let key of ['eye','R','F','U']){let [x,y,z]=globalU[key];o[key]=[x,y*flip,z]}
  G.clear(G.DEPTH_BUFFER_BIT);G.disable(G.DEPTH_TEST);use(shaders.sky,o);quad();
  G.enable(G.DEPTH_TEST);use(shaders.mesh,o);drawMeshes(false,t)
 }
 pass(ref,-1);pass(rt,1);bind(7,ref.c);use(shaders.ocean);quad();
 G.disable(G.DEPTH_TEST);
 // soft motes are depth tested against opaque geometry
 G.framebufferTexture2D(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.TEXTURE_2D,null,0);
 bind(9,rt.z);
 G.enable(G.BLEND);G.blendFunc(G.ONE,G.ONE);use(shaders.motes);G.drawArrays(G.POINTS,0,10000);G.disable(G.BLEND);
 G.framebufferTexture2D(G.FRAMEBUFFER,G.DEPTH_ATTACHMENT,G.TEXTURE_2D,rt.z,0);
 let pre=rt;
 for(let b of glows){dest(b);bind(8,pre.c);use(shaders.blur,{threshold:pre===rt?(ext?.68:.53):0});quad();pre=b}
 dest(null);bind(8,rt.c);bind(10,glows[1].c);bind(11,glows[3].c);bind(12,glows[4].c);use(shaders.look);quad()
}
