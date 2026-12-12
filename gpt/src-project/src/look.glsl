in vec2 uv;
out vec4 pixel;
uniform sampler2D screenMap,zMap,haze1,haze2,haze3;
uniform float exposure;
float zDepth(vec2 p){return .08/(1.00001143-texture(zMap,p).r);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715)))+fract(dot(fract(p*vec2(.117,.317)),fract(p.yx*vec2(.719,.0211)))*39.047));}
vec3 film(vec3 x){
 x=max(x-.003,0.);
 vec3 v=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
 return pow(clamp(v,.0,1.),vec3(.465));
}
void main(){
 vec2 a=uv*.5+.5;vec2 dx=1./res;
 vec3 d=ray(uv);
 float rng=hash(gl_FragCoord.xy+mod(clock,10.)*100.);
 float z=zDepth(a);
 vec3 p=eye+z*d/dot(d,F);
 vec3 c=texture(screenMap,a).rgb;
 vec2 fringe=uv*dot(uv,uv)*.46*dx;
 c.r=mix(c.r,texture(screenMap,a+fringe).r,.56);
 c.b=mix(c.b,texture(screenMap,a-fringe).b,.56);
 vec3 aa=(texture(screenMap,a+vec2(.76,0.)*dx).rgb+texture(screenMap,a-vec2(.76,0.)*dx).rgb+texture(screenMap,a+vec2(0.,.76)*dx).rgb+texture(screenMap,a-vec2(0.,.76)*dx).rgb)*.25;
 c=mix(c,aa,.26*smoothstep(.021,.31,length(c-aa)));
 if(z<850.){
  float s=0.;float range=clamp(z*.033,.8,4.6);vec2 q=vec2(1.,.0)*turn(rng*1.2);
  for(int i=0;i<6;i++){
   vec2 off=q*min(.06,range/(z*plane.y))*(.11+float(i)*.063)*vec2(plane.y/plane.x,1.);
   float e=z-zDepth(a+off);float f=z-zDepth(a-off);
   s+=sat(e/range*5.)*sat(1.-abs(e)/range)*sat(1.+f/range*6.)+sat(f/range*5.)*sat(1.-abs(f)/range)*sat(1.+e/range*6.);
   q=turn(1.96)*q;
  }
  c*=max(.39,1.-.132*s);
 }
 vec3 nearB=texture(haze1,a).rgb,midB=texture(haze2,a).rgb,farB=texture(haze3,a).rgb;
 c+=.21*nearB+.195*midB+.128*farB;
 // diffused shafts through structures
 vec4 sc=proj(eye+sun*900.);
 vec2 light=sc.xy/sc.w;
 float delta=length((uv-light)*vec2(plane.x/plane.y,1.));
 if(sc.w>.0 && delta<3.){
  float v=0.;
  for(int i=0;i<16;i++){
   vec2 sampleUV=mix(a,light*.5+.5,(float(i)+rng)*.039);
   v+=smoothstep(620.,2300.,zDepth(sampleUV));
  }
  c+=hot*v*.0024/(.065+delta*delta);
  vec3 flare=texture(haze2,clamp(light*.5+.5,0.,1.)).rgb;
  c+=hot*min(1.,flare.r)*(.23*exp(-abs(uv.y-light.y)*106.-abs(uv.x-light.x)*2.2)+.016*exp(-length(uv+light*.49)*8.));
 }
 // Integrate low, advected sea fog against the same light-space depth map as the structures
 if(min(p.y,eye.y)<155.){
  float travel=min(length(p-eye),960.);
  float glow=0.,mist=0.;
  for(int i=0;i<17;i++){
   float l=travel*(float(i)+rng)/17.;
   vec3 e=eye+d*l;
   float bank=max(0.,1.-abs(e.y-24.)/93.);
   vec2 x=(e.xz+vec2(clock*3.8,e.y*1.4))*.009;
   float steam=pow(sat(noise(x)*.8+noise(x*3.1)*.42-.178),2.);
   vec3 s=shadowCoord(e)*.5+.5;
   float light=texture(depthMap,s);
   float mass=bank*bank*steam*travel*.000099;
   glow+=mass*light;
   mist+=mass;
  }
  c=mix(c,vec3(.146,.243,.314),clamp(mist,.0,.52));
  c+=glow*(vec3(.23,.295,.32)+hot*(.47+pow(viewSun(d),9.)*2.74));
 }
 // a spherical caustic forming inside the return gate
 float along=dot(core-eye,d);
 float radius=length(cross(core-eye,d));
 if(along>0. && radius<188. && z>along*dot(d,F)-85.){
  float k=radius/122.;
  vec3 n=(eye+d*along-core)/122.;
  float theta=atan(n.y,n.x);
  float pulse=clock*.35;
  float spiral=fbm(turn(pulse+.95*k)*n.xy*vec2(5.,4.)+vec2(pulse*.46,k*10.));
  float ripple=exp(-abs(k-.83+.05*sin(theta*3.+pulse)-spiral*.19)*39.);
  float field=(.49+spiral*1.54)*exp(-2.8*k*k)+ripple*(.39+spiral*.97);
  float wave=.14*pow(abs(sin(28.*k+spiral*9.-pulse*13.)),4.);
  float intensity=charge*smoothstep(1.12,.73,k)*smoothstep(.0,82.,along);
  c+=mix(plasma,vec3(.87,.98,1.),pow(1.-sat(k),5.))*intensity*(field+wave+pow(charge,5.)*5.*exp(-k*4.));
 }
 if(release>=0.&&release<12.){
  float ring=mod(release*157.,720.);
  float distCore=length(p-core);
  float pulse=exp(-abs(distCore-ring)*.11);
  c+=vec3(.29,1.,.91)*pulse*1.91*(1.-smoothstep(400.,720.,ring));
  float wave=pow(sat(1.-abs(radius-.5*ring)*.067),3.);
  if(along>0.&&z>along*dot(d,F)-16.)c+=vec3(.52,.93,.97)*wave*.8;
 }
 c*=.34*exposure*(1.-.2*dot(uv*vec2(.75,.88),uv*vec2(.75,.88)));
 c=film(c);
 c=mix(c,vec3(.85,.95,1.)*c,.055);
 float l=dot(c,vec3(.25,.68,.07));
 c=mix(vec3(l),c,1.018);
 c=(c-.26)*1.104+.26;
 c+=vec3(.019,.028,.035)*pow(1.-l,3.);
 c+=(rng-.5)*(.026+.011*l);
 pixel=vec4(c,1.);
}
