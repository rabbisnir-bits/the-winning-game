// Seamless multi-octave texture: two normal channels, height, and a turbulent foam field.
function seaTexture(T) {
 const N=512, L=N*N, data=new Uint8Array(L*4), F=new Float32Array(L), B=new Float32Array(L);
 const rand=seeded(919);
 for(let m=4;m<=512;m*=2){
  const values=Float32Array.from({length:m*m},()=>rand()-.5);
  const a=Math.pow(4/m,.72), k=m-1;
  for(let y=0;y<N;y++){
   let v=y*m/N,j=v|0;v-=j;v=v*v*(3-2*v);
   for(let x=0;x<N;x++){
    let u=x*m/N,i=u|0;u-=i;u=u*u*(3-2*u);
    const l=y*N+x, b=j*m,c=((j+1)&k)*m, r=(i+1)&k;
    const z=(values[b+i]*(1-u)+values[b+r]*u)*(1-v)+(values[c+i]*(1-u)+values[c+r]*u)*v;
    F[l]+=z*a; B[l]+=(Math.abs(z)-.19)*Math.pow(4/m,.46);
   }
  }
 }
 const byte=f=>Math.max(0,Math.min(255,f));
 for(let i=0;i<L;i++){
  const x=i%N, row=i-x;
  data[i*4]=byte(128+3600*(F[row+((x+1)&511)]-F[row+((x-1)&511)]));
  data[i*4+1]=byte(128+3600*(F[(i+N)&(L-1)]-F[(i-N)&(L-1)]));
  data[i*4+2]=byte(126+F[i]*195);
  data[i*4+3]=byte(128+B[i]*258);
 }
 const tex=new T.DataTexture(data,N,N);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex
}
// kx, kz, angular speed, amplitude. The hull samples the same displaced surface as the GPU.
const swells=[[.114,.317,1.66,.623],[-.263,.432,2.06,.416],[.542,.374,2.25,.222],[-.151,.912,2.58,.17],[.72,1.094,3.06,.091],[-1.213,1.325,3.55,.066],[1.83,1.26,4.15,.035],[.957,-.247,2.75,.101],[-.63,.34,1.91,.098]];
function height(x,z,t){
 let y=0;for(const w of swells){let h=Math.sin(w[0]*x+w[1]*z-w[2]*t);y+=w[3]*(h+.19*h*h-.095)}return y
}
function environment(T,scene,tex,low,reduced){
 const uniforms={pixels:{value:720},seaTime:{value:0},distanceRun:{value:0},noiseMap:{value:tex},skiff:{value:new T.Vector4()},target:{value:new T.Vector3()},power:{value:0},flash:{value:0},stones:{value:Array.from({length:7},()=>new T.Vector3(0,500,1))},tide:{value:swells.map(w=>new T.Vector4(...w))}};
 const common=`
 uniform sampler2D noiseMap;
 uniform float seaTime,distanceRun,flash;
 varying vec3 P;
 float fb(vec2 p){return texture2D(noiseMap,p).b;}
 const vec3 sun=vec3(-.146,.056,-.9877);
 const vec3 haze=vec3(.626,.692,.706);
 `;
 const geom=new T.PlaneGeometry(2,2,low?129:210,low?152:248);
 const a=geom.attributes.position;
 for(let i=0;i<a.count;i++){
  const s=(1+a.getY(i))/2,z=8.-(s*23.+s*s*s*127.);
  a.setXYZ(i,a.getX(i)*(15.+Math.max(0,-z)*1.68),0,z);
 }
 const ocean=new T.Mesh(geom,new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:common+`
 uniform vec4 tide[9],skiff;
 varying vec3 surf;
 varying float breaker;
 void main(){
  vec3 p=position;
  p.x+=skiff.x;
  vec2 uvw=p.xz-vec2(0,distanceRun);
  vec2 slopes=vec2(0.);
  float white=0.;
  for(int j=0;j<9;j++){
   vec4 w=tide[j];float q=dot(w.xy,uvw)-w.z*seaTime;
   float v=sin(q);float d=cos(q);
   p.y+=w.w*(v+.19*v*v-.095);
   slopes+=w.w*d*(1.+.38*v)*w.xy;
   white+=w.w*length(w.xy)*v;
  }
  float fade=1.-smoothstep(18.,85.,-p.z);
  vec4 ch=texture2D(noiseMap,uvw*vec2(.056,.111)-vec2(.01,.082)*seaTime);
  p.y+=(ch.b-.5)*.36*fade;
  p.y+=.16*(texture2D(noiseMap,uvw*vec2(.178,.195)-vec2(.05,.16)*seaTime).b-.5)*fade;
  vec2 delta=p.xz-vec2(skiff.x,0.);
  vec2 hull=vec2(dot(delta,vec2(cos(skiff.y),-sin(skiff.y))),dot(delta,vec2(sin(skiff.y),cos(skiff.y))));
  float att=1.-smoothstep(.78,1.52,length(hull*vec2(.98,.414)));
  float stern=1.-smoothstep(.64,1.43,length((hull-vec2(0.,2.43))*vec2(.96,1.5)));
  float around=skiff.z-hull.y*skiff.w;
  p.y=mix(p.y,around,att*.87);
  p.y=mix(p.y,around+.135+(ch.b-.5)*.16,stern*.97);
  P=p;surf=vec3(-slopes.x,1.,-slopes.y);
  breaker=white+.36*(ch.b-.5);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,fragmentShader:common+`
 varying vec3 surf;
 varying float breaker;
 uniform vec4 skiff;
 uniform vec3 stones[7],target;
 uniform float power;
 void main(){
  vec3 V=cameraPosition-P;float dist=length(V);V/=dist;
  float t=seaTime;
  vec2 d=P.xz-vec2(skiff.x,0.);
  vec2 local=vec2(dot(d,vec2(cos(skiff.y),-sin(skiff.y))),dot(d,vec2(sin(skiff.y),cos(skiff.y))));
  float beam=abs(local.x),l=local.y;
  float hulldist=length(local*vec2(1.,.416));
  float along=clamp((l+2.45)/4.7,0.,1.);
  if(l<2.16 && l>-2.395 && beam<.94*(.045+.93*(1.-pow(1.-along,2.85))-.194*pow(along,4.7)))discard;
  vec2 q=P.xz-vec2(0.,distanceRun);
  vec4 n1=texture2D(noiseMap,q*vec2(.045,.086)-vec2(.016,.041)*t);
  vec4 n2=texture2D(noiseMap,(q+(.47*n1.ba))*vec2(.152,.245)+vec2(.034,-.162)*t);
  vec4 n3=texture2D(noiseMap,(q+n2.ba*.117)*vec2(.6,.9)-vec2(.18,.36)*t);
  vec4 n4=texture2D(noiseMap,q*vec2(1.28,1.86)+vec2(.26,-.32)*t);
  vec2 ripple=(n1.rg-.5)*.41+(n2.rg-.5)*.36+(n3.rg-.5)*.255+(n4.rg-.5)*.115;
  vec3 N=normalize(surf+vec3(ripple.x,0.,ripple.y));
  vec3 R=reflect(-V,N);
  float F=pow(1.-max(.01,dot(V,N)),3.8);
  float horizon=1.-smoothstep(.02,.86,abs(R.y));
  float shade=smoothstep(-.7,.82,P.y*.3+N.z*.83+breaker*.57+n1.b*.23);
  vec3 deep=mix(vec3(.018,.079,.108),vec3(.064,.245,.263),shade*shade);
  float S=clamp(dot(R,sun),0.,1.);
  vec3 env=mix(vec3(.116,.187,.231),haze,horizon)+vec3(.384,.242,.13)*pow(S,18.);
  vec3 color=mix(deep,env,clamp(.071+F*.85,0.,1.));
  color+=vec3(.08,.151,.139)*max(0.,P.y+.24)*smoothstep(-.18,.45,breaker);
  color+=vec3(1.,.79,.49)*(.51*pow(S,145.)+1.25*pow(S,860.));
  float turbulence=(n1.a-.5)*.29+(n2.a-.5)*.47+(n3.a-.5)*.45+(n4.a-.5)*.36;
  float breaks=breaker+.26*(n2.b-.5)+.39*(n1.b-.5)+.085*(n3.b-.5);
  float front=smoothstep(.19,.65,breaks+turbulence*.93);
  float cap=smoothstep(.36,.63,breaks+turbulence*.87);
  float wash=0.;
  for(int i=0;i<7;i++){
    vec3 rock=stones[i];float rr=length((P.xz-rock.xy)*vec2(1.,1.14))/rock.z;
    wash=max(wash,1.-smoothstep(.95,1.69,rr+.34*(n2.b-.5)-.12*cos(5.*t+rr*5.)));
  }
  float bow=smoothstep(-2.3,-.22,l);
  float edge=abs(beam-(.34+.35*(l+1.6)+.18*n2.b));
  float plume=(1.-smoothstep(.1,1.32,edge+.35*(n3.b-.5)))*bow;
  float froth=smoothstep(1.5,2.61,l)*(1.-smoothstep(.3,1.1,beam/max(.001,l*.4+.3)));
  float churn=clamp(plume*.99+froth,0.,1.)*(.42+.66*power);
  float marker=length(P.xz-target.xz);
  wash=max(wash,(1.-smoothstep(.48,.94,marker+.27*(n2.b-.46)))*.96);
  float fizz=max(churn*(.54+.76*n2.a+.11*(n3.a-.5)),wash);
  float lace=abs(n3.a*.7+n2.b*.3-.54);
  float trail=smoothstep(.24,.75,fizz+1.31*turbulence);
  float foam=max(cap,trail*(.74+.24*n3.a));
  float transom=1.-smoothstep(.14,.64,length((local-vec2(0.,2.39))*vec2(.51,1.))+.115*n3.a);
  foam=max(foam,transom*(.84+.39*n3.b));
  foam+=.34*smoothstep(.05,.51,front+fizz)*(1.-smoothstep(.0,.062,lace))+.105*front;
  float lip=smoothstep(.39,.67,breaks)*smoothstep(.16,.53,n2.a+.23*n3.a);
  foam+=lip*.21;
  vec3 milk=mix(vec3(.46,.63,.67),vec3(.93,.975,.957),clamp(.58+N.z*.52+.58*turbulence+.23*shade,0.,1.));
  color=mix(color,milk*(.92+.18*(n4.b-.5)),clamp(foam,0.,1.));
  color*=.6+.4*smoothstep(.75,1.59,hulldist);
  float bx=P.x-target.x, bz=P.z-target.z;
  float reflectX=bx-bz*V.x/max(.2,V.z);
  float stripe=exp(-abs(reflectX+.9*ripple.x)/(.18+abs(bz)*.06));
  color+=vec3(.39,1.,.102)*(stripe*.61*exp(-.41*abs(bz))*smoothstep(-.21,.6,bz)*smoothstep(.46,.76,n2.b*.7+n3.a*.3)+.11*exp(-marker*1.56));
  color+=vec3(.93,.38,.075)*exp(-1.89*length(local+vec2(0.,2.17)))*(.52+n3.b);
  float fog=1.-exp(-.006*dist-.000165*dist*dist);
  vec3 mist=haze+vec3(.201,.105,.0)*pow(max(0.,dot(-V,sun)),24.);
  color=mix(color,mist,fog)+flash*vec3(.23,.31,.37)*(.25+F);
  gl_FragColor=vec4(color,1.);
 }`}));
 ocean.frustumCulled=false;scene.add(ocean);
 // Wind lifts short-lived spindrift off the crests, with the same wave phase as the mesh.
 if(!reduced){
  const rng=seeded(572),drops=new T.BufferGeometry(),particles=low?1400:3800;
  const pos=new Float32Array(3*particles);
  for(let i=0;i<particles;i++)pos.set([rng()*38-19,rng(),rng()*38],i*3);
  drops.setAttribute('position',new T.BufferAttribute(pos,3));
  const spume=new T.Points(drops,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   vertexShader:common+`
   uniform vec4 tide[9];uniform float pixels;varying float opacity;
   void main(){
    float age=fract(seaTime*1.24+position.y);
    vec3 p=vec3(position.x+age*.92,0.,-mod(position.z-distanceRun,38.)-1.);
    float ridge=0.;
    for(int i=0;i<9;i++){
      vec4 w=tide[i];float v=sin(dot(w.xy,p.xz-vec2(0.,distanceRun))-w.z*seaTime);
      p.y+=w.w*(v+.19*v*v-.095);ridge+=w.w*length(w.xy)*v;
    }
    p.y+=age*(1.-age)*(.58+position.y*1.1);
    opacity=.294*smoothstep(.33,.66,ridge)*sin(age*3.14159)*smoothstep(1.,4.,-p.z);
    vec4 mv=viewMatrix*vec4(p,1.);
    gl_PointSize=clamp(pixels*(.035+.27*position.y)/(-mv.z),1.,35.);
    gl_Position=projectionMatrix*mv;
   }`,fragmentShader:`varying float opacity;void main(){vec2 q=gl_PointCoord-.5;
     float a=max(0.,1.-dot(q,q)*4.);gl_FragColor=vec4(.91,.96,.95,a*a*opacity);}`}));
  spume.frustumCulled=false;scene.add(spume);
 }
 const sky=new T.Mesh(new T.SphereGeometry(212,32,16),new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,vertexShader:common+`
 void main(){P=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,fragmentShader:common+`
 void main(){
  vec3 v=normalize(P);
  float h=max(.0,v.y);
  float ang=acos(clamp(dot(v,sun),-1.,1.));
  float light=exp(-ang*5.42);
  vec3 fog=mix(haze,vec3(1.,.798,.56),light);
  vec3 skylight=mix(fog,vec3(.205,.327,.424),smoothstep(.0,.31,h));
  vec2 u=vec2(v.x*.96,h*1.91)/(h+.68);
  u.x+=seaTime*.0025;u+=vec2(.32,.695);
  float broad=fb(u*.62+vec2(.13,.27));
  float mid=fb(u*1.45+vec2(0.,broad*.078));
  float detail=fb(u*3.9+vec2(mid*.035,.0));
  float grit=fb(u*10.1+vec2(.0,detail*.012));
  float sigma=broad*.52+mid*.27+detail*.15+.06*grit;
  float dens=sigma+smoothstep(.024,.30,h)*.34-.237*light-.091;
  float mass=smoothstep(.055,.52,dens);
  vec3 cloud=mix(vec3(.44,.512,.542),vec3(.066,.108,.159),clamp(.1+smoothstep(.12,.82,dens)*.86+mid*.24,0.,1.));
  cloud+=vec3(1.,.72,.49)*light*(.4+.46*detail)*(1.-mass*.84);
  float beams=smoothstep(.32,.7,fb(vec2((v.x+.146)/(h+.09)*.117+.31,.362)));
  vec3 col=mix(skylight,cloud,mass);
  col+=vec3(1.,.582,.244)*(light*.4*(1.-mass*.79)+exp(-ang*42.)*.74+1.3*(1.-smoothstep(.009,.011,ang)));
  col+=vec3(.094,.073,.044)*beams*light*(1.-smoothstep(.04,.18,h));
  col=mix(fog,col,1.-exp(-h*23.));
  col+=flash*vec3(.44,.56,.78)*(.45+mid);
  gl_FragColor=vec4(col,1.);
 }`}));
 sky.renderOrder=-100;sky.frustumCulled=false;scene.add(sky);return uniforms;
}
