in vec3 pos,normal,tint,hullPos,hullN;
in vec2 st;
flat in int kind;
out vec4 pixel;
vec3 tex3(sampler2D sm,vec3 q,vec3 w){
 return texture(sm,q.zy).rgb*w.x+texture(sm,q.xz).rgb*w.y+texture(sm,q.xy).rgb*w.z;
}
vec3 normal3(sampler2D sm,vec3 q,vec3 w,vec3 n){
 vec2 a=texture(sm,q.zy).rg*2.-1.;vec2 b=texture(sm,q.xz).rg*2.-1.;vec2 c=texture(sm,q.xy).rg*2.-1.;
 return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c,0.)*w.z;
}
vec3 local(vec3 q,vec3 n,vec3 color,vec3 light,float range){
 vec3 L=light-q;return color*(.12+.88*sat(dot(n,normalize(L))))/(.062+dot(L,L)/(range*range));
}
void main(){
 if(flip<0. && pos.y<-.1)discard;
 vec3 delta=pos-eye;float dist=length(delta);vec3 d=delta/dist;vec3 n=normalize(normal);
 float occl=1.;float shine=.11;float gloss=25.;vec3 base=tint;
 vec3 em=vec3(0.);
 if(kind==0){
  vec3 w=pow(abs(n),vec3(5.));w/=max(.00001,w.x+w.y+w.z);
  vec3 p=pos*.035;
  float detail=tex3(stone,p,w).r;
  float coarse=texture(stone,pos.xz*.0057).r;
  vec3 dent=normal3(stoneN,p,w,n);
  vec3 nf=normalize(n+dent*.96);
  float alt=smoothstep(1.,110.,pos.y);
  float snow=smoothstep(.695,.898,n.y*.36+nf.y*.47+alt*.33+coarse*.57+detail*.26-.214+.013*pos.y/(14.+abs(pos.y)));
  snow*=smoothstep(-.4,6.,pos.y+detail*3.);
  n=normalize(n+dent*mix(1.25,.45,snow));
  base=mix(vec3(.125,.144,.151)*pow(max(.07,detail*2.42),1.4)*(.51+coarse),vec3(.47,.625,.76)*(.69+detail*.62),snow);
  shine=.068+snow*.13;
  occl=tint.x*(.59+.68*detail);
 }else if(kind==9){
  vec3 w=pow(abs(n),vec3(4.));w/=max(.00001,w.x+w.y+w.z);
  vec3 p=pos*.185;float iceGrain=tex3(stone,p,w).r;
  vec3 dent=normal3(stoneN,p,w,n);
  n=normalize(n+dent*.38);
  float crust=smoothstep(.18,.82,iceGrain*.52+pos.y*.57+n.y*.41);
  base=mix(vec3(.053,.216,.261),vec3(.78,.94,1.06),crust)*(.69+iceGrain);
  em=vec3(.025,.112,.141)*smoothstep(-.1,.56,pos.y)*(.51+iceGrain);
  shine=.62;gloss=117.;
 }else if(kind==2 || kind==3 || kind==4 || kind==6 || kind==7 || kind==8){
  em=tint*.68;
  if(kind==3) em*=.08+.92*pow(sat(cos(clock*3.7+pos.x*.005)),14.);
  if(kind==4) em*=(.165+charge*.78)*(.71+.29*sin(clock*2.8+pos.y*.044+pos.x*.01));
  if(kind==6){em*=textureLod(stencil,st,clamp(log2(1.+dist*.019),0.,5.)).r;}
  if(kind==7) em*=.25+.75*pow(sat(cos(clock*4.-pos.z*.18)),4.);
  if(kind==8) em*=.18+charge*2.5;
  base=vec3(.015);
 }else{
  // Measured metal normal, grime and machined seams
  vec3 w=pow(abs(hullN),vec3(12.));w/=max(.00001,w.x+w.y+w.z);
  vec2 q=(hullPos.zy*w.x+hullPos.xz*w.y+hullPos.xy*w.z)*.224;
  vec3 dust=texture(iron,q).rgb;vec3 metal=texture(metalPBR,q).rgb;
  float wear=dust.r;
  vec2 nd=texture(ironN,q).rg*2.-1.;
  vec3 bump=vec3(0.,nd.y,nd.x)*w.x+vec3(nd.x,0.,nd.y)*w.y+vec3(nd,0.)*w.z;
  vec2 pan=q*vec2(.84,1.62);
  vec2 u=abs(fract(pan)-.5);
  vec2 fw=fwidth(pan);
  float join=1.-smoothstep(.003,.012+max(fw.x,fw.y)*.74,min(.5-u.x,.5-u.y));
  join*=1.-smoothstep(.015,.115,length(fw));
  float panel=textureLod(noiseMap,(floor(pan)+.5)/512.,0.).x;
  n=normalize(n+rot*bump*.52);
  base*=mix(.34,1.49,wear)*(.63+.63*panel)*metal.r*mix(1.,.21,join);
  vec2 bolt=abs(u-vec2(.439,.4))*vec2(1.,.6);
  float rivet=(1.-smoothstep(.008,.016+min(.01,length(fw)),length(bolt)))*(1.-smoothstep(.01,.045,length(fw)));
  vec2 f=fract(pan*vec2(3.,1.));
  float fine=smoothstep(.458,.494,abs(f.x-.5))*(1.-smoothstep(.012,.088,length(fw)));
  base*=1.-rivet*.87-fine*.34*step(.42,panel);
  base+=.018*dust;
  shine=.21+.63*metal.b;gloss=12.+(1.-metal.g)*178.;;
  if(kind==5){
   vec3 a=reflect(d,n);base=vec3(.011,.025,.043)+.318*fogColor(a)*sat(a.y+.33);
   base+=vec3(.44,.55,.66)*noise(a.xy*7.)*(.011+.178*sat(a.y+.15));
   vec2 b=fract(st);float lit=textureLod(noiseMap,(floor(st)+.5)/512.,0.).x;
   float frame=step(.117,min(b.x,1.-b.x))*step(.322,min(b.y,1.-b.y));
   float pane=smoothstep(.0,.039,min(min(b.x,1.-b.x),min(b.y,1.-b.y)));
   base*=mix(.21,1.,pane);
   frame*=.64+.36*smoothstep(.02,.11,abs(b.x-.5));
   frame*=.65+.35*noise(st*vec2(43.,11.));
   em=frame*step(.807,lit)*mix(vec3(.38,.78,.91),vec3(1.6,.671,.203),step(.87,lit))*(.33+2.3*fract(lit*76.));
   shine=.81;gloss=153.;
  }
 }
 float vis=shad(pos,normal);
 float cosL=sat(dot(n,sun));
 vec3 halfV=normalize(sun-d);
 float spec=pow(sat(dot(halfV,n)),gloss)*shine;
 float rim=pow(1.-sat(abs(dot(d,n))),4.);
 vec3 ambient=mix(vec3(.026,.053,.089),vec3(.231,.355,.458),sat(n.y*.54+.5))*occl;
 float interior=smoothstep(357.,389.,pos.z)*(1.-smoothstep(494.,510.,pos.z))*(1.-smoothstep(12.,20.,abs(pos.x)))*(1.-smoothstep(35.,42.,pos.y));
 ambient*=1.-interior*.78;
 vec3 lit=base*(ambient+vec3(3.9,2.321,1.38)*cosL*vis);
 lit+=vis*spec*vec3(3.3,2.21,1.35)*(.49+rim*1.95);
 lit+=vec3(.11,.19,.224)*rim*shine*(.3+sat(n.y));
 if(kind>0){
  if(pos.z>300.&&abs(pos.x)<31.){
   vec3 q=vec3(abs(pos.x),pos.y,mod(pos.z+5.,10.)-5.);
   vec3 glow=local(q,n*vec3(sign(pos.x),1.,1.),hot,vec3(10.5,20.,0.),4.)+local(q,n*vec3(sign(pos.x),1.,1.),plasma,vec3(6.,32.,0.),5.);
   lit+=glow*(base+.026)*.78;
   lit+=interior*vec3(.65,.26,.077)*pow(sat(1.-abs(q.x-8.)*.42),6.)*sat(n.y)*.57;
  }
  float gate=abs(length(pos.xy-core.xy)-130.)*.046+abs(pos.z+350.)*.053;
  lit+=plasma*base*(charge+.03)*3./(.14+gate*gate);
  float well=abs(length(pos.xz-vec2(0.,55.))-41.)*.117+abs(pos.y-13.)*.054;
  lit+=plasma*(base+.029)*1.14/(.19+well*well);
 }
 if(links>.5){
  int code=int(links+.1);
  if((code&1)!=0 && pos.z>260. && abs(pos.x)<27. && kind>1){
   float wave=sat(cos(.129*pos.z+clock*3.));
   em=mix(em,plasma*max(max(em.x,em.y),em.z)*(1.1+wave),.76);
  }
  if((code&2)!=0 && pos.x< -236. && abs(pos.z)<212.){
   float pulse=pow(sat(cos(pos.y*.2-clock*4.)),14.);
   if(kind==2)em=mix(em,plasma*5.5,.9);
   if(kind==1)em+=plasma*(.14+pulse)*.78;
  }
  if((code&4)!=0 && pos.x>192. && abs(pos.z)<223. && (kind==2||kind==5)){
   float line=pow(sat(cos(pos.y*.063-clock*1.78)),7.);
   em=mix(em,plasma*em.r*1.92,.72)+plasma*(.06+line*.95);
  }
  if((code&8)!=0 && length(pos.xz-vec2(0.,55.))<70. && kind>1){
   float pulse=cos(clock*3.+atan(pos.z-55.,pos.x)*3.)*.5+.5;
   em=mix(em,vec3(1.,.68,.24)*max(em.z,em.r),pulse);
  }
 }
 lit+=em+base*flash*vec3(.52,.79,1.);
 if(kind==1&&pos.z>260.&&abs(pos.x)<10.&&abs(pos.y-16.35)<.4&&n.y>.6){
  vec3 q=reflect(d,normalize(vec3(n.x*.35,n.y,n.z*.35)));
  vec3 roof=pos+q*(17.4/max(.01,q.y));
  vec3 side=pos+q*((11.5-sign(q.x)*pos.x)/max(.01,abs(q.x)));
  float sm=abs(mod(roof.z+5.,10.)-5.);
  float edge=abs(mod(side.z+5.,10.)-5.);
  float wet=texture(iron,pos.xz*.082).g;
  vec3 light=vec3(.61,.89,1.)*exp(-sm*2.)*step(abs(roof.x),8.)*step(356.,roof.z)*step(roof.z,505.);
  light+=hot*exp(-edge*1.8)*step(side.y,30.)*step(358.,side.z)*step(side.z,505.);
  lit+=light*(.08+.85*wet)*(.4+rim);
 }
 lit=air(pos,d,dist,lit);
 pixel=vec4(lit,1.);
}
