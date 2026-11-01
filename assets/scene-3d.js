import * as T from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { createTowerModel } from './tower-model.js';
import { viewportLayout } from './spatial-layout.js';
import { outdoorCameraPose, cameraDepthRange, cameraZoomLimits } from './camera-framing.js';
import { renderBudget } from './render-budget.js';
import { palette } from './color-theme.js';
import { footprint, expandedSectionOffset } from './tower-geometry.js';
import { createCityEnvironment, cityPalette, citySun } from './city-environment.js';
import { createCityBackdrop } from './city-backdrop.js';
import { readCityTime,createCityClock } from './city-time.js';
import { normalizeViewPreferences, shouldReduceMotion } from './view-preferences.js';
import { outdoorTerrainFloor } from './city-island.js';
import { normalizeAtmosphere } from './penthouse-atmosphere.js';
import { motionEase as ease, motionPhase as phase, staggerProgress, rubberBandProgress, sampleCameraFlight } from './spatial-motion.js';

const lerp = T.MathUtils.lerp;

/** One persistent scene and camera: tower, exploded assembly, and inhabited cutaway. */
export function createSpatialScene({ container, onSelectSection, onSelectRoom, onObjectActivate, onFrame, onContextLost, preferences = {}, shadowComparison = false, debugGeometry = false, clock=()=>new Date() }) {
  let viewPreferences = normalizeViewPreferences(preferences);
  let realCityTime=readCityTime(clock()),cityTime=realCityTime,penthouseAtmosphere=null,timeSignature='';
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' });
  renderer.setClearColor(palette.paper);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.localClippingEnabled = true;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  canvas.className = 'spatial-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Interactive 3D city skyline. Left mouse drag or arrow keys to orbit; scroll or plus and minus to zoom. Click to unfold the main tower.');
  container.append(canvas);
  const scene = new T.Scene();
  const ambient=new T.HemisphereLight(palette.sky,palette.bounce,2.25);scene.add(ambient);
  const light = new T.DirectionalLight('#ffffff', 1.4); light.position.copy(citySun).multiplyScalar(220); scene.add(light);
  const fill = new T.DirectionalLight(palette.fill, .6); fill.position.set(-80, 30, -60); scene.add(fill);
  const model = createTowerModel(); scene.add(model.root);
  const environment=createCityEnvironment(cityTime);scene.add(environment.root);
  const backgrounds = [environment.root, model.ground, model.district.root, model.districtBuildings.root, model.districtDetails.root, model.districtShadows.root, model.waterfront.root,model.landscape.root,model.outskirts.root];
  const backdrop = createCityBackdrop(renderer, backgrounds, model.modules.map(module => module.group));
  // Diagnostic comparison only: production uses baked face/contact shading.
  if(shadowComparison){
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    light.castShadow=true;light.shadow.mapSize.set(1024,1024);
    Object.assign(light.shadow.camera,{left:-180,right:180,top:180,bottom:-180,near:1,far:600});
    light.shadow.bias=-.0003;light.shadow.normalBias=.08;
    model.root.traverse(node=>{if(node.isMesh)node.castShadow=true;});
    const receiver=new T.Mesh(new T.PlaneGeometry(360,360),new T.ShadowMaterial({opacity:.28}));
    receiver.rotation.x=-Math.PI/2;receiver.position.y=-.23;receiver.receiveShadow=true;receiver.name='comparison-shadow-receiver';environment.root.add(receiver);
  }
  const boxCorners = bounds => {
    const points=[];
    for(const x of [bounds.min.x,bounds.max.x]) for(const y of [bounds.min.y,bounds.max.y]) for(const z of [bounds.min.z,bounds.max.z]) points.push(new T.Vector3(x,y,z));
    return points;
  };
  const interiorBounds = new Map(model.modules.map(module=>{
    const rooms=module.interior.rooms.map(room=>({points:boxCorners(room.bounds),center:room.center,radius:room.radius}));
    const points=footprint(module.low+.005,12).flatMap(([x,z])=>[
      new T.Vector3(x,.035-module.base.geometry.parameters.options.depth,z),new T.Vector3(x,module.interior.unit*.6,z),
    ]).concat(rooms.flatMap(room=>room.points),boxCorners(module.interior.architecture.bounds));
    const bounds=new T.Box3().setFromPoints(points);
    return [module,{points,center:bounds.getCenter(new T.Vector3()),radius:bounds.getBoundingSphere(new T.Sphere()).radius,rooms}];
  }));
  const depthReferences = [];
  const timeMaterials=new Set();
  scene.traverse(node => {
    if(node.material?.userData.districtDepth)depthReferences.push(node.material.userData.districtDepth);
    if(node.material?.userData.cityLighting||node.material?.userData.cityNight)timeMaterials.add(node.material);
  });
  const camera = new T.PerspectiveCamera(34, 1, .1, 1000);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = shouldReduceMotion(viewPreferences.motion, reducedMotion.matches);
  model.modules.forEach(module => module.interior.interactions.setReducedMotion(reduceMotion));
  const controls = new OrbitControls(camera, canvas);
  controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.DOLLY, RIGHT: null };
  controls.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_ROTATE };
  controls.enablePan = false;
  controls.enableDamping = !reduceMotion;
  controls.dampingFactor = .1;
  controls.rotateSpeed = .65;
  controls.zoomSpeed = .65;
  controls.minPolarAngle = .04;
  controls.maxPolarAngle = Math.PI - .12;
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  let width = 1, height = 1, mode = 'tower', selected = null;
  let focusedRoom = null, contextRoom = null, activeRoom = 0, hoveredRoom = null, hasViewport = false;
  let expansion = 0, reveal = 0, panel = 0, focusAmount = 0;
  let roomFades = [];
  const cameraVelocity=new T.Vector3(),targetVelocity=new T.Vector3();
  let lastMotionTime=null;
  let districtVisibility = 1;
  let contextVisibility = 1;
  const screenCenter = new T.Vector2(.5, .5);
  let animation = null, frame = 0, effectTimer = null, dirty = true, disposed = false;
  let zoomRange={min:1,max:2};
  let pointerStart = null, hover = null, hoveredObject = null;
  const savedViews = new Map();
  const activePointers = new Set();
  let modelDirty = true, lastProjection = '';
  const cuts = model.modules.map(() => 0);
  const geometryDraws = new Map();
  if(debugGeometry)scene.traverse(node=>{
    if(!node.geometry)return;
    const original=node.onBeforeRender;
    node.onBeforeRender=function(...args){
      original.apply(this,args);
      const geometry=args[3];
      if(geometryDraws.has(geometry.id))return;
      const path=[];let ancestor=node,module=null;
      while(ancestor&&ancestor!==scene){
        path.unshift(ancestor.name||`${ancestor.type}[${ancestor.parent?.children.indexOf(ancestor)??0}]`);
        module??=model.modules.find(candidate=>candidate.group===ancestor)||null;
        ancestor=ancestor.parent;
      }
      geometryDraws.set(geometry.id,{id:geometry.id,uuid:geometry.uuid,type:geometry.type,path:path.join('/'),
        module:module?.id??null,mode,section:selected?.id??null,room:focusedRoom,
        cut:module?cuts[module.index]:null,expansion,animation:animation?.kind??null,progress:animation?.progress??null,
        camera:camera.position.toArray()});
    };
  });
  const projectVector = new T.Vector3();
  const paper = new T.Color(palette.paper);
  const exteriorAmbient=new T.Color('#a5bce0'),exteriorSun=new T.Color(cityPalette.sunlight),exteriorFill=new T.Color('#7895bf');
  const exteriorDirection=new T.Vector3();
  const white = new T.Color('#ffffff');
  const projection = world => {
    projectVector.copy(world).project(camera);
    return { x: (projectVector.x + 1) * width / 2, y: (1 - projectVector.y) * height / 2, visible: projectVector.z > -1 && projectVector.z < 1 };
  };
  function atmosphereState() {
    const active = mode === 'section' && selected?.id === 'penthouse' && penthouseAtmosphere !== null;
    const lamp = model.modules.find(module => module.id === 'penthouse')?.interior.interactions.objects.find(object => object.name === 'Bedside lamp');
    return { ...normalizeAtmosphere(active ? penthouseAtmosphere : null), active,
      appliedHour: cityTime.hour, realHour: realCityTime.hour, lampIllumination: lamp?.illumination || 0, outdoors:backdrop.weatherState() };
  }
  function applyCityTime(state) {
    const signature = `${state.minute}:${state.hour}`;
    if (signature === timeSignature) return false;
    timeSignature = signature; cityTime = state; environment.setTime(state);
    exteriorAmbient.set(state.ambient);exteriorSun.set(state.keyColor);exteriorFill.set(state.fill);
    exteriorDirection.fromArray(state.daylight>.1?state.sunDirection:state.moonDirection);
    for(const material of timeMaterials) {
      const refs=material.userData.cityLighting;
      if(refs){refs.tint.value.set(state.tint);refs.haze.value.set(state.haze);refs.night.value=state.night;}
      if(material.userData.cityNight)material.userData.cityNight.value=state.night;
    }
    canvas.dataset.timeOfDay=state.phase;canvas.dataset.localHour=state.hour.toFixed(3);
    canvas.dataset.daylight=state.daylight.toFixed(4);
    backdrop.invalidate();
    return true;
  }
  function refreshAtmosphere() {
    const active = mode === 'section' && selected?.id === 'penthouse' ? penthouseAtmosphere : null;
    let state = realCityTime;
    if (active?.hour !== null && active?.hour !== undefined) {
      const date = new Date(clock().getTime());
      date.setHours(0, 0, 0, Math.round(active.hour * 3600000));
      state = readCityTime(date);
    }
    let changed = applyCityTime(state);
    changed=backdrop.setWeather({rain:active?.weather==='rain',night:active?state.night:0})||changed;
    clearTimeout(effectTimer);effectTimer=null;
    for (const module of model.modules) {
      changed = module.interior.interactions.setIllumination(object => object.name === 'Bedside lamp',
        module === selected && Boolean(active?.lamps)) || changed;
    }
    canvas.dataset.atmosphere = active ? 'penthouse' : 'local';
    canvas.dataset.interiorBrightness = (active?.brightness ?? 1).toFixed(3);
    canvas.dataset.bedsideLamps = active?.lamps ? 'on' : 'off';
    canvas.dataset.outdoorWeather = active?.weather==='rain'?'rain':'clear';
    canvas.dataset.outdoorNight = (active?state.night:0).toFixed(3);
    if (changed) invalidate();
  }
  function setPenthouseAtmosphere(value) {
    if (disposed) return;
    const next = value === null ? null : normalizeAtmosphere(value);
    if (JSON.stringify(next) === JSON.stringify(penthouseAtmosphere)) return;
    penthouseAtmosphere = next;
    refreshAtmosphere();
    if (mode === 'section' && selected?.id === 'penthouse') invalidate();
  }
  function framing(nextMode, frameWidth = width, frameHeight = height, direction = null) {
    const pose = outdoorCameraPose(nextMode, frameWidth, frameHeight, direction);
    return { target: pose.target, position: pose.position,
      screenCenter: new T.Vector2(pose.layout.centerX / frameWidth, pose.layout.centerY / frameHeight) };
  }
  function interiorFraming(module, roomIndex = null, position = module.group.position) {
    const bounds=interiorBounds.get(module);
    const frame=roomIndex===null?bounds:bounds.rooms[roomIndex];
    const target = position.clone().add(frame.center);
    const offset = camera.position.clone().sub(controls.target);
    const angle = Math.atan2(offset.x, offset.z);
    const layout = viewportLayout(width, height);
    const tan = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    const usableAspect = (layout.rect.right - layout.rect.left) / height;
    const usableHeight = layout.rect.bottom - layout.rect.top;
    const radius = frame.radius;
    const polar = roomIndex!==null ? .83 : layout.stacked ? .60 : .68;
    const direction = new T.Vector3(Math.sin(angle) * Math.sin(polar), Math.cos(polar), Math.cos(angle) * Math.sin(polar));
    const right = new T.Vector3().crossVectors(camera.up, direction).normalize();
    const up = new T.Vector3().crossVectors(direction, right).normalize();
    const horizontal = tan * usableAspect / 1.16, vertical = tan * usableHeight / height / 1.16;
    let distance = radius * 1.8;
    for(const vertex of frame.points) {
      const point=vertex.clone().sub(frame.center);
      distance=Math.max(distance,point.dot(direction)+Math.max(Math.abs(point.dot(right))/horizontal,Math.abs(point.dot(up))/vertical));
    }
    return { target, position: target.clone().addScaledVector(direction, distance),
      screenCenter: new T.Vector2(layout.centerX / width, layout.centerY / height) };
  }
  function containInteriorFlight() {
    if(!animation||mode!=='section'||!selected) return;
    if(animation.kind!=='room' && cuts[selected.index]<.25) return;
    const bounds=interiorBounds.get(selected), targetBounds=focusedRoom===null?bounds:bounds.rooms[focusedRoom];
    const {rect}=viewportLayout(width,height), cx=screenCenter.x*width,cy=screenCenter.y*height;
    if(cx<=rect.left||cx>=rect.right||cy<=rect.top||cy>=rect.bottom) return;
    const tangent=Math.tan(T.MathUtils.degToRad(camera.fov/2))*2/height;
    const left=(cx-rect.left)*tangent/1.03,rightSpace=(rect.right-cx)*tangent/1.03;
    const top=(cy-rect.top)*tangent/1.03,bottom=(rect.bottom-cy)*tangent/1.03;
    const direction=camera.position.clone().sub(controls.target).normalize();
    const right=new T.Vector3().crossVectors(camera.up,direction).normalize(),up=new T.Vector3().crossVectors(direction,right).normalize();
    const initialDistance=camera.position.distanceTo(controls.target);
    let distance=initialDistance;
    for(const vertex of targetBounds.points) {
      const point=vertex.clone().add(selected.group.position).sub(controls.target);
      const x=point.dot(right),y=point.dot(up);
      distance=Math.max(distance,point.dot(direction)+Math.max(x/(x>=0?rightSpace:-left),y/(y>=0?top:-bottom)));
    }
    const fit=animation.kind==='room'?phase(animation.progress,0,.2):phase(cuts[selected.index],.25,.55)*phase(animation.progress,0,.12);
    camera.position.copy(controls.target).addScaledVector(direction,lerp(initialDistance,distance,fit));
  }
  function updateProjection() {
    const { near, far } = cameraDepthRange(camera.position.distanceTo(controls.target));
    const key = `${width}:${height}:${screenCenter.x}:${screenCenter.y}:${near}:${far}`;
    if (key === lastProjection) return;
    lastProjection = key;
    camera.aspect = width / height;
    camera.near = near; camera.far = far;
    camera.setViewOffset(width, height, (.5 - screenCenter.x) * width, (.5 - screenCenter.y) * height, width, height);
  }
  function updateModel() {
    model.modules.forEach((module, index) => {
      const surrounding = mode === 'section' && module !== selected;
      const context = surrounding ? contextVisibility : 1;
      // Room flights keep the other floors isolated; only a scene entry can show them.
      module.group.visible = !surrounding || context > .001;
      const cut = cuts[index];
      // Adjacent modules share the same cut plane in the assembled tower.
      // Keep one shared face until floors separate. The upper face also covers
      // the exposed ledge where the next module steps inward.
      module.caps[0].visible = expansion > .001 || index === model.modules.length - 1;
      module.caps[1].visible = true;
      // Recessed structural slabs are fully enclosed until the sections lift.
      module.base.visible = expansion > .001 || index === model.modules.length - 1;
      module.capPlans.setPresentation(expansion, cut, context);
      module.clip.constant = module.group.position.y + (module.high - module.low) * (1 - cut) + module.interior.unit * .17;
      module.interior.group.visible = cut > .03;
      module.line.color.set(hover === module.id ? module.colors.ink : '#171f2b').lerp(module.cutInk,expansion*.5);
      module.line.opacity = .42 * context;
      module.surface.color.copy(white);
      module.surface.emissive.copy(paper).multiplyScalar((1 - context) * .8);
      module.slabMaterial.color.set(cityPalette.roof).lerp(module.cutTint,expansion).lerp(paper, 1 - context);
      module.base.material.color.set(cityPalette.metal).lerp(module.cutTint,expansion).lerp(paper, module === selected ? focusAmount * .8 : 1 - context);
      module.base.children[0].material.color.set(palette.muted).lerp(module.cutInk,expansion);
      module.base.children[0].material.opacity = (.28 + .52 * expansion) * context * (module === selected ? 1 - focusAmount * .72 : 1);
      module.interior.setFocus?.(module === selected ? contextRoom : null, focusAmount, module===selected?roomFades:null);
    });
    model.groundLine.opacity = .45;
    model.district.setPresentation(0, 0);
    model.districtBuildings.setPresentation(0, 0);
    model.districtDetails.setPresentation(0, 0);
    model.districtShadows.setPresentation(0, 0);
    model.waterfront.setPresentation(0, 0);
    backgrounds.forEach(root => { root.visible = districtVisibility >= .999; });
    model.root.updateMatrixWorld(true);
  }
  function labels() {
    if (mode === 'section' && selected) {
      return selected.interior.anchors.map((anchor, index) => ({ id: String(index), ...projection(anchor.clone().applyMatrix4(selected.group.matrixWorld)) }));
    }
    if (mode !== 'explore') return [];
    return model.modules.map((module, index) => {
      const side = index % 2 ? -1 : 1;
      const point = module.group.position.clone();
      point.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), side * (module.maxRadius + .8));
      point.y += (module.high - module.low) * (index === 0 ? .36 : .5);
      return { id: module.id, side, ...projection(point) };
    });
  }
  function updateEnclosedSurfaces(){
    model.modules.forEach((module,index)=>{
      const cut=cuts[index],ground=index===model.modules.length-1;
      // Closed opaque facades hide their internal plates. During a cutaway,
      // restore the plates until the clipping plane has passed them all.
      if(module.structuralPlates)module.structuralPlates.visible=cut>.0001&&cut<.9999;
      // From above, the closed shell and its slab already cover the bottom cap.
      // Below-view orbits and open rooms still need that closing surface.
      module.caps[0].visible=(expansion>.001||ground)&&(cut>.03||ground||camera.position.y<=module.group.position.y);
    });
  }
  function draw(time = performance.now()) {
    if (disposed || document.hidden) { frame = 0; return; }
    frame = 0;
    clearTimeout(effectTimer);effectTimer=null;
    backdrop.setWeatherTime(reduceMotion?0:time/1000);
    canvas.dataset.rainTime=(reduceMotion?0:time/1000).toFixed(3);
    let moving = false;
    const motionSample=animation?{position:camera.position.clone(),target:controls.target.clone()}:null;
    if (animation) {
      const t = animation.duration === 0 ? 1 : T.MathUtils.clamp((time - animation.start) / animation.duration, 0, 1);
      const e = ease(t);
      animation.progress = t;
      const entering = !animation.continuation && animation.kind === 'scene' && mode === 'section';
      const leaving = !animation.continuation && animation.kind === 'scene' && animation.from.reveal > animation.to.reveal;
      const cameraProgress = entering ? T.MathUtils.clamp((t-.04)/.96,0,1) : t;
      const structureProgress = entering ? T.MathUtils.clamp(t/.76,0,1) : t;
      const cutProgress = entering ? phase(t, .28, .9) : leaving ? phase(t, 0, .65) : e;
      expansion = lerp(animation.from.expansion, animation.to.expansion, e);
      reveal = lerp(animation.from.reveal, animation.to.reveal, e);
      districtVisibility = lerp(animation.from.districtVisibility, animation.to.districtVisibility,
        animation.continuation?e:animation.to.districtVisibility<animation.from.districtVisibility ? phase(t,0,.24)
          : animation.to.districtVisibility>animation.from.districtVisibility ? phase(t,.66,1) : e);
      contextVisibility=lerp(animation.from.contextVisibility,animation.to.contextVisibility,entering?phase(t,.18,.7):e);
      screenCenter.lerpVectors(animation.from.screenCenter, animation.to.screenCenter, entering ? phase(t, .22, .9) : e);
      panel = lerp(animation.from.panel, animation.to.panel, entering ? phase(t, .48, .96) : leaving ? phase(t, 0, .55) : e);
      focusAmount = lerp(animation.from.focusAmount, animation.to.focusAmount, e);
      const focusProgress=animation.continuation?e:entering?phase(t,.55,1):phase(t,.06,.94);
      roomFades=animation.to.roomFades.map((fade,index)=>lerp(animation.from.roomFades[index]||0,fade,focusProgress));
      const pose=sampleCameraFlight(animation.from,animation.to,cameraProgress,animation.path);
      camera.position.copy(pose.position);controls.target.copy(pose.target);
      model.modules.forEach((module, index) => {
        const unfolding=!animation.continuation&&animation.from.expansion!==animation.to.expansion;
        const progress=animation.rubber?rubberBandProgress(t,index,model.modules.length,animation.to.expansion>animation.from.expansion)
          :unfolding?staggerProgress(structureProgress,index,model.modules.length,animation.to.expansion>animation.from.expansion):ease(structureProgress);
        module.group.position.lerpVectors(animation.from.modules[index], animation.to.modules[index], progress);
        cuts[index] = lerp(animation.from.cuts[index], animation.to.cuts[index], cutProgress);
      });
      if(animation.rubber){
        // Let a landing rebound travel up the stack; floors never sink into
        // the section beneath them during the cartoony compression beat.
        for(let index=model.modules.length-2;index>=0;index--){
          const lower=model.modules[index+1];
          model.modules[index].group.position.y=Math.max(model.modules[index].group.position.y,lower.group.position.y+lower.high-lower.low);
        }
      }
      if (t === 1) {
        const done = animation.done;
        animation = null; controls.enabled = true;
        cameraVelocity.set(0,0,0);targetVelocity.set(0,0,0);lastMotionTime=null;
        setControlLimits();
        done?.();
      }
      moving = true;
    }
    if (moving || modelDirty) { updateModel(); modelDirty = false; }
    const objectMotion = selected?.interior.interactions.update(time);
    containInteriorFlight();
    let changed = controls.update();
    if(!animation)changed=constrainCamera()||changed;
    // Measure the rendered pose after containment, so a rapid retarget also
    // preserves the motion of framing corrections rather than an ideal path.
    if(animation&&motionSample){if(lastMotionTime!==null&&time>lastMotionTime){cameraVelocity.copy(camera.position).sub(motionSample.position).divideScalar(time-lastMotionTime);targetVelocity.copy(controls.target).sub(motionSample.target).divideScalar(time-lastMotionTime);}lastMotionTime=time;}
    updateEnclosedSurfaces();
    updateProjection();
    if (dirty || moving || changed || objectMotion?.changed) {
      const distance = camera.position.distanceTo(controls.target);
      for (const reference of depthReferences) reference.value = distance;
      const lighting = amount => {
        const brightness = mode === 'section' && selected?.id === 'penthouse' ? penthouseAtmosphere?.brightness ?? 1 : 1;
        const interiorBrightness = lerp(brightness, 1, amount);
        ambient.color.set(palette.sky).lerp(exteriorAmbient,amount);
        ambient.intensity=lerp(2.25,cityTime.ambientIntensity,amount)*interiorBrightness;
        light.color.copy(white).lerp(exteriorSun,amount);
        light.intensity=lerp(1.4,cityTime.keyIntensity,amount)*interiorBrightness;
        light.position.copy(citySun).lerp(exteriorDirection,amount).multiplyScalar(220);
        fill.color.set(palette.fill).lerp(exteriorFill,amount);
        fill.intensity=lerp(.6,.3+cityTime.daylight*.3,amount)*interiorBrightness;
      };
      renderer.info.reset();
      if (districtVisibility < .999) {
        backdrop.render(scene, camera, 1 - districtVisibility,
          () => { environment.update(camera,1); lighting(1); },
          // Closed sections retain outdoor light while unfolded. Bright reading
          // light fades in only as the detailed interior is actually revealed.
          () => lighting(1 - reveal * (1 - districtVisibility)));
      } else { environment.update(camera,1); lighting(1); renderer.render(scene,camera); }
      canvas.dataset.background = districtVisibility < .999 ? viewPreferences.graphics === 'low' ? 'simplified' : 'blurred' : 'sharp';
      onFrame?.({ mode, selectedId: selected?.id, labels: labels(), expansion, reveal, panel, focusedRoom, activeRoom, hoveredRoom, hoveredObject: hoveredObject?.name || null,
        viewport: viewportLayout(width, height), moving: Boolean(animation) || changed || Boolean(objectMotion?.moving), transitionType: animation?.kind || null,
        azimuth: controls.getAzimuthalAngle(), polar: controls.getPolarAngle(), zoom:zoomState(), reducedMotion:reduceMotion, timeOfDay:cityTime.phase,localHour:cityTime.hour,
        atmosphere:atmosphereState() });
      dirty = false;
    }
    if (animation || changed || objectMotion?.moving) invalidate();
    else if(backdrop.weatherState().rain&&!reduceMotion)effectTimer=setTimeout(()=>{effectTimer=null;invalidate();},33);
  }
  function applyBudget() {
    const budget = renderBudget(width, height, devicePixelRatio, viewPreferences.graphics);
    renderer.setPixelRatio(budget.pixelRatio);
    model.setCompact(budget.compact);
    canvas.dataset.detail = budget.compact ? 'compact' : 'full';
    canvas.dataset.quality = viewPreferences.graphics === 'low' ? '1' : '0';
    canvas.dataset.graphics = viewPreferences.graphics;
    backdrop.setLowGraphics(viewPreferences.graphics === 'low');
    environment.setLowGraphics(viewPreferences.graphics === 'low');
  }
  function invalidate() {
    dirty = true;
    if (!frame && !disposed) {
      frame = requestAnimationFrame(draw);
    }
  }
  function setControlLimits() {
    const radius = focusedRoom === null ? selected?.maxRadius : selected?.interior.rooms[focusedRoom]?.radius;
    const pose = selected ? interiorFraming(selected,focusedRoom) : framing(mode);
    zoomRange=cameraZoomLimits({mode,width,height,fitDistance:pose.position.distanceTo(pose.target),radius:radius||0,focusedRoom:focusedRoom!==null});
    // OrbitControls compares clamped radii exactly. Leave a numerical guard
    // around its bounds; constrainCamera owns the precise rendered hard stops.
    controls.minDistance = zoomRange.min*(1-1e-9);
    controls.maxDistance = zoomRange.max*(1+1e-9);
    controls.maxPolarAngle=selected?Math.PI-.12:Math.acos(T.MathUtils.clamp((1.5-controls.target.y)/camera.position.distanceTo(controls.target),-1,1));
  }
  function zoomState() {
    const distance=camera.position.distanceTo(controls.target),epsilon=Math.max(.001,distance*.00001);
    return {distance,min:zoomRange.min,max:zoomRange.max,canZoomIn:!animation&&distance>zoomRange.min+epsilon,canZoomOut:!animation&&distance<zoomRange.max-epsilon};
  }
  function constrainCamera() {
    const offset=camera.position.clone().sub(controls.target),before=camera.position.clone();
    const distance=T.MathUtils.clamp(offset.length(),zoomRange.min,zoomRange.max);
    offset.setLength(distance);camera.position.copy(controls.target).add(offset);
    if(!selected){
      // Raise the viewing angle on the same radius, so terrain clearance
      // cannot push the camera beyond a hard zoom-out boundary.
      for(let attempt=0;attempt<8;attempt++){
        const floor=outdoorTerrainFloor(camera.position.x,camera.position.z);
        if(camera.position.y>=floor-.001)break;
        const vertical=T.MathUtils.clamp(floor-controls.target.y,-distance,distance);
        const horizontal=Math.hypot(offset.x,offset.z),reach=Math.sqrt(Math.max(0,distance*distance-vertical*vertical));
        if(horizontal>1e-8){offset.x*=reach/horizontal;offset.z*=reach/horizontal;}
        offset.y=vertical;camera.position.copy(controls.target).add(offset);
      }
      const floor=outdoorTerrainFloor(camera.position.x,camera.position.z);
      controls.maxPolarAngle=Math.acos(T.MathUtils.clamp((floor-controls.target.y)/distance,-1,1));
    }
    const changed=before.distanceToSquared(camera.position)>1e-10;
    if(changed)camera.lookAt(controls.target);
    return changed;
  }
  function clearOrbitInertia() {
    const position=camera.position.clone(),target=controls.target.clone();
    // OrbitControls drains damping by applying its remaining motion at once.
    // Clear that residual input, then retain the pose the visitor actually saw.
    controls.enableDamping=false;controls.update();
    camera.position.copy(position);controls.target.copy(target);camera.lookAt(target);
    controls.enableDamping=!reduceMotion;
  }
  function move(to, duration, done, kind = 'scene', {continuation=false,rubber=false}={}) {
    const interrupted=Boolean(animation),remaining=reduceMotion||duration<=0?0:Math.max(1,duration);
    const carry=(velocity,distance)=>interrupted?velocity.clone().multiplyScalar(remaining).clampLength(0,Math.max(.001,distance*.45)):new T.Vector3();
    const carryPosition=carry(cameraVelocity,camera.position.distanceTo(to.position)),carryTarget=carry(targetVelocity,controls.target.distanceTo(to.target));
    clearOrbitInertia();
    controls.minDistance = .01;
    controls.maxDistance = Infinity;
    animation = {
      start: performance.now(), duration: remaining, kind, progress: 0, continuation, rubber:rubber&&!continuation,
      from: { position: camera.position.clone(), target: controls.target.clone(), screenCenter: screenCenter.clone(), districtVisibility, contextVisibility, expansion, reveal, panel, focusAmount, roomFades:[...roomFades], modules: model.modules.map(module => module.group.position.clone()), cuts: [...cuts] },
      to: { focusAmount: 0, districtVisibility, contextVisibility:selected?0:1, roomFades:selected?selected.interior.rooms.map((_,index)=>focusedRoom!==null&&index!==focusedRoom?1:0):[], ...to, position: to.position.clone(), target: to.target.clone(), screenCenter: (to.screenCenter || screenCenter).clone() }, done,
      path:{arc:kind==='room'?.055:selected?.09:.035,yaw:kind==='room'?.035:0,carryPosition,carryTarget},
    };
    controls.enabled = false;
    hover = null; hoveredRoom = null; selected?.interior.setHoveredRoom(null);
    previewObject(null);
    canvas.style.cursor = 'grab';
    invalidate();
  }
  function goTo(nextMode, id, { instant = false, onComplete, reset = false, roomIndex = null } = {}) {
    model.modules.forEach(module => module.interior.interactions.reset());
    const previousMode = mode;
    const previousSection = selected;
    const direction = camera.position.clone().sub(controls.target);
    const exploreDirection=new T.Vector3(direction.x,Math.hypot(direction.x,direction.z)/Math.tan(1.13),direction.z);
    if (previousMode !== 'section' && previousMode !== nextMode && !reset) {
      // Interrupted outdoor flights remember their destination, not a half-pose.
      const pose = animation?.kind === 'scene' ? animation.to : { position: camera.position, target: controls.target, screenCenter };
      savedViews.set(previousMode, { position: pose.position.clone(), target: pose.target.clone(), screenCenter: pose.screenCenter.clone() });
    }
    if (reset) savedViews.delete(nextMode);
    mode = nextMode;
    modelDirty = true;
    selected = nextMode === 'section' ? model.modules.find(module => module.id === id) : null;
    refreshAtmosphere();
    const validRoom=selected&&Number.isInteger(roomIndex)&&selected.interior.rooms[roomIndex]?roomIndex:null;
    focusedRoom = validRoom; contextRoom = validRoom; activeRoom = validRoom??0; hoveredRoom = null;
    if(selected!==previousSection)roomFades=selected?selected.interior.rooms.map(()=>0):[];
    canvas.dataset.focusedRoom = validRoom===null?'':String(validRoom);
    selected?.interior.setActiveRoom(activeRoom);
    selected?.interior.setHoveredRoom(null);
    if (nextMode === 'section' && !selected) throw new Error('Unknown section');
    if (nextMode === 'section' && !savedViews.has('explore')) savedViews.set('explore', framing('explore', width, height, exploreDirection));
    // Resolve expanded transforms before calculating the destination floor's position.
    const desiredExpansion = nextMode === 'tower' ? 0 : 1;
    const modulePositions = model.modules.map((module, index) => {
      const offset=new T.Vector3(...expandedSectionOffset(index)).multiplyScalar(desiredExpansion);
      offset.y+=module.low+(selected&&module!==selected?(selected.index-index)*105:0);
      return offset;
    });
    let pose;
    if (selected) pose = interiorFraming(selected, validRoom, modulePositions[selected.index]);
    else if (!reset && previousMode !== nextMode && savedViews.has(nextMode)) pose = savedViews.get(nextMode);
    else pose = framing(nextMode, width, height, reset ? null : nextMode==='explore'?exploreDirection:direction);
    const to = { ...pose, focusAmount:validRoom===null?0:1, expansion: desiredExpansion, districtVisibility: nextMode==='tower' ? 1 : 0, reveal: selected ? 1 : 0, panel: selected ? 1 : 0, modules: modulePositions, cuts: model.modules.map(module => module === selected ? 1 : 0) };
    move(to, instant ? 0 : nextMode === 'section' ? 1850 : previousMode === 'section' ? 1550 : 1300, onComplete,'scene',
      {rubber:previousMode!=='section'&&nextMode!=='section'&&previousMode!==nextMode});
    canvas.dataset.mode = nextMode;
    canvas.dataset.section = selected?.id || '';
    canvas.setAttribute('aria-label', selected ? `3D cutaway of ${selected.name}: ${selected.theme}. Drag or use arrow keys to orbit. Pinch, scroll or use zoom buttons to zoom. Click or tap furniture to animate it and explore its room. Keyboard object controls are in the room content panel.` : 'Interactive 3D city skyline. Drag or use arrow keys to orbit; pinch, scroll or use zoom buttons to zoom. Click or tap to unfold the main tower.');
  }
  function focusRoom(index, { instant = false } = {}) {
    if (!selected || animation?.kind === 'scene' || !Number.isInteger(index) || !selected.interior.rooms[index]) return;
    activeRoom = index; focusedRoom = index; contextRoom = index;
    selected.interior.setActiveRoom(index);
    canvas.dataset.focusedRoom = String(index);
    const to = { ...interiorFraming(selected, index), expansion, reveal, panel,
      focusAmount: 1, modules: model.modules.map(module => module.group.position.clone()), cuts: [...cuts] };
    move(to, instant ? 0 : 760, null, 'room');
  }
  function overview() {
    if (!selected || animation?.kind === 'scene') return;
    focusedRoom = null;
    canvas.dataset.focusedRoom = '';
    const to = { ...interiorFraming(selected), expansion, reveal, panel,
      modules: model.modules.map(module => module.group.position.clone()), cuts: [...cuts] };
    move(to, 760, null, 'room');
  }
  function previewObject(object) {
    if (hoveredObject === object) return;
    hoveredObject = object;
    selected?.interior.interactions.hover(object);
    canvas.dataset.hoveredObject = object ? String(object.id) : '';
    invalidate();
  }
  function activateObject(id, { notify = true } = {}) {
    if (!selected || animation?.kind === 'scene') return;
    const object = selected.interior.interactions.objects.find(object => object.id === id);
    if (!object) return;
    selected.interior.interactions.activate(object, performance.now());
    invalidate();
    if (notify) onObjectActivate?.({sectionId:selected.id,roomIndex:object.roomIndex,name:object.name,id:object.id});
  }
  function hit(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
    if (mode === 'section' && selected) {
      const found = raycaster.intersectObjects(selected.interior.pickables, false)[0];
      return found ? { roomIndex: found.object.userData.roomIndex, object: selected.interior.interactions.resolve(found) } : null;
    }
    const found = raycaster.intersectObjects(model.modules.flatMap(module => module.shell.children).filter(item => item.isMesh), false)[0];
    if (!found) return null;
    if (mode === 'tower' && districtVisibility > .5) {
      const scenery = [environment.root.getObjectByName('city-ground'),...model.districtBuildings.root.children, ...model.districtDetails.root.children, ...model.waterfront.root.children,...model.landscape.root.children,...model.outskirts.root.children].filter(item => item.isMesh);
      const obstacle = raycaster.intersectObjects(scenery, false)[0];
      if (obstacle && obstacle.distance < found.distance - .01) return null;
    }
    return found.object.userData.sectionId ?? null;
  }
  canvas.addEventListener('pointerdown', event => {
    // Pointer type, rather than device detection, also handles touch laptops.
    controls.rotateSpeed = event.pointerType === 'touch' ? .3 : .65;
    controls.dampingFactor = event.pointerType === 'touch' ? .16 : .1;
    previewObject(null);
    if (hoveredRoom !== null || hover !== null) {
      hover = null; hoveredRoom = null; selected?.interior.setHoveredRoom(null); modelDirty = true; invalidate();
    }
    canvas.style.cursor = event.button === 0 || event.pointerType === 'touch' ? 'grabbing' : 'grab';
    activePointers.add(event.pointerId);
    if (activePointers.size > 1) { if (pointerStart) pointerStart.cancelled = true; return; }
    pointerStart = { x: event.clientX, y: event.clientY, button: event.button, id: event.pointerId, cancelled: false };
  });
  canvas.addEventListener('pointerup', event => {
    canvas.style.cursor = 'grab';
    activePointers.delete(event.pointerId);
    const start = pointerStart; pointerStart = null;
    if (!start || start.cancelled || start.id !== event.pointerId || start.button !== 0 || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5 || animation) return;
    const found = hit(event);
    if (found === null) return;
    if (mode === 'section') {
      if (focusedRoom !== found.roomIndex) onSelectRoom?.(found.roomIndex);
      if (found.object) activateObject(found.object.id);
    }
    else onSelectSection?.(mode === 'tower' ? null : found);
  });
  canvas.addEventListener('pointercancel', event => { activePointers.delete(event.pointerId); pointerStart = null; canvas.style.cursor = 'grab'; });
  canvas.addEventListener('lostpointercapture', event => { activePointers.delete(event.pointerId); if (pointerStart?.id === event.pointerId) pointerStart.cancelled = true; });
  canvas.addEventListener('pointermove', event => {
    if (pointerStart && event.pointerId === pointerStart.id && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) pointerStart.cancelled = true;
    if (event.buttons || animation || event.pointerType === 'touch') return;
    const found = hit(event);
    const next = mode !== 'section' ? found : null;
    const nextRoom = mode === 'section' ? found?.roomIndex ?? null : null;
    const nextObject = mode === 'section' ? found?.object ?? null : null;
    canvas.style.cursor = found !== null ? 'pointer' : 'grab';
    if (hoveredRoom !== nextRoom) { hoveredRoom = nextRoom; selected?.interior.setHoveredRoom(nextRoom); invalidate(); }
    if (hoveredObject !== nextObject) { previewObject(nextObject); invalidate(); }
    if (hover !== next) { hover = next; modelDirty = true; invalidate(); }
  });
  canvas.addEventListener('pointerleave', () => { hover = null; hoveredRoom = null; previewObject(null); selected?.interior.setHoveredRoom(null); modelDirty = true; invalidate(); });
  function zoom(direction) {
    if (animation || !controls.enabled) return;
    const currentDistance=camera.position.distanceTo(controls.target);
    if(direction>0?currentDistance<=zoomRange.min+.00001:currentDistance>=zoomRange.max-.00001)return;
    clearOrbitInertia();
    const offset = camera.position.clone().sub(controls.target);
    const distance = T.MathUtils.clamp(offset.length() * (direction > 0 ? .9 : 1 / .9), zoomRange.min, zoomRange.max);
    if(Math.abs(distance-offset.length())<.00001)return;
    camera.position.copy(controls.target).add(offset.setLength(distance));
    controls.update(); invalidate();
  }
  canvas.addEventListener('keydown', event => {
    if (animation) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (mode === 'tower') onSelectSection?.(null);
      return;
    }
    if (['+', '=', '-'].includes(event.key)) { event.preventDefault(); zoom(event.key === '-' ? -1 : 1); return; }
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    clearOrbitInertia();
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new T.Spherical().setFromVector3(offset);
    if (event.key === 'ArrowLeft') spherical.theta -= .13;
    else if (event.key === 'ArrowRight') spherical.theta += .13;
    else if (event.key === 'ArrowUp') spherical.phi = Math.max(.04, spherical.phi - .1);
    else if (event.key === 'ArrowDown') spherical.phi = Math.min(Math.PI - .12, spherical.phi + .1);
    else return;
    event.preventDefault();
    camera.position.copy(controls.target).add(new T.Vector3().setFromSpherical(spherical));
    controls.update(); invalidate();
  });
  const resize = () => {
    const bounds = container.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0 || (hasViewport && width === bounds.width && height === bounds.height)) return;
    const oldWidth = width, oldHeight = height;
    const offset = camera.position.clone().sub(controls.target);
    const oldPose = selected ? interiorFraming(selected, focusedRoom) : framing(mode, width, height, offset);
    const targetAdjustment = controls.target.clone().sub(oldPose.target);
    const zoom = hasViewport ? offset.length() / oldPose.position.distanceTo(oldPose.target) : 1;
    width = bounds.width; height = bounds.height;
    applyBudget();
    renderer.setSize(width, height);
    if (hasViewport) for (const [viewMode, saved] of savedViews) {
      const viewDirection = saved.position.clone().sub(saved.target);
      const oldFrame = framing(viewMode, oldWidth, oldHeight, viewDirection), newFrame = framing(viewMode, width, height, viewDirection);
      const scale = newFrame.position.distanceTo(newFrame.target) / oldFrame.position.distanceTo(oldFrame.target);
      const adjustment = saved.target.clone().sub(oldFrame.target);
      saved.target.copy(newFrame.target).add(adjustment);
      saved.position.copy(saved.target).addScaledVector(viewDirection, scale);
      saved.screenCenter.copy(newFrame.screenCenter);
    }
    if (!animation) {
      const pose = selected ? interiorFraming(selected, focusedRoom) : framing(mode, width, height, hasViewport ? offset : null);
      const distance = pose.position.distanceTo(pose.target) * zoom;
      if (hasViewport && !selected) pose.target.add(targetAdjustment);
      camera.position.copy(hasViewport ? pose.target.clone().addScaledVector(offset.normalize(), distance) : pose.position);
      controls.target.copy(pose.target);
      screenCenter.copy(pose.screenCenter);
    } else {
      let pose;
      if (selected) pose = interiorFraming(selected, focusedRoom, animation.to.modules[selected.index]);
      else {
        const viewDirection = animation.to.position.clone().sub(animation.to.target);
        const oldFrame = framing(mode, oldWidth, oldHeight, viewDirection), newFrame = framing(mode, width, height, viewDirection);
        const scale = newFrame.position.distanceTo(newFrame.target) / oldFrame.position.distanceTo(oldFrame.target);
        const target = newFrame.target.clone().add(animation.to.target.clone().sub(oldFrame.target));
        pose = { target, position: viewDirection.multiplyScalar(scale).add(target), screenCenter: newFrame.screenCenter };
      }
      const remaining = animation.duration - (performance.now() - animation.start);
      move({ ...animation.to, ...pose }, remaining, animation.done, animation.kind,{continuation:true});
    }
    hasViewport = true;
    if (!animation) setControlLimits();
    controls.update(); invalidate();
  };
  const observer = new ResizeObserver(resize); observer.observe(container);
  const visibility = () => { clearTimeout(effectTimer);effectTimer=null;if (!document.hidden) { clockWatch.refresh();invalidate(); } };
  const motionChange = () => {
    reduceMotion = shouldReduceMotion(viewPreferences.motion, reducedMotion.matches);
    model.modules.forEach(module => module.interior.interactions.setReducedMotion(reduceMotion));
    clearOrbitInertia();
    if (reduceMotion && animation) { animation.start = performance.now(); animation.duration = 0; }
    invalidate();
  };
  document.addEventListener('visibilitychange', visibility);
  reducedMotion.addEventListener('change', motionChange);
  controls.addEventListener('change', invalidate);
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); onContextLost?.(); });
  const clockWatch=createCityClock(state=>{
    realCityTime=state;refreshAtmosphere();
  },{now:clock,hidden:()=>document.hidden});
  resize();
  goTo('tower', null, { instant: true });
  return {
    geometryInventory(){return {enabled:debugGeometry,rendered:geometryDraws.size,records:[...geometryDraws.values()]};},
    metrics() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, lines: renderer.info.render.lines, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length, pixelRatio: renderer.getPixelRatio(), quality: viewPreferences.graphics === 'low' ? 1 : 0, zoom:zoomState(), reducedMotion:reduceMotion, graphics:viewPreferences.graphics, background: canvas.dataset.background, backdrop: backdrop.metrics(), timeOfDay:{hour:cityTime.hour,phase:cityTime.phase,daylight:cityTime.daylight,sun:cityTime.sunVisibility,moon:cityTime.moonVisibility,stars:cityTime.stars}, atmosphere:atmosphereState(), near:camera.near, far:camera.far, width, height }; },
    setPenthouseAtmosphere,
    setPreferences(value) {
      viewPreferences = normalizeViewPreferences({ ...viewPreferences, ...value });
      motionChange(); applyBudget(); renderer.setSize(width, height); backdrop.invalidate(); invalidate();
    },
    zoom,
    refreshTime() { clockWatch.refresh(); },
    refreshLabels() { invalidate(); },
    goTo,
    focusRoom,
    overview,
    objectsForRoom(sectionId, roomIndex) {
      return (model.modules.find(module => module.id === sectionId)?.interior.interactions.objects || [])
        .filter(object => object.roomIndex === roomIndex).map(({ id, name }) => ({ id, name }));
    },
    hoverObject(id) {
      const object = !animation && selected?.interior.interactions.objects.find(object => object.id === id) || null;
      previewObject(object); invalidate();
    },
    activateObject,
    hoverRoom(index) {
      previewObject(null);
      const next = !animation && Number.isInteger(index) && selected?.interior.rooms[index] ? index : null;
      if (hoveredRoom === next) return;
      hoveredRoom = next; selected?.interior.setHoveredRoom(next); invalidate();
    },
    reset() { if (selected) overview(); else if (!animation) goTo(mode, selected?.id, { reset: true }); },
    focus() { canvas.focus({ preventScroll: true }); },
    dispose() {
      disposed = true; clockWatch.dispose();clearTimeout(effectTimer);cancelAnimationFrame(frame); observer.disconnect();
      document.removeEventListener('visibilitychange', visibility); controls.dispose();
      reducedMotion.removeEventListener('change', motionChange);
      const geometries = new Set(), materials = new Set();
      for(const geometry of environment.terrainGeometries)geometries.add(geometry);
      for (const module of model.modules) { geometries.add(module.lineGeometry); geometries.add(module.coarseLineGeometry); }
      scene.traverse(item => {
        if (item.geometry) geometries.add(item.geometry);
        if (item.material) (Array.isArray(item.material) ? item.material : [item.material]).forEach(material => materials.add(material));
      });
      backdrop.dispose(); geometries.forEach(geometry => geometry.dispose()); materials.forEach(material => material.dispose());light.shadow.map?.dispose();renderer.dispose(); canvas.remove();
    },
  };
}
