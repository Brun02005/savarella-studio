/* Geometría y material de las esculturas de Savarella. Sin dependencias externas. */
(() => {
  const { sin, cos, PI, hypot } = Math;
  const vuelta = PI * 2;
  const orientaciones = [[29, -17, 12], [-15, 3, 21], [41, -9, 40]];
  const segmentos = 384, lados = 96, tramos = 48;
  const resta = (a, b) => a.map((x, i) => x - b[i]);
  const unitario = v => {
    const largo = hypot(...v) || 1;
    return v.map(c => c / largo);
  };
  const cruz = ([x,y,z], [u,v,w]) => [y*w-z*v, z*u-x*w, x*v-y*u];

  // Matriz en orden de columnas, con giros X, Y, Z.
  function rotacion(x,y,z) {
    const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z);
    return [c*e, c*f, -d, b*d*e-a*f, b*d*f+a*e, b*c, a*d*e+b*f, a*d*f-b*e, a*c];
  }

  function curva(id, t) {
    if (id === 0) return [
      sin(t)+2*sin(2*t), cos(t)-2*cos(2*t), -1.22*sin(3*t),
      .696+.182*cos(3*t+1.05)+.08*sin(2*t)
    ];
    if (id === 1) return [2.6*cos(t), 1.65*sin(2*t), 1.05*sin(t), .77+.21*sin(3*t)];
    const r = 2+.67*cos(5*t);
    return [r*cos(t), r*sin(t), .9*sin(5*t), .68+.08*cos(5*t)];
  }

  function modelo(id) {
    const giro = rotacion(...orientaciones[id].map(n => n*PI/180));
    const girar = ([x,y,z]) => [0,1,2].map(i => giro[i]*x + giro[i+3]*y + giro[i+6]*z);
    const inferior = [Infinity, Infinity, Infinity], superior = inferior.map(x => -x);
    const vertices = new Float32Array(segmentos*lados*6);
    const eje = new Float32Array((tramos+1)*4);
    const dt = vuelta / segmentos;
    for (let i=0; i<segmentos; i++) {
      const t = dt*i;
      const p = curva(id,t);
      if (i % (segmentos/tramos) === 0) {
        eje.set([...girar(p), p[3]*.96], i*tramos/segmentos*4);
      }
      const tangente = unitario(resta(curva(id,t+dt), curva(id,t-dt)).slice(0,3));
      const h = unitario(cruz(tangente,[0,0,1]));
      const k = cruz(tangente,h);
      for (let j=0; j<lados; j++) {
        const a = j*vuelta/lados;
        const radio = p[3]*(1+.07*cos(3*a+4*t)+.012*sin(4*a-4*t)+.029*cos(2*a+5*t));
        const u = radio*cos(a+2*t), v = radio*.97*sin(a+2*t);
        const punto = girar(h.map((x,l) => p[l]+u*x+v*k[l]));
        vertices.set(punto, 6*(i*lados+j));
        for (let l=0;l<3;l++) {
          inferior[l] = Math.min(inferior[l],punto[l]);
          superior[l] = Math.max(superior[l],punto[l]);
        }
      }
    }
    eje.set(eje.subarray(0,4),tramos*4);
    const indice = (i,j) => ((i+segmentos)%segmentos)*lados + (j+lados)%lados;
    const vector = (i,j) => vertices.subarray(6*indice(i,j),6*indice(i,j)+3);
    const indices = new Uint16Array(segmentos*lados*6);
    for (let i=0; i<segmentos; i++) {
      for (let j=0; j<lados; j++) {
        const a = indice(i,j), b = indice(i+1,j), c = indice(i,j+1), d = indice(i+1,j+1);
        const du = resta(vector(i+1,j),vector(i-1,j));
        const dv = resta(vector(i,j+1),vector(i,j-1));
        vertices.set(unitario(cruz(dv,du)),6*a+3);
        indices.set([a,b,c,b,d,c],6*a);
      }
    }
    const centro = inferior.map((x,i) => (x+superior[i])/2);
    return { vertices, indices, eje, centro, medidas:resta(superior,inferior) };
  }

  const vertice = `
    attribute vec3 posicion, normal;
    uniform vec3 centro;
    uniform mat3 giro;
    uniform vec2 escala;
    varying vec3 p, n;
    void main() {
      vec3 local = giro * (posicion-centro);
      p = posicion;
      n = normal;
      gl_Position = vec4(local.xy*escala, -local.z*.13, 1.);
    }`;

  const fragmento = `
    precision highp float;
    varying vec3 p, n;
    uniform mat3 giro;
    uniform vec3 centro;
    uniform vec4 eje[${tramos+1}];

    float banda(float t, float a, float b, float w) {
      return smoothstep(a-w,a+w,t)*(1.-smoothstep(b-w,b+w,t));
    }
    float panel(vec2 uv, vec4 bordes, float w) {
      return banda(uv.x,bordes.x,bordes.y,w)*banda(uv.y,bordes.z,bordes.w,w);
    }
    // Paneles blancos, banderas negras y dos tiras naranjas en el estudio.
    vec3 entorno(vec3 d, vec3 origen, float difusion) {
      float u = atan(d.x,d.z)+.06*origen.x;
      float v = d.y+.05*origen.y+.055*sin(3.*u+.3);
      vec2 uv = vec2(u,v);
      float w = .023+difusion;
      float c = .025+.08*d.y*d.y+.04*(1.-d.z);
      c += smoothstep(.12,.98,v)*.93;
      c += smoothstep(.175,.385,-v)*(.17-.84*v);
      c *= 1.-.94*banda(v,-.59+.07*d.x,-.51+.1*d.x,w)*banda(u,-1.8,1.4,w);
      c += panel(uv,vec4(-2.65,-.64,-.08,.85),w)*(.51+.68*d.y);
      c += panel(uv,vec4(-2.7,-.6,-.21,-.16),w)*.95;
      c += panel(uv,vec4(.45,1.4,.05,.8),w+.02)*(.92-.81*d.y);
      c += panel(uv,vec4(1.47,1.59,.14,.93),w);
      c += panel(uv,vec4(2.,2.9,-.28,.69),w+.03)*.7;
      c += banda(u,-.64,.45,.1)*banda(v,.23,.65,.05)*(.48-.35*d.x);
      c *= 1.-.96*panel(uv,vec4(-1.2,.25,.68,.9),w);
      c *= 1.-.97*panel(uv,vec4(1.8,2.45,-.77,-.35),w);
      c *= 1.-.74*panel(uv,vec4(-2.8,-2.1,-.79,-.45),w+.03);
      c += .47*banda(v,.96,1.1,w);
      c *= .87+.11*sin(6.*v+2.*u)+.05*cos(12.*u+7.*v);
      c += .25*panel(uv,vec4(-2.,.72,.3,.37),w);
      c += .7*panel(uv,vec4(-1.57,-1.51,.06,.83),w);
      c += .52*banda(v,-.8,-.745,w);
      float naranja = panel(uv,vec4(-1.8,-.4,-.45,-.31),w+.01)
                    + panel(uv,vec4(2.35,3.,-.48,-.28),w);
      return clamp(mix(c*vec3(.97,.992,1.015),vec3(1.,.26,.041),naranja),0.,1.);
    }

    // Segundo reflejo sobre el propio tubo. Usamos cápsulas para simplificar
    // la intersección, sin recorrer cada triángulo de la malla.
    void main() {
      vec3 vista = vec3(0.,0.,-1.) * giro;
      vec3 r = reflect(vista,normalize(n));
      float mejor = 12.;
      vec3 normal2 = vec3(0.);
      for (int i=0; i<${tramos}; ++i) {
        vec4 base = eje[i], tramo = eje[i+1]-base;
        vec3 q = base.xyz-p;
        float a = dot(q,r), b = dot(tramo.xyz,r);
        vec3 lateral = q-a*r;
        vec3 paso = tramo.xyz-b*r;
        float f = clamp(-dot(lateral,paso)/max(dot(paso,paso),.00001),0.,1.);
        float t = a+f*b;
        vec3 delta = lateral+paso*f;
        float radio = base.w+tramo.w*f;
        float discriminante = radio*radio-dot(delta,delta);
        if (discriminante>0. && t>radio*.55 && t<mejor+radio) {
          float distancia = t-sqrt(discriminante);
          if (distancia>.12 && distancia<mejor) {
            mejor = distancia;
            normal2 = -delta-r*sqrt(discriminante);
          }
        }
      }
      vec3 color;
      if (mejor < 12.) {
        vec3 rebote = reflect(r,normalize(normal2));
        vec3 punto = giro*(p+r*mejor-centro)+centro;
        color = entorno(giro*rebote,punto,.095)*(.32+.25*smoothstep(.2,3.,mejor));
      } else {
        color = entorno(giro*r,giro*(p-centro)+centro,0.);
      }
      gl_FragColor = vec4(color,1.);
    }`;

  function renderer(canvas) {
    const gl = canvas.getContext('webgl',{ alpha:true, antialias:true, powerPreference:'low-power' });
    if (!gl) return null;
    const programa = gl.createProgram();
    function compilar(tipo, texto) {
      const shader = gl.createShader(tipo);
      gl.shaderSource(shader,texto);
      gl.compileShader(shader);
      gl.attachShader(programa,shader);
      gl.deleteShader(shader);
    }
    compilar(gl.VERTEX_SHADER,vertice);
    compilar(gl.FRAGMENT_SHADER,fragmento);
    gl.linkProgram(programa);
    if (!gl.getProgramParameter(programa,gl.LINK_STATUS)) {
      console.warn(gl.getProgramInfoLog(programa));
      return null;
    }
    gl.useProgram(programa);
    gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    for (const [nombre, offset] of [['posicion',0],['normal',12]]) {
      const a = gl.getAttribLocation(programa,nombre);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,offset);
    }
    const ubicacion = nombre => gl.getUniformLocation(programa,nombre);
    const giro = ubicacion('giro'), escala = ubicacion('escala');
    const modelos = [];
    let modeloActual;
    function cargar(id) {
      modeloActual = modelos[id] ??= modelo(id);
      const { vertices, indices, eje, centro } = modeloActual;
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
      gl.uniform4fv(ubicacion('eje[0]'),eje);
      gl.uniform3fv(ubicacion('centro'),centro);
    }
    function dibujar(x,y,z) {
      const { medidas,indices } = modeloActual;
      const { width:w,height:h } = canvas;
      // Dejar espacio para los extremos de la silueta al inclinarla.
      const margen = Math.min(.048, .23*(x*x+y*y+z*z));
      const zoom = Math.min(w/medidas[0],h/medidas[1])*(1-margen)/1.24;
      gl.viewport(0,0,w,h);
      gl.uniform2f(escala,2*zoom/w,2*zoom/h);
      gl.uniformMatrix3fv(giro,false,rotacion(x,y,z));
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    }
    return { cargar, dibujar };
  }

  const pieza = document.getElementById('escultura');
  const boton = document.getElementById('movimiento');
  const portada = pieza.closest('.portada');
  const reducido = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  pieza.append(canvas);

  let motor, id = 0, visible = false, pausado = reducido.matches;
  let tiempo = 0, anterior = 0, frame = 0, entrada = 1, sentido = 1;
  let x = 0, y = 0, metaX = 0, metaY = 0;
  function iniciar() {
    motor = renderer(canvas);
    motor?.cargar(id);
  }
  function dimensionar() {
    const w = pieza.clientWidth*1.24, h = pieza.clientHeight*1.24;
    if (!w || !h) return;
    const densidad = Math.min(devicePixelRatio, 2, 1160/Math.max(w,h));
    canvas.width = Math.round(w*densidad);
    canvas.height = Math.round(h*densidad);
    if (pausado) pieza.classList.remove('activa');
  }
  function animar(ahora) {
    frame = requestAnimationFrame(animar);
    const interactuando = Math.abs(metaX-x)+Math.abs(metaY-y)>.006 || entrada<1;
    const ms = anterior ? ahora-anterior : 34;
    if (ms < (interactuando ? 14 : 31)) return;
    anterior = ahora;
    const dt = Math.min(.06,ms/1000);
    tiempo += dt;
    entrada = Math.min(1,entrada+dt*2.25);
    const mezcla = 1-Math.exp(-dt*7.6);
    x += (metaX-x)*mezcla;
    y += (metaY-y)*mezcla;
    const ola = sin(tiempo*1.12);
    const cambio = sentido*(1-entrada)**3;
    const rx = y*.245 + .054*sin(tiempo*.76);
    const ry = x*.345 + .093*sin(tiempo*.61) + cambio*.45;
    const rz = -x*.065 + .049*sin(tiempo*.87) - cambio*.14;
    const dx = x*2.2, dy = y*1.5 - ola*1.75;
    pieza.style.setProperty('--desplazamiento', (dx*1.3).toFixed(2)+'%');
    pieza.style.setProperty('--sombra', (1-ola*.07).toFixed(3));
    if (motor) {
      motor.dibujar(rx,ry,rz);
      canvas.style.transform = 'translate3d('+dx/1.24+'%,'+dy/1.24+'%,0)';
      pieza.classList.add('activa');
    } else {
      pieza.querySelector('img').style.transform = 'translate3d('+dx+'%,'+dy+'%,0) rotate('+rz+'rad)';
    }
  }

  function actualizar() {
    const ejecutar = visible && !pausado && !document.hidden && !document.querySelector('dialog[open]');
    if (ejecutar && !frame) {
      if (motor === undefined) iniciar();
      anterior = 0;
      frame = requestAnimationFrame(animar);
    } else if (!ejecutar && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    const etiqueta = pausado ? 'Animar escultura' : 'Pausar animación';
    boton.title = etiqueta;
    boton.setAttribute('aria-label',etiqueta);
    boton.classList.toggle('pausado',pausado);
  }
  boton.onclick = () => {
    pausado = !pausado;
    actualizar();
  };
  reducido.addEventListener('change', () => {
    pausado = reducido.matches;
    actualizar();
  });
  pieza.addEventListener('pieza', e => {
    id = e.detail.indice;
    sentido = e.detail.sentido;
    entrada = pausado ? 1 : 0;
    if (pausado || !motor) pieza.classList.remove('activa');
    motor?.cargar(id);
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    motor = null;
    pieza.classList.remove('activa');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    pieza.querySelector('img').style.transform = '';
    iniciar();
  });
  // La influencia es máxima sobre el objeto y cae hacia los bordes de la portada.
  function seguir(e) {
    if (pausado || !visible) return;
    const rect = pieza.getBoundingClientRect();
    const u = (e.clientX-rect.left)/rect.width*2-1;
    const v = (e.clientY-rect.top)/rect.height*2-1;
    const fuerza = 1/Math.max(1,hypot(u,v)*.85);
    metaX = Math.tanh(u*1.45)*fuerza;
    metaY = Math.tanh(v*1.45)*fuerza;
  }
  function soltar() { metaX = metaY = 0; }
  portada.addEventListener('pointermove', seguir, { passive:true });
  pieza.addEventListener('pointerdown', seguir);
  portada.addEventListener('pointerleave', soltar);
  portada.addEventListener('pointercancel', soltar);
  portada.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') soltar(); });
  window.addEventListener('blur', soltar);
  document.addEventListener('visibilitychange', actualizar);
  new MutationObserver(actualizar).observe(document.getElementById('visor'),{attributes:true, attributeFilter:['open']});
  new ResizeObserver(dimensionar).observe(pieza);
  new IntersectionObserver(([entrada]) => {
    visible = entrada.isIntersecting;
    if (!visible) soltar();
    actualizar();
  }).observe(pieza);
  dimensionar();
  actualizar();
})();
