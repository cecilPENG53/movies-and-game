in vec2 uv;
out vec4 pixel;
float waves(vec2 p){
 float t=clock*.25;
 mat2 m=mat2(.82,.57,-.57,.82);
 vec2 a=vec2(p.x*.62,p.y*1.12);
 float x=noise(a*.18-t*.27)*1.21;
 a=m*a;
 x+=noise(a*.67+t*.74)*.47;
 a=m*a;
 x+=noise(a*1.6-t*1.15)*.19;
 x+=noise(a*vec2(4.3,7.1)+t*1.72)*.067;
 return x;
}
void main(){
 vec3 d=ray(uv);
 if(d.y>=-.0005)discard;
 float l=-eye.y/d.y;
 if(l>4900.)discard;
 vec3 p=eye+l*d;
 float swell=0.;
 if(l<282.){
  for(int j=0;j<3;j++){
   vec2 q=p.xz;
   float f=noise(q*vec2(.065,.229)-clock*.29)-.5;
   swell=(.245*sin(dot(q,vec2(.233,.43))-clock*1.11)+.086*cos(dot(q,vec2(.78,-.44))-clock*1.62)+f*.354)*(1.-smoothstep(96.,282.,l));
   p=eye+d*((swell-eye.y)/d.y);
  }
  l=distance(eye,p);
 }
 vec4 clip=proj(p);
 gl_FragDepth=clip.z/clip.w*.5+.5;
 float e=.041+min(.85,l*.001);
 float c=waves(p.xz);
 vec3 n=normalize(vec3(c-waves(p.xz+vec2(e,0.)),e*2.7,c-waves(p.xz+vec2(0.,e))));
 n.xz-=vec2(.043,.095)*cos(dot(p.xz,vec2(.233,.43))-clock*1.11)*(1.-smoothstep(96.,282.,l));
 n=normalize(n);
 float fre=.036+.89*pow(1.-sat(dot(n,-d)),4.);
 vec3 a=reflect(d,n);
 vec2 q=uv*.5+.5+vec2(dot(n,R),dot(n,F))*.22;
 vec3 sky=texture(mirror,clamp(q,.001,.999)).rgb;
 vec3 b=vec3(.007,.046,.061)*(.75+.75*c)+vec3(.02,.14,.173)*max(swell,0.);
 float spec=pow(sat(dot(a,sun)),754.);
 float streak=pow(sat(dot(a,sun)),78.);
 float vis=shad(p,vec3(0.,1.,0.));
 float fog=fogAmount(p,l);
 vec3 col=mix(air(p,d,l,b),sky,fre*.89+.078);
 col+=vis*(1.-fog)*hot*(spec*11.+streak*.35);
 float foam=pow(smoothstep(1.09,1.58,c),3.)*.126;
 float spray=noise(p.xz*3.43+clock*.18);
 float steelEdge=abs(length(p.xz-vec2(0.,55.))-65.);
 float ripple=exp(-steelEdge*.33)*noise(p.xz*.94+clock*.33);
 foam+=.66*ripple*smoothstep(.19,.77,spray);
 foam+=.39*smoothstep(.24,.53,swell)*spray*spray;
 col+=vec3(.55,.78,.91)*foam*(1.-fog);
 col+=plasma*(charge+.05)*exp(-abs(p.x)*.019-abs(p.z+350.)*.024)*(.31+c*.34);
 pixel=vec4(col,1.);
}
