precision highp float;
precision highp sampler2DShadow;
uniform vec3 eye,F,R,U;
uniform vec2 plane,res;
uniform float clock,flip,charge,flash,sweep,links,release;
uniform vec3 pivot,offset;
uniform mat3 rot;
uniform vec3 sun,lightX,lightY;
uniform sampler2D noiseMap,stone,stoneN,iron,ironN,metalPBR,mirror,stencil;
uniform sampler2DShadow depthMap;
const float PI=3.14159265359;
const vec3 hot=vec3(1.,.54,.244);
const vec3 plasma=vec3(.16,.74,1.12);
const vec3 core=vec3(0.,123.,-350.);
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float noise(vec2 p){vec2 a=floor(p);vec2 b=fract(p);return textureLod(noiseMap,(a+.5+b*b*(3.-2.*b))/512.,0.).x;}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float fbm(vec2 p){
 mat2 k=mat2(1.62,1.25,-1.25,1.62);float v=.49*noise(p);p=k*p;v+=.25*noise(p);p=k*p;v+=.13*noise(p);
 p=k*p;v+=.07*noise(p);p=k*p;v+=.033*noise(p);p=k*p;v+=.019*noise(p);return v;
}
vec4 proj(vec3 p){
 vec3 q=p-eye;float z=dot(q,F);return vec4(dot(q,R)/plane.x,dot(q,U)/plane.y,z*1.00002286-.16,z);
}
vec3 ray(vec2 uv){return normalize(F+R*plane.x*uv.x+U*plane.y*uv.y);}
vec3 shadowCoord(vec3 p){p.z+=15.;return vec3(dot(p,lightX)/1090.,dot(p,lightY)/850.,-dot(p,sun)/2700.);}
float shad(vec3 p, vec3 n){
 vec3 s=shadowCoord(p+n*.46+sun*.19)*.5+.5;
 if(any(greaterThan(abs(s-.5),vec3(.499))))return 1.;
 vec2 d=vec2(.61,.29)/4096.;
 return .25*(texture(depthMap,s+vec3(d,0.))+texture(depthMap,s-vec3(d,0.))+texture(depthMap,s+vec3(-d.y,d.x,0.))+texture(depthMap,s-vec3(-d.y,d.x,0.)));
}
float viewSun(vec3 d){return max(dot(d,sun),.0);}
vec3 fogColor(vec3 d){
 float v=viewSun(d);float f=pow(v,9.);
 vec3 a=mix(vec3(.142,.244,.31),vec3(.932,.485,.214),f*.9);
 return (a+hot*pow(v,37.)*.29)*(1.+flash*.55)+plasma*.046*charge;
}
float fogAmount(vec3 p, float len){
 float y=max(p.y,0.)*.019;float q=max(eye.y,0.)*.019;float c=abs(y-q);
 float integral=(exp(-min(y,q))-exp(-max(y,q))+.00004*exp(-y))/(c+.00004);
 return 1.-exp(-len*(.0004+integral*.00122));
}
vec3 air(vec3 p, vec3 d, float dist,vec3 lit){
 float a=fogAmount(p,dist);
 float mist=0.;
 if(p.y<140. && dist>10.){
  mist=exp(-max(0.,p.y)*.047)*smoothstep(0.,270.,dist)*.49*smoothstep(.22,.76,fbm((p.xz+clock*vec2(3.,.3))*.012));
 }
 vec3 col=mix(lit,fogColor(d),sat(a+mist*(1.-a)));
 float l=clamp(dot(core-eye,d),0.,dist);
 float glow=length(eye+d*l-core);
 col+=plasma*(.055+.87*charge)*exp(-glow*.011)*smoothstep(0.,150.,dist)*(.16+.84*charge);
 col+=plasma*exp(-abs(dist-sweep)*.15)*float(sweep>0.)*.8;
 return col;
}
