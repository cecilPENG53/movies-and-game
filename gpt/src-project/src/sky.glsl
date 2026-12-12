in vec2 uv;
out vec4 pixel;
vec3 planet(vec3 d,vec3 bg){
 vec3 P=normalize(vec3(.485,.46,-.9));
 float c=dot(P,d);
 if(c<.42)return bg;
 // Eclipsed gas giant, illuminated limb and individual bands in a tilted equatorial plane
 vec3 axis=normalize(vec3(-.33,.92,.12));float r=.292;
 float b=c*c-1.+r*r;
 float hit=c-sqrt(max(0.,b));vec3 N=(hit*d-P)/r;
 float a=dot(d,axis);float v=dot(P,axis);
 vec3 col=bg;
 float alt=1.-smoothstep(.03,.5,d.y)*.77;
 if(b>0.){
  float h=dot(N,axis);vec2 w=vec2(atan(N.x,N.z)*2.,h*14.);
  float n=fbm(w+fbm(w*3.));float h1=h+n*.019+.003*fbm(w*24.);
  float stripes=.35*noise(vec2(h1*31.,.2))+.23*noise(vec2(h1*112.,.9))+.26*noise(vec2(h1*290.,8.4))+.16*n;
  float l=sat(dot(N,sun)*.83+.22);float edge=pow(sat(1.+dot(d,N)),2.7);
  vec3 gas=mix(vec3(.16,.23,.294),vec3(.96,.79,.635),smoothstep(.16,.88,stripes));
  gas=gas*(l*.9+.032)*(.54+n*.56)+vec3(.4,.75,1.)*(.075+.93*l)*edge;
  gas+=vec3(.022,.042,.059);
  col=mix(bg,gas,.91-.59*alt);
 }
 col+=vec3(.33,.53,.68)*exp(-abs(b)*210.)*(.12+sat(dot(N,sun))*.41);
 float z=v/a;vec3 q=(d*z-P)/r; float rad=length(q);
 if(z>0. && (b<0.||z<hit) && rad>1.26 && rad<2.54){
  float opa=.36*noise(vec2(rad*19.,1.))+.26*noise(vec2(rad*122.,.6))+.18*noise(vec2(rad*400.,.5))+.20;
  opa*=smoothstep(1.26,1.49,rad)*(1.-smoothstep(2.06,2.54,rad))*(1.-.86*smoothstep(.022,.016,abs(rad-1.875)));
  float shade=step(0.,-dot(q,sun))*(1.-smoothstep(.87,1.02,length(cross(q,sun))));
  col=mix(col,vec3(.814,.739,.623)*(1.-shade*.92),opa*(.81-.47*alt));
 }
 return col;
}
void main(){
 vec3 d=ray(uv);float h=max(0.,d.y);float v=viewSun(d);
 float r=length(d-sun);
 vec3 haze=fogColor(d);
 vec3 base=mix(vec3(.135,.267,.397),vec3(.009,.023,.058),smoothstep(.0,.69,h))*(.79+pow(v,4.)*.78);
 vec2 cell=d.xz/(.38+h)*510.;float star=textureLod(noiseMap,(floor(cell)+.5)/512.,0.).x;
 base+=vec3(.56,.79,1.)*smoothstep(.992,1.,star)*exp(-19.*dot(fract(cell)-.5,fract(cell)-.5))*smoothstep(.18,.63,h);
 base=planet(d,base);
 base+=hot*(.067/(.048+r*r)+.0023/(.00052+r*r));
 vec2 x=d.xz/(h+.065)+vec2(.0014*clock,0.);
 float n=fbm(x*vec2(1.55,3.85)+31.5);
 float w=fbm(x*vec2(.83,1.95)+65.+1.4*n);
 float cl=smoothstep(.399,.71,.32*n+.68*w);
 vec3 cloud=mix(vec3(.079,.129,.184),vec3(.471,.547,.612),1.-cl);
 cloud+=hot*(.82+.32*n)*pow(v,4.)*(1.-.78*cl);
 cloud+=hot*pow(v,28.)*.53;
 base=mix(base,cloud,cl*.91);
 base=mix(base,haze,.92*exp(-h*6.3));
 base+=vec3(1.,.68,.325)*(smoothstep(.0158,.0138,r)*21.+.0019/(r*r+.00037)+.71*exp(-r*11.))*(1.-cl*.93);
 // ion veil
 vec2 a=d.xz/(h+.18);float band=a.y+1.05+.24*sin(a.x*3.+clock*.12)+.2*fbm(a*2.+clock*.045);
 base+=vec3(.135,.815,.77)*charge*exp(-abs(band)*3.)*(.19+.69*noise(vec2(a.x*120.,a.y*3.+clock*.44)))*smoothstep(.03,.37,h);
 if(d.y<0.)base=mix(haze,vec3(.017,.052,.082),smoothstep(.0,.14,-d.y));
 pixel=vec4(base,1.);
}
