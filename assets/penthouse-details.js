import * as T from './vendor/three.module.min.js';

/** Four visitor spaces, built into the existing room batches and object picker. */
export function furnishPenthouse(index, p, api) {
  const { box, cylinder, ring, sphere, wire, interact, sofa, plant, bookcase } = api;
  const part = (x,y,z,w,h,d,material='structure',turn=0) => box(p,x,y,z,w,h,d,material,turn);
  const note = (name, build) => {
    p.userData.features ??= [];
    p.userData.features.push(name);
    build();
  };
  const group = (parent,x,y,z,turn=0) => {
    const g=new T.Group();g.position.set(x,y,z);g.rotation.y=turn;parent.add(g);return g;
  };
  function rug(x,z,w,d) {
    part(x,.0125,z,w,.025,d,'glass');
    for(const side of [-1,1])part(x,.028,z+side*(d/2-.08),w-.12,.006,.025,'equipment');
  }
  function cabinet(x,z,w=1.2,h=.95,d=.9) {
    part(x,h/2,z,w,h,d,'equipment');
    part(x,h+.045,z,w+.06,.08,d+.06);
    for(const y of [h*.25,h*.71]) {
      part(x,y,z+d/2+.025,w-.12,h*.37,.045,'structure');
      part(x,y,z+d/2+.054,w*.3,.035,.025,'ink');
    }
  }
  function lamp(x,z,y) {
    interact(p,'Bedside lamp','display',()=>{
      cylinder(p,x,y+.045,z,.22,.08,'equipment');
      part(x,y+.43,z,.045,.7,.045,'ink');
      cylinder(p,x,y+.84,z,.34,.34,'structure');
      cylinder(p,x,y+.66,z,.26,.025,'glass');
      cylinder(p,x,y+1.035,z,.045,.065,'ink');
    });
  }
  function cushionChair(x,z,turn=0,name='Lounge chair') {
    interact(p,name,'sofa',()=>{
      const g=group(p,x,0,z,turn);
      box(g,0,.45,0,1.5,.4,1.35,'equipment');
      box(g,0,.73,-.04,1.24,.16,1.1,'glass');
      box(g,0,1.09,.58,1.5,.88,.16,'structure');
      for(const side of [-1,1])box(g,side*.67,.88,-.05,.16,.4,1.06,'structure');
      for(const dx of [-.52,.52])for(const dz of [-.43,.43])cylinder(g,dx,.12,dz,.055,.24,'ink');
    });
  }
  function books(x,y,z,name='Stack of books') {
    interact(p,name,'paper',()=>{
      for(let i=0;i<3;i++) {
        const turn=(i-1)*.08;
        box(p,x,y+.045+i*.095,z,.62,.085,.45,i%2?'glass':'equipment',turn);
        box(p,x,y+.045+i*.095,z+.229,.5,.042,.014,'structure',turn);
      }
    });
  }
  function art(x,z,kind='shapes') {
    // A floor-supported feature board, not art floating between the furnishings
    // and the real bay wall. Supports stay inside the existing frame footprint.
    for(const side of [-1,1]) {
      part(x+side*1.08,1.1,z,.065,2.2,.075,'equipment');
      part(x+side*1.08,.06,z+.02,.4,.12,.14,'equipment');
    }
    part(x,2.7,z,2.65,1.45,.10,'equipment');
    part(x,2.7,z+.06,2.46,1.26,.025,'structure');
    if(kind==='stars') {
      const points=[[-.9,.28],[-.48,-.14],[-.05,.12],[.45,-.27],[.92,.25]];
      for(const [dx,dy]of points)sphere(p,x+dx,2.7+dy,z+.09,.055,'glass');
      wire(p,points.map(([dx,dy])=>[x+dx,2.7+dy,z+.09]),'ink',.012);
    }else{
      const disc=cylinder(p,x-.55,2.85,z+.09,.28,.025,'glass');disc.rotation.x=Math.PI/2;
      part(x+.45,2.7,z+.09,.58,.72,.022,'equipment',.12);
      part(x-.35,2.34,z+.09,1.05,.025,.02,'ink');
    }
  }
  function toyRobot(x,z) {
    interact(p,'Toy robot','bounce',()=>{
      for(const side of [-1,1]) {
        part(x+side*.2,.13,z+.035,.31,.18,.4,'ink');
        part(x+side*.2,.22,z-.005,.29,.11,.34,'equipment');
        cylinder(p,x+side*.2,.38,z,.12,.14,'structure');
        const shin=cylinder(p,x+side*.2,.48,z,.105,.24,'equipment');shin.rotation.z=side*.06;
        sphere(p,x+side*.2,.58,z,.13,'structure');
        const thigh=cylinder(p,x+side*.2,.76,z,.13,.31,'equipment');thigh.rotation.z=side*.08;
        cylinder(p,x+side*.2,.91,z,.16,.075,'ink');
        const arm=cylinder(p,x+side*.48,.91,z,.09,.43,'structure');arm.rotation.z=side*.17;
        sphere(p,x+side*.53,.69,z,.12,'equipment');
        cylinder(p,x+side*.54,.52,z,.085,.16,'ink');
        part(x+side*.54,.42,z+.035,.16,.11,.19,'equipment',side*.15);
        part(x+side*.54,.405,z+.14,.075,.02,.02,'glass');
      }
      const body=sphere(p,x,.99,z,.42,'structure');body.scale.set(.43,.42,.31);
      part(x,1.03,z+.274,.52,.43,.045,'equipment');
      part(x,1.045,z+.301,.39,.24,.018,'glass');
      part(x,1.1,z+.314,.23,.11,.01,'ink');
      for(let i=0;i<3;i++)part(x-.11+i*.11,.94,z+.315,.055,.018,.01,'equipment');
      for(const side of [-1,1]) {
        cylinder(p,x+side*.25,.94,z+.308,.028,.018,'glass');
        cylinder(p,x+side*.25,1.17,z+.308,.022,.018,'ink');
      }
      const neck=cylinder(p,x,1.28,z,.095,.16,'ink');
      const head=sphere(p,x,1.52,z,.32,'equipment');head.scale.set(.39,.31,.32);
      part(x,1.52,z+.278,.47,.21,.055,'structure');
      for(const side of [-1,1]) {
        sphere(p,x+side*.115,1.54,z+.314,.052,'glass');
        sphere(p,x+side*.115,1.54,z+.354,.022,'ink');
      }
      part(x,1.42,z+.316,.12,.025,.012,'ink');
      cylinder(p,x,1.83,z,.024,.25,'ink');
      sphere(p,x,1.96,z,.07,'glass');
      for(const side of [-1,1])cylinder(p,x+side*.37,1.49,z,.11,.15,'structure').rotation.z=Math.PI/2;
    });
  }

  if(index===0) {
    note('Bedroom with separate sleeping, bedside and computer work areas',()=>{
      rug(-.8,-.35,3.65,4.85);
      const bedFrame=part(-.75,.35,-.45,2.85,.38,4.0,'equipment');
      for(const x of [-1.85,.35])for(const z of [-2.08,1.2])part(x,.13,z,.15,.26,.15,'ink');
      part(-.75,.71,-.4,2.65,.34,3.76,'structure');
      part(-.75,1.15,-2.50,2.95,1.5,.16,'equipment');
      for(const x of [-1.8,-1.1,-.4,.3])part(x,1.15,-2.4075,.035,1.22,.025,'glass');
      interact(p,'Pillows and duvet','sofa',()=>{
        const duvet=part(-.75,.965,.19,2.64,.17,2.42,'glass');
        for(const x of [-1.4,-.1])part(x,1.015,-1.66,1.1,.25,.62,'structure');
        // Stitch the hem onto the actual rounded cover. Flat strips floated
        // above its bevel and their box outlines crossed the blanket's edges.
        duvet.updateMatrix();
        const probe=new T.Mesh(duvet.geometry,duvet.material);probe.updateMatrixWorld(true);
        const ray=new T.Raycaster(),points=[];
        for(let i=0;i<=48;i++){
          ray.set(new T.Vector3(-.4+i/48*.8,1,.33),new T.Vector3(0,-1,0));
          const hit=ray.intersectObject(probe,false)[0];
          if(!hit)throw new Error('The duvet hem must remain on the cover');
          const point=hit.point.applyMatrix4(duvet.matrix);point.y+=.009;points.push(point);
        }
        const path=new T.CurvePath();
        for(let i=1;i<points.length;i++)path.add(new T.LineCurve3(points[i-1],points[i]));
        const hem=new T.Mesh(new T.TubeGeometry(path,96,.0035,4,false),bedFrame.material);
        hem.userData.surface='equipment';hem.userData.outline=false;p.add(hem);
      });
      cabinet(1.45,-1.75,1.2,.95,1.1);
      lamp(1.65,-1.94,1.035);books(1.17,1.035,-1.45,'Bedside books');
      interact(p,'Slippers','bounce',()=>{
        for(const side of [-1,1]) {
          const x=.91+side*.18;
          part(x,.075,1.94,.23,.15,.56,'equipment',-.1);
          part(x,.17,1.8,.23,.05,.25,'glass',-.1);
        }
      });
      interact(p,'Soft ottoman','sofa',()=>{
        part(-.75,.32,2.75,1.15,.64,1.1,'equipment');
        part(-.75,.69,2.75,1.11,.12,1.06,'glass');
      });
      plant(p,-3.1,2.6);
      note('Side-wall computer workstation with a task chair and clear sitting space',()=>{
        // Face the monitor into a dedicated work area, away from the headboard.
        // All desk components share this transform before the room is fitted.
        const workstation=group(p,3.75,0,.35,-Math.PI/2);
        const deskPart=(x,y,z,w,h,d,mat='structure')=>box(workstation,x,y,z,w,h,d,mat);
        interact(workstation,'Bedroom computer desk','pulse',()=>{
          deskPart(0,1.55,0,2.8,.14,1.25,'equipment');
          for(const x of [-1.22,1.22])for(const z of [-.48,.48])deskPart(x,.75,z,.085,1.5,.085,'equipment');
          deskPart(0,.35,-.49,2.45,.08,.075,'equipment');
          deskPart(-.99,.63,-.14,.43,1.18,.66,'ink');
          for(const y of [.39,.58,.77])deskPart(-.99,y,.198,.29,.035,.018,'equipment');
          deskPart(0,1.67,-.32,.72,.09,.38,'ink');
          deskPart(0,1.91,-.32,.075,.45,.075,'ink');
          deskPart(0,1.65,.31,1.14,.04,.33,'structure');
          for(let row=0;row<3;row++)for(let col=0;col<9;col++)deskPart(-.49+col*.12,1.675,.2+row*.105,.085,.01,.06,'equipment');
          const mouse=sphere(workstation,.89,1.68,.32,.1,'glass');mouse.scale.set(.1,.045,.14);
        });
        interact(workstation,'Bedroom computer monitor','display',()=>{
          deskPart(0,2.36,-.32,1.8,1.05,.12,'ink');
          deskPart(0,2.36,-.251,1.64,.89,.018,'glass');
          deskPart(-.39,2.49,-.236,.67,.34,.012,'structure');
          for(let i=0;i<3;i++)deskPart(.3,2.53-i*.16,-.236,.39,.04,.012,'equipment');
        });
        interact(workstation,'Bedroom computer chair','seat',()=>{
          const chair=group(workstation,0,0,1.37);
          cylinder(chair,0,.46,0,.07,.56,'ink');
          for(let i=0;i<5;i++){
            const a=i*Math.PI*2/5,x=Math.cos(a)*.5,z=Math.sin(a)*.5;
            wire(chair,[[0,.23,0],[x,.12,z]],'equipment',.04);
            const wheel=cylinder(chair,x,.09,z,.09,.075,'ink');wheel.rotation.z=Math.PI/2;wheel.rotation.y=-a;
          }
          box(chair,0,.78,0,1.06,.13,.97,'equipment');
          box(chair,0,.88,-.025,1.0,.14,.9,'glass');
          const back=box(chair,0,1.34,.42,.99,.96,.12,'equipment');back.rotation.x=.1;
          const pad=box(chair,0,1.35,.345,.86,.79,.07,'glass');pad.rotation.x=.1;
          for(const side of [-1,1]){
            box(chair,side*.49,1.045,.06,.055,.33,.055,'equipment');
            box(chair,side*.49,1.24,.035,.12,.075,.63,'structure');
          }
        });
      });
    });
  }else if(index===1) {
    note('Play lounge with a console, arcade, tabletop game and toy robot',()=>{
      rug(-.9,.2,4.1,4.6);
      // A layered rug with a woven border and restrained corner details.
      part(-.9,.027,.2,3.91,.006,4.39,'structure');
      for(const x of [-2.77,.97])part(x,.031,.2,.018,.004,4.12,'equipment');
      for(const z of [-1.82,2.22])part(-.9,.031,z,3.74,.004,.018,'equipment');
      interact(p,'Lounge sofa','sofa',()=>{
        const g=group(p,-1.1,0,1.05,Math.PI);
        box(g,0,.36,0,3.45,.26,1.42,'structure');
        box(g,0,.55,0,3.55,.46,1.5,'equipment');
        for(const side of [-1,1]) {
          box(g,side*1.53,.78,-.25,.48,.86,1.15,'structure');
          box(g,side*1.52,.83,-.24,.39,.66,1.0,'equipment');
          for(const legX of [side*1.42,side*1.67])for(const legZ of [-.48,.48])
            cylinder(g,legX,.12,legZ,.055,.24,'ink');
        }
        for(const x of [-.78,.78]) {
          box(g,x,.8,-.03,1.45,.19,1.12,'glass');
          box(g,x,.92,-.43,1.36,.035,.025,'structure');
          box(g,x,1.23,-.57,1.38,.88,.2,'equipment');
          box(g,x,1.21,-.455,1.15,.65,.035,'glass');
          box(g,x,1.25,-.433,.86,.015,.008,'equipment');
        }
        for(const x of [-1.56,-.52,.52,1.56])
          box(g,x,.56,.52,.012,.31,.008,'ink');
      });
      // Low walnut media unit: separate carcass, plinth, drawer fronts and hardware.
      part(-1,.38,-2.65,3.72,.62,.82,'structure');
      part(-1,.735,-2.65,3.88,.12,.94,'equipment');
      for(const x of [-2.63,.63])for(const z of [-2.99,-2.31])
        part(x,.09,z,.12,.18,.12,'ink');
      part(-1,.4,-2.225,3.52,.43,.045,'equipment');
      for(const x of [-2.19,-1.39,.25]) {
        part(x,.4,-2.19,.018,.3,.014,'structure');
        part(x+.31,.4,-2.187,.018,.3,.014,'structure');
        part(x+.155,.4,-2.174,.095,.026,.022,'ink');
      }
      // Screen and bezel move together; the low media cabinet stays fixed.
      part(-1,1.08,-2.65,.14,.48,.18,'ink');
      part(-1,.84,-2.65,1.25,.07,.48,'equipment');
      interact(p,'Game screen','display',()=>{
        part(-1,2.2,-2.65,3.12,1.8,.15,'ink');
        part(-1,2.2,-2.566,2.99,1.68,.025,'structure');
        part(-1,2.2,-2.548,2.88,1.57,.018,'glass');
        part(-1,1.36,-2.536,.5,.025,.01,'equipment');
        sphere(p,.43,1.36,-2.531,.018,'glass');
        for(let col=0;col<8;col++) {
          const height=.11*(1+((col*3)%5));
          part(-2.13+col*.325,1.79+height/2,-2.532,.19,height,.012,col%2?'equipment':'structure');
        }
        part(-.4,2.63,-2.531,1.33,.035,.012,'equipment');
        for(let i=0;i<3;i++)part(.13+i*.12,2.63,-2.526,.06,.012,.006,'glass');
      });
      interact(p,'Game console','display',()=>{
        part(.28,.91,-2.58,.66,.22,.48,'ink');
        part(.28,1.035,-2.58,.62,.075,.44,'equipment');
        part(.28,1.078,-2.58,.55,.018,.38,'structure');
        part(.28,.91,-2.326,.43,.13,.018,'structure');
        part(.28,.91,-2.312,.34,.045,.01,'ink');
        part(.28,1.01,-2.309,.12,.012,.008,'glass');
        for(let i=0;i<5;i++)part(.03+i*.045,.9,-2.307,.014,.045,.008,'ink');
        for(const x of [-.02,.58])part(x,.82,-2.58,.035,.025,.25,'ink');
        for(let i=0;i<4;i++)part(.07+i*.12,1.088,-2.68,.055,.008,.012,'ink');
      });
      // Coffee-height game table with a solid apron, splayed feet and inlaid board.
      part(-1.1,.58,-.55,2.3,.15,1.0,'structure');
      for(const x of [-2.03,-.17])for(const z of [-.9,-.2]) {
        const leg=part(x,.29,z,.12,.52,.12,'equipment',Math.sign(x+1.1)*.035);
        leg.rotation.z=Math.sign(x+1.1)*.035;
        part(x,.055,z,.19,.055,.17,'ink');
      }
      part(-1.1,.47,-.55,1.92,.1,.78,'equipment');
      part(-1.58,.66,-.55,.98,.045,.87,'ink');
      part(-1.58,.688,-.55,.91,.018,.8,'structure');
      for(let row=0;row<8;row++)for(let col=0;col<8;col++)
        part(-1.9475+col*.105,.701,-.9+row*.1,.103,.009,.098,(row+col)%2?'structure':'glass');
      for(const x of [-1.1])for(const z of [-.8,-.3])part(x,.704,z,.84,.006,.012,'equipment');
      interact(p,'Tabletop game pieces','bounce',()=>{
        for(const [x,z,material]of [[-1.91,-.81,'ink'],[-1.7,-.81,'ink'],[-1.49,-.81,'ink'],[-1.28,-.81,'ink'],
          [-1.805,-.51,'equipment'],[-1.595,-.51,'equipment'],[-1.385,-.51,'equipment']]) {
          cylinder(p,x,.72,z,.041,.025,material);
          cylinder(p,x,.744,z,.029,.025,material==='ink'?'structure':'glass');
          cylinder(p,x,.766,z,.019,.022,material);
          sphere(p,x,.786,z,.022,material);
        }
      });
      interact(p,'Game controller','bounce',()=>{
        const body=part(-.43,.755,-.49,.72,.16,.36,'structure');
        body.rotation.x=-.08;
        for(const side of [-1,1]) {
          const grip=sphere(p,-.43+side*.245,.68,-.39,.16,'equipment');
          grip.scale.set(.17,.105,.23);grip.rotation.x=-.2;
        }
        part(-.43,.835,-.49,.52,.018,.28,'equipment');
        for(const x of [-.68,-.18]) {
          part(x,.85,-.49,.11,.018,.018,'ink');
          part(x,.85,-.49,.018,.018,.11,'ink');
        }
        for(const [dx,dz]of [[0,-.06],[.07,0],[0,.06],[-.07,0]]) {
          const stick=sphere(p,-.25+dx,.858,-.49+dz,.045,'ink');stick.scale.set(.042,.018,.042);
        }
        for(const [dx,dz]of [[0,-.055],[.055,0],[0,.055],[-.055,0]]) {
          cylinder(p,-.02+dx,.848,-.49+dz,.022,.018,'glass');
        }
        for(const side of [-1,1])for(const z of [-.58,-.4])
          part(-.43+side*.24,.84,z,.12,.025,.045,'ink',side*.12);
        part(-.43,.68,-.666,.13,.045,.028,'ink');
      });
      interact(p,'Arcade machine','display',()=>{
        part(2.65,1.08,-1.7,1.12,2.08,.92,'equipment');
        for(const side of [-1,1]) {
          part(2.65+side*.575,1.1,-1.7,.045,2.0,.88,'structure');
          part(2.65+side*.603,1.13,-1.7,.012,1.86,.72,'equipment');
        }
        for(const x of [2.26,3.04])for(const z of [-2.02,-1.39])part(x,.1,z,.15,.18,.16,'ink');
        part(2.65,.25,-1.7,.88,.28,.76,'ink');
        // Recessed display with a separate glass face, gasket and lower trim.
        part(2.65,1.62,-1.205,.98,.83,.075,'structure');
        part(2.65,1.62,-1.161,.84,.69,.028,'ink');
        part(2.65,1.62,-1.143,.75,.60,.014,'glass');
        for(let i=0;i<5;i++) {
          const height=.08+(i%3)*.06;
          part(2.42+i*.115,1.48+height/2,-1.132,.055,height,.009,i%2?'equipment':'structure');
        }
        part(2.65,2.105,-1.159,1.0,.22,.08,'ink');
        part(2.65,2.105,-1.112,.84,.12,.018,'glass');
        part(2.65,2.105,-1.1,.61,.018,.008,'equipment');
        // Forward-sloping control deck, joysticks, buttons and cabinet screws.
        const deck=part(2.65,1.12,-1.07,1.12,.13,.47,'structure');
        deck.rotation.x=-.16;
        const control=part(2.65,1.19,-.96,.88,.035,.32,'equipment');
        control.rotation.x=-.16;
        for(const x of [2.38,2.9]) {
          cylinder(p,x,1.27,-.99,.035,.17,'ink');
          const knob=sphere(p,x,1.365,-.99,.075,'glass');knob.scale.set(.075,.055,.075);
        }
        for(const x of [2.55,2.75]) {
          cylinder(p,x,1.235,-.88,.063,.035,'equipment');
          cylinder(p,x,1.255,-.88,.043,.016,'glass');
        }
        part(2.65,.52,-1.22,.64,.34,.035,'structure');
        part(2.65,.51,-1.196,.45,.018,.012,'ink');
        for(const x of [2.37,2.93])for(const y of [.37,1.9]) {
          const bolt=cylinder(p,x,y,-1.218,.018,.018,'ink');bolt.rotation.x=Math.PI/2;
        }
        for(let i=0;i<5;i++)part(2.47+i*.09,.83,-1.214,.035,.012,.012,'ink');
        part(2.65,.36,-1.215,.75,.06,.025,'equipment');
      });
      toyRobot(2.48,1.35);
      interact(p,'Potted plant','plant',()=>{
        cylinder(p,-3.2,.3,-2.45,.31,.58,'equipment');
        cylinder(p,-3.2,.59,-2.45,.34,.075,'structure');
        cylinder(p,-3.2,.635,-2.45,.28,.018,'ink');
        cylinder(p,-3.2,.76,-2.45,.035,.25,'glass');
        for(let i=0;i<13;i++) {
          const angle=i*2.399,r=.14+(i%3)*.055,baseY=.77+(i%4)*.04;
          const dx=Math.cos(angle)*r,dz=Math.sin(angle)*r;
          wire(p,[[-3.2,.68,-2.45],[-3.2+dx*.5,baseY+.2,-2.45+dz*.5],[-3.2+dx,baseY+.42,-2.45+dz]],'structure',.012);
          const leaf=sphere(p,-3.2+dx,baseY+.42,-2.45+dz,.22,'glass');
          leaf.scale.set(.09,.27,.06);leaf.rotation.z=Math.cos(angle)*.55;leaf.rotation.x=Math.sin(angle)*.35;
        }
        for(let i=0;i<4;i++) {
          const angle=i*1.57;
          const leaf=sphere(p,-3.2+Math.cos(angle)*.07,1.1,-2.45+Math.sin(angle)*.07,.19,'equipment');
          leaf.scale.set(.075,.25,.065);leaf.rotation.z=Math.cos(angle)*.65;leaf.rotation.x=Math.sin(angle)*.5;
        }
      });
    });
  }else if(index===2) {
    note('Listening nook with a spinning vinyl record and playable keyboard',()=>{
      rug(.6,.45,5.9,4.45);
      cabinet(-1.5,-2.45,2.55,1.1,1.05);
      part(-1.5,1.235,-2.45,2.12,.18,1.12,'equipment');
      cylinder(p,-1.8,1.33,-2.45,.14,.03,'ink');
      interact(p,'Vinyl record','spin',()=>{
        cylinder(p,-1.8,1.355,-2.45,.51,.045,'ink');
        for(const r of [.3,.4,.47])ring(p,-1.8,1.383,-2.45,r,'equipment',Math.PI/2);
        cylinder(p,-1.8,1.386,-2.45,.145,.018,'structure');
        part(-1.74,1.399,-2.45,.026,.012,.18,'glass');
      });
      cylinder(p,-.78,1.4,-2.63,.065,.16,'ink');
      wire(p,[[-.78,1.47,-2.63],[-.94,1.48,-2.24],[-1.38,1.43,-2.29]],'structure',.025);
      part(-1.4,1.405,-2.29,.11,.055,.12,'equipment');
      for(const x of [-3.22,.22])interact(p,x<0?'Left speaker':'Right speaker','pulse',()=>{
        part(x,.93,-2.45,.72,1.86,.72,'equipment');part(x,.93,-2.072,.59,1.68,.025,'ink');
        for(const [y,r]of [[.55,.22],[1.24,.15]]) {
          const cone=cylinder(p,x,y,-2.045,r,.035,'glass');cone.rotation.x=Math.PI/2;
          const center=cylinder(p,x,y,-2.018,r*.37,.025,'ink');center.rotation.x=Math.PI/2;
        }
      });
      part(1.93,1.36,.05,2.85,.14,1.07,'structure');
      for(const x of [.74,3.12])part(x,.65,.05,.08,1.3,.75,'equipment');
      interact(p,'Synthesizer keys','piano',()=>{
        part(1.93,1.52,.05,2.73,.18,.99,'equipment');
        for(let i=0;i<18;i++) {
          const x=.7+i*.145;
          part(x,1.63,.24,.134,.045,.53,'structure').userData.pianoKey=i;
          if(![2,6].includes(i%7)&&i<17)part(x+.071,1.675,.1,.07,.06,.26,'ink').userData.pianoKey=i;
        }
        for(const x of [.9,1.25,1.6,1.95])cylinder(p,x,1.65,-.28,.045,.065,'ink');
        part(2.66,1.635,-.29,.64,.035,.22,'glass');
      });
      interact(p,'Keyboard stool','seat',()=>{
        part(1.93,.78,1.65,1.06,.18,.73,'glass');
        for(const x of [1.52,2.34])for(const z of [1.4,1.9])part(x,.35,z,.075,.7,.075,'equipment');
      });
      cushionChair(-2.35,.65,.25,'Listening chair');
      bookcase(p,2.45,-2.65,1.8,true);plant(p,-3.1,2.35);art(-.1,-3.35);
    });
  }else {
    note('Sky lounge with a telescope, constellation globe and refreshments',()=>{
      rug(1.35,.65,4.5,3.65);
      const tx=-2.15,tz=-1.6;
      cylinder(p,tx,1.08,tz,.075,1.75,'equipment');
      for(let i=0;i<3;i++) {
        const angle=i*Math.PI*2/3,x=tx+Math.cos(angle)*.77,z=tz+Math.sin(angle)*.77;
        wire(p,[[tx,1.42,tz],[x,.08,z]],'ink',.045);cylinder(p,x,.045,z,.105,.085,'equipment');
      }
      interact(p,'Telescope','telescope',()=>{
        const g=group(p,tx,1.96,tz);g.rotation.x=-Math.PI/3;
        cylinder(g,0,0,0,.24,1.6,'structure');
        cylinder(g,0,.82,0,.28,.09,'equipment');cylinder(g,0,.872,0,.22,.025,'glass');
        cylinder(g,0,-.9,0,.11,.2,'ink');
        box(g,.18,.2,0,.1,.4,.1,'equipment');
      });
      const gx=.45,gz=-2.18;
      cylinder(p,gx,.08,gz,.4,.12,'equipment');cylinder(p,gx,.42,gz,.07,.64,'ink');
      interact(p,'Constellation globe','spin',()=>{
        sphere(p,gx,1.3,gz,.55,'glass');
        ring(p,gx,1.3,gz,.565,'ink',Math.PI/2);ring(p,gx,1.3,gz,.565,'equipment');
        const meridian=ring(p,gx,1.3,gz,.565,'equipment');meridian.rotation.y=Math.PI/2;
        for(const [a,b]of [[.2,.8],[1.2,.1],[2.4,.5],[3.7,-.5],[5.1,.1]]) {
          const r=Math.sqrt(1-b*b)*.57;sphere(p,gx+Math.cos(a)*r,1.3+b*.57,gz+Math.sin(a)*r,.045,'structure');
        }
      });
      cushionChair(1.0,1.2,.1,'Window lounge chair');cushionChair(2.92,1.1,-.22,'Second lounge chair');
      cylinder(p,1.95,.64,-.55,.82,.12,'structure');
      // The post joins the two disks inside their volumes; hidden end caps
      // must not compete with the tabletop underside or the floor rug.
      const post=cylinder(p,1.95,.29,-.55,.085,.58,'equipment');
      post.geometry=new T.CylinderGeometry(1,1,1,20,1,true);
      cylinder(p,1.95,.07,-.55,.47,.11,'equipment');
      const plate=cylinder(p,1.7,.7175,-.55,.33,.035,'glass');
      const plateSkin=new T.CylinderGeometry(1,1,1,20);
      // The tabletop owns their contact surface; the plate has no hidden lid.
      plateSkin.setIndex([...plateSkin.index.array].slice(0,plateSkin.groups[2].start));
      plateSkin.clearGroups();plate.geometry=plateSkin;
      interact(p,'Cookie plate','bounce',()=>{
        for(let i=0;i<5;i++) {
          const a=i*Math.PI*2/5,x=1.7+Math.cos(a)*.18,z=-.55+Math.sin(a)*.18;
          cylinder(p,x,.7625,z,.092,.055,'equipment');
          for(const dx of [-.025,.025])part(x+dx,.795,z,.018,.01,.022,'ink');
        }
      });
      interact(p,'Warm mug','pulse',()=>{
        cylinder(p,2.35,.845,-.54,.14,.29,'equipment');
        cylinder(p,2.35,.997,-.54,.11,.014,'ink');
        ring(p,2.515,.855,-.54,.13,'structure');
      });
      books(2.9,0,-1.6,'Sky atlases');plant(p,-3.05,2.2);art(1.55,-3.35,'stars');
    });
  }
}

/** Cozy perimeter furniture fills deep real bays without stretching the bed or instruments. */
export function furnishPenthouseExtensions(index,parent,bounds,region,scale,opening,api) {
  const {box,cylinder,feature,interact}=api;
  const center=bounds.getCenter(new T.Vector3()),margin=Math.min(region.width,region.depth)*.055;
  const minX=center.x-(region.width/2-margin)/scale,maxX=center.x+(region.width/2-margin)/scale;
  const minZ=center.z-(region.depth/2-margin)/scale,maxZ=center.z+(region.depth/2-margin)/scale;
  const doorX=center.x+((opening?.x??region.x)-region.x)/scale,entry=opening?.entrySide??1;
  const aisle=Math.max(1.5,(opening?.width??1.1)/scale+.45),additions=[];
  const part=(x,y,z,w,h,d,material='structure')=>box(parent,x,y,z,w,h,d,material);
  const record=(name,build)=>{
    const first=parent.children.length;feature(parent,name,build);additions.push(...parent.children.slice(first));
  };
  const names=['Bedroom dressing cabinet','Game library','Record library','Window-side storage'];
  for(const [a,b,side]of [[minX,bounds.min.x-.35,-1],[bounds.max.x+.35,maxX,1]]){
    if(b-a<1.15)continue;
    const width=Math.min(.78,b-a-.2),x=side<0?a+.1+width/2:b-.1-width/2;
    const depth=Math.min(4.9,maxZ-minZ-.4),z=center.z;
    record('Window bench with loose cushions',()=>{
      part(x,.46,z,width,.42,depth,'equipment');
      for(const dz of [-depth*.39,depth*.39])part(x,.14,z+dz,width*.73,.28,.09,'ink');
      part(x+side*(width/2-.045),.98,z,.09,1.12,depth,'structure');
      interact(parent,'Window bench cushions','sofa',()=>{
        part(x-side*.045,.745,z,width-.13,.15,depth-.14,'glass');
        for(const dz of [-depth*.3,depth*.3])part(x-side*.06,.94,z+dz,width-.18,.23,.7,'structure');
      });
    });
  }
  for(const [a,b,side]of [[minZ,bounds.min.z-.35,-1],[bounds.max.z+.35,maxZ,1]]){
    if(b-a<.7)continue;
    const depth=Math.min(.78,b-a-.2),z=side<0?a+.1+depth/2:b-.1-depth/2,doorway=side===entry;
    const spans=doorway?[[minX+.16,doorX-aisle/2],[doorX+aisle/2,maxX-.16]]:[[minX+.16,maxX-.16]];
    for(const [left,right]of spans){
      if(right-left<.95)continue;
      const width=Math.min(right-left-.14,4.8),x=(left+right)/2;
      record(doorway?'Entry bench with cushions and a small book stack':names[index],()=>{
        if(doorway){
          // Low seats flank the actual doorway and leave its full landing clear.
          part(x,.42,z,width,.58,depth,'equipment');
          part(x,.76,z,width-.1,.10,depth-.08,'glass');
          for(const dx of [-width*.38,width*.38])part(x+dx,.1,z,.09,.2,depth*.75,'ink');
          if(width>1.6)interact(parent,'Spare cushions','sofa',()=>{
            part(x+width*.27,.91,z,width*.3,.21,depth*.78,'structure');
          });
        }else{
          const height=index===0?2.2:1.35;
          part(x,height/2,z,width,height,depth,'equipment');
          part(x,height+.04,z,width+.06,.075,depth+.045,'structure');
          const bays=Math.max(2,Math.floor(width/.9));
          for(let i=0;i<bays;i++){
            const bx=x+(i-(bays-1)/2)*width/bays;
            if(index===0){
              part(bx,height/2,z+side*(depth/2+.025),width/bays-.07,height-.12,.045,'glass');
              part(bx+width/bays*.26,height*.5,z+side*(depth/2+.055),.035,.24,.025,'ink');
            }else{
              for(let j=0;j<3;j++){
                part(bx+(j-1)*width/bays*.2,.61,z+side*(depth/2+.03),width/bays*.14,.87-(j%2)*.12,.055,j%2?'glass':'structure');
                part(bx+(j-1)*width/bays*.2,.94,z+side*(depth/2+.065),width/bays*.09,.025,.015,'ink');
              }
            }
          }
        }
      });
    }
  }
  return {count:additions.length,objects:additions};
}
