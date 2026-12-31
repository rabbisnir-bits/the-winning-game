function buildLaunch(T){
  // All meshes are assembled locally and batched by finish, preserving separate
  // movement for the helmsman. Coordinates in metres, origin at the waterline.
  const hull = new T.Group(), skipper = new T.Group(), V=T.Vector3, pi=Math.PI, {sin,cos,abs,pow}=Math;
  let seed=7301, rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grain=document.createElement('canvas'); grain.width=768; grain.height=256;
  const ctx=grain.getContext('2d'),pix=ctx.createImageData(768,256);
  let streak=Array.from({length:256},()=>rand());
  for(let y=0;y<256;y++) for(let x=0;x<768;x++){
    let u=x*pi/384, d=sin(u*3+y*.09)+1.7*sin(u+y*.062)+sin(u*4+y*.052)*.45;
    for(let [a,b] of [[225,107],[532,38],[627,205]])d+=(b-y)*.8*Math.exp(-((x-a)**2/4200+(y-b)**2/190));
    let p=y-d, val=181+15*sin(p*.79)+26*streak[Math.floor(p+256)%256]+6*sin(p*1.65)+32*rand()+13*sin(p*.21+u*2)-16*pow(abs(cos(p*.24)),9),i=(y*768+x)*4;
    pix.data.set([val,val*.98,val*.93,255],i);
  }
  ctx.putImageData(pix,0,0);
  for(let i=0;i<1600;i++){ctx.fillStyle=rand()>.5?'#4d241030':'#fff9cd36';ctx.fillRect(768*rand(),256*rand(),120*rand(),rand()*1.4)}
  const tex=new T.CanvasTexture(grain);tex.anisotropy=4; tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  function finish(roughness,metalness=0,opts={}){return new T.MeshStandardMaterial({roughness,metalness,side:T.DoubleSide,vertexColors:true,...opts})}
  const wood=finish(.43,0,{map:tex,bumpMap:tex,bumpScale:.005,roughnessMap:tex}), metal=finish(.28,.44),plastic=finish(.36,.13),cloth=finish(.527,0,{roughnessMap:tex,bumpMap:tex,bumpScale:.0024}),vest=finish(.84,0,{bumpMap:tex,bumpScale:.004}),light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  let batches=new Map();
  function add(g,m,c,x=0,y=0,z=0,q){
    if(q)g.applyQuaternion(q);
    g.translate(x,y,z);
    if(!g.attributes.normal)g.computeVertexNormals();
    let b=batches.get(m);
    if(!b){b={p:[],n:[],u:[],c:[],i:[]};batches.set(m,b)}
    let a=g.attributes, k=b.p.length/3, col=new T.Color(c);
    b.p.push(...a.position.array);b.n.push(...a.normal.array);
    if(a.uv)b.u.push(...a.uv.array);else for(let j=0;j<a.position.count;j++)b.u.push(0,0);
    for(let j=0;j<a.position.count;j++){
      let shade=a.color?a.color.getX(j):1;
      b.c.push(col.r*shade,col.g*shade,col.b*shade);
    }
    if(g.index){for(let ix of g.index.array)b.i.push(k+ix)}
    else for(let j=0;j<a.position.count;j++)b.i.push(k+j);
    g.dispose();
  }
  function finishBatch(parent){
    for(let [m,b] of batches){
      let g=new T.BufferGeometry();
      for(let [k,a,s] of [['position',b.p,3],['normal',b.n,3],['uv',b.u,2],['color',b.c,3]])g.setAttribute(k,new T.Float32BufferAttribute(a,s));
      g.setIndex(b.i);
      let mesh=new T.Mesh(g,m);mesh.receiveShadow=true;mesh.castShadow=m!==light;parent.add(mesh);
    }
    batches.clear();
  }
  function block(x,y,z,w,h,d,c,m=wood,angle=0){
    let g=new T.BoxGeometry(w,h,d);if(d>w)g.attributes.uv.applyMatrix3(new T.Matrix3().rotate(pi*.5));
    g.rotateY(angle);add(g,m,c,x,y,z);
  }
  function ball(x,y,z,w,h,d,c,m=plastic){
    add(new T.SphereGeometry(1,w<.03?7:14,w<.03?4:9).scale(w,h,d),m,c,x,y,z)
  }
  function rod(a,b,r,c,m=metal,r2=r,n=10){
    let A=new V(...a),B=new V(...b),dir=B.clone().sub(A),mid=A.add(B).multiplyScalar(.5);
    add(new T.CylinderGeometry(r2,r,dir.length(),n),m,c,...mid.toArray(),new T.Quaternion().setFromUnitVectors(new V(0,1,0),dir.normalize()))
  }
  function tube(points,r,c,m=metal,n=24,sides=6){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),n,r,sides,false),m,c)
  }
  function surface(rows,c,m,u=1,v=1){
    let p=[],uv=[],ix=[],a=[],w=rows[0].length;
    rows.forEach((row,j)=>row.forEach(([x,y,z,shade=1],i)=>{
      p.push(x,y,z);a.push(shade);uv.push(i/(w-1)*u,j/(rows.length-1)*v);
      let k=j*w+i;if(j*i)ix.push(k-w-1,k-1,k,k-w-1,k,k-w);
    }));
    let g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(a,1));g.setIndex(ix);
    add(g,m,c);
  }
  const dark=0x251f1d, iron=0x28323b, brass=0xbd914e, trim=0xd29c67;
  function width(z){let t=(z+2.45)/4.7;return .045+.93*(1-pow(1-t,2.85))-.194*pow(t,4.7)}
  function sheer(z){return .525+.27*pow((2.25-z)/4.7,5)+.055*pow((z+2.45)/4.7,6)}
  function line(z,t){return width(z)*(.54+.46*(1-pow(1-t,2.5)))}
  function station(z,t){return -.43+(sheer(z)+.43)*t}
  const span=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
  for(let side of [-1,1]){
    function strip(profile,color,mat=wood){
      surface(profile.map(([t,x,h,k])=>span(28,u=>{
        let z=-2.45+u*4.7;
        return [side*(line(z,t)+x),station(z,t)+h,z,k]
      })),color,mat,1.72,.65)
    }
    for(let i=0;i<8;i++){
      let a=i/8,b=(i+1)/8;
      strip([[a,.01,-.009,.52],[a,.045,0,.75],[a+.008,.045,.005,1.17],[b,.012,.002,1],[b,0,.002,.65]],i===6?0x163e43:[0x8b4b2b,0x945b32,0x773d24][i%3]);
      strip([[a,-.028,-.003,.34],[a+.008,-.031,0,.9],[b,-.028,.002,.69]],i<4?0x75432c:0x95603d);
    }
    strip([[1,-.063,-.038,.7],[1,-.063,.005,.98],[1,-.052,.018,1.2],[1,.055,.018,1],[1,.069,.006,1.18],[1,.069,-.04,.84],[1,.035,-.04,.45]],trim);
    strip([[.87,.034,-.007],[.87,.034,.009]],0xe7c8a4);
    for(let z=-1.98;z<2.16;z+=.415){
      let pts=span(8,u=>[side*(line(z,.21+u*.78)-.047),station(z,.21+u*.78),z]);
      tube(pts,.036,0x4f3426,wood,10,5);
      ball(side*(width(z)-.017),sheer(z)+.019,z,.016,.006,.016,brass,metal)
    }
  }
  block(0,.205,-2.411,.117,1.153,.111,0x875330);
  block(0,.263,-2.355,.049,.916,.106,0x4a3124);
  block(0,.777,-2.413,.164,.039,.089,trim);
  for(let i=0;i<6;i++)block(0,-.344+.154*i,2.237,line(2.2,(i+1)/6)*2.03,.15,.07,i%2?0x805038:0x965c39);
  block(0,.558,2.23,1.69,.076,.11,trim);
  for(let x of [-.675,-.45,.45,.675]){
    block(x,.257,2.277,.045,.55,.022,iron,metal);
    for(let y of [.066,.44])ball(x,y,2.294,.017,.017,.01,brass,metal)
  }
  for(let s of [-1,1])for(let j=0;j<5;j++){
    surface(span(1,u=>span(58,v=>{
      let z=-2.401+v*4.64;
      let x=Math.min((j+u)*.158,line(z,.431)-.018);
      let shade=(.7+.3*Math.min(1,(line(z,.431)-x)/.18))*(1-.55*Math.max(...[-1.39,-.24,1.28].map(bench=>Math.exp(-16*(z-bench)**2))));
      return [s*x,-.011,z,shade]
    })),j%2?0x68452c:0x5a3726,wood,1.85,.55);
  }
  for(let z of [-1.39,-.24,1.28]){
    let w=width(z)-.04;
    block(0,.275,z,w*1.94,.074,.32,0x633921);block(0,.313,z,w*1.98,.039,.324,0xa86b3a);
    surface(span(2,u=>span(24,v=>{
      let x=(v-.5)*1.98*w,shade=.72+.24*sin(pi*v);
      if(z>1)shade*=1-.76*Math.exp(-((x+.139)**2)/.106);
      if(x>.39&&x<.68)shade*=.69;
      return [x,.333,z+(u-.5)*.322,shade]
    })),0xb77d50,wood);
    for(let s of [-1,1]){
      block(s*(w-.17),.125,z,.078,.3,.22,0x57311c);
      for(let k of [-.1,.1])ball(s*(w-.11),.337,z+k,.015,.007,.015,brass,metal);
    }
  }
  // Tapered foredeck and brass storm lamp
  surface(span(7,v=>span(3,u=>{let z=-2.445+v*.59;return [(2*u-1)*width(z),sheer(z)-.015,z]})),0xb07749,wood);
  const zl=-2.106, yl=sheer(zl);
  rod([0,yl-.02,zl],[0,yl+.075,zl],.112,brass,metal,.055);
  rod([0,yl+.07,zl],[0,yl+.284,zl],.031,iron);
  rod([0,yl+.234,zl],[0,yl+.28,zl],.1,brass);
  ball(0,yl+.366,zl,.074,.115,.074,0xffdf91,light);
  rod([0,yl+.45,zl],[0,yl+.525,zl],.096,iron,metal,.037);
  for(let s of [-1,1])rod([.076*s,yl+.27,zl],[.076*s,yl+.45,zl],.009,brass);
  hull.userData.lamp=new V(0,yl+.365,zl);
  // Coiled painter, cleats and two ash oars
  for(let i=0;i<7;i++)tube(span(23,u=>[.154+(.16+.011*i)*cos(u*2*pi),.022+.027*i+.016*sin(6*pi*u),-.83+.208*sin(2*pi*u)]),.019,i%2?0xc2a373:0xd9b580,cloth,26,5);
  tube([[.311,.145,-.84],[.36,.167,-.51],[.488,.483,-.55],[.705,.568,-.56],[.888,.534,-.5],[.937,.29,-.35]],.017,0xc3a274,cloth);
  for(let s of [-1,1]){
    let x=s*.863;
    rod([x,.5,.55],[x,.59,.55],.025,brass);rod([x,.58,.46],[x,.58,.64],.017,brass);
  }
  for(let i=0;i<2;i++){
    let x=.49+i*.117;
    rod([x-.17,.374,-1.58],[x+.038,.366,1.77],.034,i?trim:0xad713c,wood,.023);
    rod([x-.17,.37,-1.604],[x-.12,.37,-1.03],.057,0x98613b,wood,.038);
    rod([x-.061,.37,.17],[x-.04,.37,.51],.033,dark,plastic);
  }
  // Outboard and cable
  const blue=0x203642;
  block(0,.274,2.36,.349,.399,.28,iron,metal);
  block(0,.09,2.555,.246,.724,.17,blue,metal);
  function lathe(rows,col,m=plastic,exp=1,n=26,wrinkle=null){
    function shape(x){return Math.sign(x)*Math.pow(Math.abs(x),exp)}
    surface(rows.map(([y,x,z,w,d,k=1],j)=>span(n,u=>{
      let a=u*2*pi,f=wrinkle?wrinkle(a,j):1;
      return [x+w*shape(sin(a))*f,y+(m===cloth?.008*sin(3*a+.52*j):m===vest?.008*sin(3*a+.35*j):0),z+d*shape(cos(a))*f,k*Math.min(1.1,1+(f-1)*3)]
    })),col,m);
  }
  lathe([[.286,0,2.52,.147,.194,.5],[.331,0,2.52,.188,.249],[.366,0,2.52,.202,.253],[.593,0,2.5,.215,.268],[.666,0,2.5,.199,.252]],blue,plastic,.53);
  for(let [y,h,w,d,c] of [[.371,.022,.205,.256,0x101618],[.536,.018,.217,.27,0xccdfcf],[.559,.029,.218,.27,0x963c22]])lathe([[y,0,2.5,w,d],[y+h,0,2.5,w,d]],c,plastic,.53);
  lathe([[.664,0,2.50,.200,.252],[.697,0,2.50,.152,.186],[.702,0,2.50,.136,.163],[.712,0,2.50,.10,.13],[.712,0,2.50,.001,.001]],0x334752,plastic,.52);
  for(let i=0;i<4;i++)block(0,.408+i*.032,2.762,.236,.014,.014,0x0b1214,plastic);
  tube([[-.11,.35,2.46],[-.27,.53,2.225],[-.31,.606,2.16],[-.25,.24,1.89],[-.45,.114,1.757]],.019,iron,plastic);
  tube([[.107,.448,2.48],[.223,.619,2.26],[.326,.639,1.89],[.35,.635,1.655]],.034,iron,metal);
  rod([.326,.639,1.895],[.35,.635,1.676],.045,0x191716,plastic);
  finishBatch(hull);
  // Seated helmsman. The local pivot follows the turn around his hip.
  const ochre=0xc18726, gold=0xd7a032, seam=0xb57712, red=0x8d321f, belt=0x262520, oil=0x31322c;
  function crease(a,i){return 1+.056*sin(8*a+.29*i)+.022*cos(14*a+i*1.17)+.035*cos(4*a-i*.75)}
  for(let s of [-1,1]){
    let x=-.135+s*.144;
    rod([x,.42,1.286],[x+.047*s,.396,.843],.101,oil,cloth,.092);
    ball(x+.047*s,.396,.843,.09,.083,.09,oil);
    rod([x+.047*s,.37,.841],[x+.063*s,.046,.883],.079,oil,plastic,.061);
    ball(x+.063*s,.049,.749,.072,.062,.176,iron);
  }
  // Asymmetric hem folds
  lathe([[.342,-.139,1.28,.24,.168,.62],[.366,-.14,1.27,.29,.193,.89],[.392,-.14,1.25,.269,.182,.8],[.405,-.14,1.237,.24,.172,.64],[.422,-.139,1.237,.263,.185],[.444,-.136,1.233,.242,.165,.82],[.466,-.135,1.237,.24,.156],[.508,-.138,1.229,.216,.147,.58],[.552,-.14,1.221,.216,.142,.77],[.707,-.146,1.157,.246,.16],[.834,-.147,1.139,.266,.172],[.879,-.15,1.117,.253,.154],[.914,-.157,1.096,.17,.145],[.926,-.157,1.096,.11,.115]],ochre,cloth,.85,32,crease);
  // Shaped life vest, high collar and webbing
  function vestForm(y,ext=0,shade=1){
    let t=(y-.51)/.42;
    return [y,-.139-.015*t,1.246-.135*t,.226+.027*sin(pi*t)-.035*t+ext,.163+.021*sin(pi*t)+ext,shade];
  }
  for(let s of [-1,1]){
    tube([[s*.169-.142,.896,1.044],[s*.187-.14,.864,1.181],[s*.19-.14,.811,1.228],[s*.207-.14,.752,1.223]],.033,0x842111,cloth,12,7);
  }
  lathe([vestForm(.50,-.015,.31),vestForm(.512,.005,.61),vestForm(.546,.015,.97),vestForm(.68,.01),vestForm(.753,.01),vestForm(.803,.014),vestForm(.845,.004),vestForm(.882,-.001),vestForm(.923,-.027,.75),vestForm(.942,-.062,.55)],red,vest,.77,28,(a,i)=>1+(crease(a,i)-1)*.36);
  tube([[.054,.881,1.184],[-.01,.871,1.264],[-.146,.87,1.298],[-.286,.871,1.264],[-.36,.881,1.184]],.013,0x9b2d15,cloth,24,6);
  const tape=(a,b,c,m,e=.019)=>lathe([vestForm(a,e-.004,.56),vestForm(a+.005,e),vestForm(b,e),vestForm(b+.003,e-.004,.73)],c,m,.77);
  tape(.548,.601,belt,cloth);
  tape(.762,.807,0xbbbdab,cloth);
  for(let dir of [-1,1]){
    let x=-.14+dir*.126;
    tube([[x,.613,1.384],[x+.018*dir,.687,1.352],[x+.029*dir,.758,1.318],[x+.036*dir,.82,1.286]],.0068,0x5c2519,vest,12,5);
    block(x,.784,1.316,.021,.049,.017,0x6e2e1b,vest);
  }
  tape(.835,.843,0x791c12,cloth,.017);
  for(let s of [-1,1]){
    let x=-.14+.143*s;
    tube([[x,.597,1.375],[x,.698,1.347],[x,.756,1.325]],.004,0x821d13,cloth,10,5);
    block(x,.577,1.39,.032,.067,.019,0x363630,plastic,.42*s);
  }
  // Oilskin sleeves with folded elbows and elastic cuffs.
  function sleeve(p,radii){
    let curve=new T.CatmullRomCurve3(p.map(a=>new V(...a))),n=radii.length-1,frame=curve.computeFrenetFrames(n,false);
    surface(radii.map((r,i)=>span(18,v=>{
      let a=2*pi*v, d=1+.035*sin(6*a+i*.44)+.051*cos(4*a-.7*i)+.018*sin(3*a+i*.9);
      let pt=curve.getPointAt(i/n).addScaledVector(frame.normals[i],d*r*cos(a)).addScaledVector(frame.binormals[i],r*d*sin(a)).addScaledVector(frame.tangents[i],.012*cos(a*2+i*.27));
      return [...pt.toArray(),(.61+.32*(i===0||i===n?0:r>=radii[Math.max(0,i-1)]?1:.54))*(1+(d-1)*2.5)]
    })),gold,cloth);
    let pt=curve.getPointAt(.927);
    rod(pt.toArray(),p[p.length-1],.053,0x945517,cloth,.046);
  }
  sleeve([[.017,.834,1.133],[.123,.801,1.219],[.248,.658,1.404],[.338,.624,1.531],[.339,.64,1.718]],[.055,.107,.115,.103,.094,.105,.091,.098,.091,.097,.079,.068,.075,.067,.079,.07,.064,.066,.047]);
  sleeve([[-.302,.837,1.103],[-.418,.794,1.126],[-.499,.622,1.099],[-.536,.545,.973],[-.55,.501,.762]],[.063,.104,.108,.112,.095,.103,.093,.091,.099,.091,.077,.08,.087,.067,.076,.061,.069,.068,.046]);
  rod([.331,.64,1.64],[.337,.645,1.706],.069,0x866228,cloth,.054);
  rod([.335,.64,1.675],[.338,.64,1.703],.058,0x35281e,plastic,.062);
  rod([-.548,.514,.816],[-.549,.495,.753],.061,0x866228,cloth,.054);
  ball(.344,.633,1.77,.071,.065,.085,0x292924);
  ball(.303,.681,1.763,.033,.028,.066,0x3b3930);
  ball(-.55,.487,.717,.062,.048,.085,0x2c2e29);
  // Cinched collar, large peaked storm hood and taped central seam
  lathe([[.853,-.153,1.105,.166,.165,.57],[.889,-.151,1.104,.188,.184],[.918,-.151,1.084,.178,.173,.81],[.959,-.164,1.082,.146,.148]],ochre,cloth,1,32,crease);
  const hood=[[.893,-.148,1.12,.152,.149,.76],[.924,-.15,1.116,.161,.167,.87],[.943,-.151,1.108,.136,.145,.67],[.96,-.152,1.11,.137,.149],[.974,-.153,1.104,.123,.135,.78],[1.001,-.155,1.097,.13,.146],[1.06,-.16,1.081,.133,.156],[1.117,-.162,1.06,.136,.171],[1.166,-.163,1.047,.134,.175],[1.205,-.163,1.047,.119,.159],[1.237,-.161,1.051,.088,.121],[1.249,-.161,1.054,.049,.07],[1.259,-.16,1.058,.002,.002]];
  lathe(hood,gold,cloth,.93,28,(a,i)=>1+(crease(a,i)-1)*(i<5?.85:.29));
  tube(hood.slice(2).map(([y,x,z,w,d])=>[x,y,z+d+.001]),.0047,0xbd801d,cloth,17,5);
  for(let s of [-1,1])tube(hood.slice(1,10).map(([y,x,z,w,d])=>[x+s*.819*w,y,z+.617*d]),.0025,seam,cloth,14,4);
  ball(-.16,1.156,.912,.114,.021,.082,ochre,cloth);
  finishBatch(skipper);
  skipper.position.set(-.14,.37,1.29);for(let m of skipper.children)m.position.copy(skipper.position).negate();
  hull.add(skipper);
  Object.defineProperty(hull.userData,'skipper',{value:skipper});
  return hull;
}
