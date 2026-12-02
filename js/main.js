var rig = document.querySelector('#rig');
var player = document.querySelector('#player');
var animation = true;
var tux = document.querySelector('#Tux');
var points = document.getElementsByClassName("point");

var old_el = null;
var old_z = 0;
var old_y = 0;

function refreshRaycasters() {
  var selectors = ['a-scene', '#ctrl-left', '#ctrl-right'];
  for (var i = 0; i < selectors.length; i++) {
    var node = document.querySelector(selectors[i]);
    if (node && node.components && node.components.raycaster) {
      node.components.raycaster.refreshObjects();
    }
  }
}

function getPlayerWorldPos() {
  var pos = new THREE.Vector3();
  if (player && player.object3D) {
    player.object3D.getWorldPosition(pos);
  }
  return pos;
}

// Placa informativa de museo renderizada en Canvas (soporta tildes, ñ e interacción modal en VR)
AFRAME.registerComponent('museum-plaque', {
  schema: {
    title: { type: 'string', default: '' },
    desc: { type: 'string', default: '' },
    detail: { type: 'string', default: '' },
    img: { type: 'string', default: '' },
    width: { type: 'number', default: 2.2 },
    height: { type: 'number', default: 0.7 }
  },
  init: function () {
    var data = this.data;
    var canvas = document.createElement('canvas');
    var scale = 320;
    canvas.width = Math.round(data.width * scale);
    canvas.height = Math.round(data.height * scale);
    var ctx = canvas.getContext('2d');

    // Fondo oscuro elegante con borde dorado
    ctx.fillStyle = '#181412';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    // Título y descripción con tamaños adaptables según el tamaño de la placa
    ctx.fillStyle = '#f5d76e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    var hasDesc = data.desc && data.desc.trim().length > 0;
    var maxTitleWidth = canvas.width - 60;
    var titleSize;
    if (!hasDesc) {
      // Letrero sobre puerta de sala
      titleSize = Math.round(canvas.height * 0.42);
      ctx.font = 'bold ' + titleSize + 'px Georgia, serif';
      while (ctx.measureText(data.title).width > maxTitleWidth && titleSize > 14) {
        titleSize -= 2;
        ctx.font = 'bold ' + titleSize + 'px Georgia, serif';
      }
      ctx.textBaseline = 'middle';
      ctx.fillText(data.title, canvas.width / 2, canvas.height / 2);
    } else {
      titleSize = data.height >= 1.5 ? 58 : (data.width > 4 ? 54 : Math.min(38, Math.round(canvas.height * 0.22)));
      ctx.font = 'bold ' + titleSize + 'px Georgia, serif';
      while (ctx.measureText(data.title).width > maxTitleWidth && titleSize > 14) {
        titleSize -= 2;
        ctx.font = 'bold ' + titleSize + 'px Georgia, serif';
      }
      var titleY = data.height >= 1.5 ? 55 : Math.round(canvas.height * 0.12);
      ctx.fillText(data.title, canvas.width / 2, titleY);

      ctx.fillStyle = '#f2efe9';
      var descSize = data.height >= 1.5 ? 34 : (data.width > 4 ? 32 : Math.min(23, Math.round(canvas.height * 0.135)));
      ctx.font = descSize + 'px Arial, sans-serif';
      var maxWidth = canvas.width - 56;
      var words = data.desc.split(' ');
      var line = '';
      var y = titleY + titleSize + (data.height >= 1.5 ? 36 : 16);
      var lineHeight = descSize + 10;

      for (var i = 0; i < words.length; i++) {
        var testLine = line + (line ? ' ' : '') + words[i];
        if (ctx.measureText(testLine).width > maxWidth && line) {
          ctx.fillText(line, canvas.width / 2, y);
          line = words[i];
          y += lineHeight;
        } else {
          line = testLine;
        }
      }
      if (line) {
        ctx.fillText(line, canvas.width / 2, y);
      }
    }

    var texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    var geo = new THREE.PlaneGeometry(data.width, data.height);
    var mat = new THREE.MeshBasicMaterial({ map: texture });
    this.el.setObject3D('mesh', new THREE.Mesh(geo, mat));

    // Hacer interactivas todas las placas con descripción SOLO cuando el usuario está cerca (≤ 4.5 m)
    if (hasDesc && data.width < 5) {
      var el = this.el;
      var maxInteractDist = 4.5;
      var isNearPlaque = function () {
        var pPos = getPlayerWorldPos();
        var elPos = new THREE.Vector3();
        el.object3D.getWorldPosition(elPos);
        return pPos.distanceTo(elPos) <= maxInteractDist;
      };
      el.classList.add('clickable');
      refreshRaycasters();
      var onHoverIn = function () {
        if (isNearPlaque()) {
          el.object3D.scale.set(1.06, 1.06, 1.06);
        }
      };
      var onHoverOut = function () {
        el.object3D.scale.set(1, 1, 1);
      };
      el.addEventListener('mouseenter', onHoverIn);
      el.addEventListener('mouseleave', onHoverOut);
      el.addEventListener('raycaster-intersected', onHoverIn);
      el.addEventListener('raycaster-intersected-cleared', onHoverOut);
      el.addEventListener('click', function () {
        if (!isNearPlaque()) return;
        var modalEl = document.querySelector('#vr-modal');
        if (modalEl && modalEl.components && modalEl.components['vr-modal']) {
          modalEl.components['vr-modal'].open(data.title, data.detail || data.desc, data.img);
        }
      });
    }
  }
});

// Modal 3D inmersivo que sobresale frente al usuario al hacer clic o presionar gatillo en VR
AFRAME.registerComponent('vr-modal', {
  init: function () {
    this.isOpen = false;
    this.targetScale = 0.001;
    this.currentScale = 0.001;

    var canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 760;
    this.canvas = canvas;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;

    var mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.13),
      new THREE.MeshBasicMaterial({ map: this.texture, side: THREE.DoubleSide })
    );
    this.el.setObject3D('mesh', mesh);
    this.el.object3D.scale.set(0.001, 0.001, 0.001);

    var self = this;
    this.el.addEventListener('click', function () {
      if (self.isOpen) self.close();
    });

    // Soporte universal de gatillo (trigger) WebXR para HTC Vive Cosmos y otros mandos
    var scene = this.el.sceneEl;
    if (scene) {
      scene.addEventListener('enter-vr', function () {
        refreshRaycasters();
        var session = scene.renderer && scene.renderer.xr && scene.renderer.xr.getSession();
        if (!session) return;
        session.addEventListener('selectstart', function (ev) {
          var hand = ev.inputSource && ev.inputSource.handedness;
          var ctrl = document.querySelector(hand === 'left' ? '#ctrl-left' : '#ctrl-right');
          if (!ctrl || !ctrl.components || !ctrl.components.raycaster) return;
          var els = ctrl.components.raycaster.intersectedEls;
          if (els && els.length > 0) {
            els[0].emit('click');
          } else if (self.isOpen) {
            self.close();
          }
        });
      });
    }
  },
  drawModal: function (title, bodyText, loadedImg) {
    var c = this.canvas;
    var ctx = c.getContext('2d');

    // Fondo elegante oscuro con doble borde dorado
    ctx.fillStyle = '#14100e';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, c.width - 24, c.height - 24);
    ctx.strokeStyle = '#7c5d1a';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, c.width - 56, c.height - 56);

    var textLeft = 75;
    var textWidth = c.width - 150;

    // Si tiene foto del personaje, dibujarla a la izquierda con marco dorado
    if (loadedImg) {
      var imgSize = 440;
      var imgX = 64;
      var imgY = 140;
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(imgX - 8, imgY - 8, imgSize + 16, imgSize + 16);
      ctx.drawImage(loadedImg, imgX, imgY, imgSize, imgSize);
      textLeft = imgX + imgSize + 48;
      textWidth = c.width - textLeft - 64;
    }

    // Título dorado con autoajuste
    ctx.fillStyle = '#f5d76e';
    ctx.textAlign = loadedImg ? 'left' : 'center';
    ctx.textBaseline = 'top';
    var titleSize = 58;
    ctx.font = 'bold ' + titleSize + 'px Georgia, serif';
    while (ctx.measureText(title).width > textWidth && titleSize > 28) {
      titleSize -= 2;
      ctx.font = 'bold ' + titleSize + 'px Georgia, serif';
    }
    var titleX = loadedImg ? textLeft : c.width / 2;
    ctx.fillText(title, titleX, 130);

    // Línea divisoria dorada
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(loadedImg ? textLeft : c.width / 2 - 180, 210, loadedImg ? textWidth : 360, 4);

    // Texto descriptivo detallado con autoajuste para que textos largos nunca choquen con el botón Cerrar
    ctx.fillStyle = '#f5f2eb';
    var maxBottomY = c.height - 135;
    var startY = 235;
    var fontSize = 31;
    var lines = [];

    while (fontSize >= 20) {
      ctx.font = fontSize + 'px Arial, sans-serif';
      var words = bodyText.split(' ');
      lines = [];
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var testLine = line + (line ? ' ' : '') + words[i];
        if (ctx.measureText(testLine).width > textWidth && line) {
          lines.push(line);
          line = words[i];
        } else {
          line = testLine;
        }
      }
      if (line) lines.push(line);

      var lineHeight = Math.round(fontSize * 1.38);
      if (startY + lines.length * lineHeight <= maxBottomY) {
        break;
      }
      fontSize -= 2;
    }

    var finalLineHeight = Math.round(fontSize * 1.38);
    ctx.font = fontSize + 'px Arial, sans-serif';
    for (var j = 0; j < lines.length; j++) {
      ctx.fillText(lines[j], titleX, startY + j * finalLineHeight);
    }

    // Botón inferior de cerrar
    var btnW = 320;
    var btnH = 66;
    var btnX = (c.width - btnW) / 2;
    var btnY = c.height - 115;
    ctx.fillStyle = '#7a1616';
    ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.strokeStyle = '#f5d76e';
    ctx.lineWidth = 4;
    ctx.strokeRect(btnX, btnY, btnW, btnH);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✕  CERRAR', c.width / 2, btnY + btnH / 2);

    this.texture.needsUpdate = true;
  },
  open: function (title, bodyText, imgSrc) {
    var self = this;
    this.drawModal(title, bodyText, null);

    if (imgSrc) {
      var img = new Image();
      img.onload = function () { self.drawModal(title, bodyText, img); };
      img.src = imgSrc;
    }

    // Colocar el modal flotando a 1.85 m frente a la vista actual del usuario
    var scene = this.el.sceneEl;
    var cam = scene && scene.camera;
    if (cam) {
      var camPos = new THREE.Vector3();
      var camDir = new THREE.Vector3();
      cam.getWorldPosition(camPos);
      cam.getWorldDirection(camDir);
      camDir.y = 0;
      if (camDir.lengthSq() < 0.001) camDir.set(0, 0, -1);
      camDir.normalize();

      var modalPos = camPos.clone().addScaledVector(camDir, 1.85);
      modalPos.y = camPos.y - 0.05;
      this.el.object3D.position.copy(modalPos);
      this.el.object3D.lookAt(camPos.x, modalPos.y, camPos.z);
    }

    this.isOpen = true;
    this.targetScale = 1;
    this.el.setAttribute('visible', true);
    this.el.classList.add('clickable');
    refreshRaycasters();
  },
  close: function () {
    this.isOpen = false;
    this.targetScale = 0.001;
    this.el.classList.remove('clickable');
    refreshRaycasters();
  },
  tick: function (time, delta) {
    var diff = this.targetScale - this.currentScale;
    if (Math.abs(diff) > 0.005) {
      this.currentScale += diff * Math.min(1, (delta / 1000) * 14);
      this.el.object3D.scale.set(this.currentScale, this.currentScale, this.currentScale);
    } else if (!this.isOpen && this.el.getAttribute('visible')) {
      this.currentScale = 0.001;
      this.el.object3D.scale.set(0.001, 0.001, 0.001);
      this.el.setAttribute('visible', false);
    }
  }
});

// Marco 3D dorado de museo alrededor de cada cuadro
AFRAME.registerComponent('gold-frame', {
  schema: {
    width: { type: 'number', default: 2.4 },
    height: { type: 'number', default: 2.4 },
    thickness: { type: 'number', default: 0.12 },
    depth: { type: 'number', default: 0.08 }
  },
  init: function () {
    var d = this.data;
    var group = new THREE.Group();
    var goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.65,
      roughness: 0.3
    });
    var matBoard = new THREE.MeshStandardMaterial({
      color: 0x1a1510,
      roughness: 0.9
    });

    // Fondo oscuro detrás del cuadro para dar profundidad
    var backGeo = new THREE.BoxGeometry(d.width + d.thickness * 1.2, d.height + d.thickness * 1.2, 0.02);
    var backMesh = new THREE.Mesh(backGeo, matBoard);
    backMesh.position.set(0, 0, -0.02);
    group.add(backMesh);

    // 4 barras doradas del marco 3D
    var hBarGeo = new THREE.BoxGeometry(d.width + d.thickness * 2, d.thickness, d.depth);
    var vBarGeo = new THREE.BoxGeometry(d.thickness, d.height, d.depth);

    var topBar = new THREE.Mesh(hBarGeo, goldMat);
    topBar.position.set(0, d.height / 2 + d.thickness / 2, 0.01);
    group.add(topBar);

    var bottomBar = new THREE.Mesh(hBarGeo, goldMat);
    bottomBar.position.set(0, -(d.height / 2 + d.thickness / 2), 0.01);
    group.add(bottomBar);

    var leftBar = new THREE.Mesh(vBarGeo, goldMat);
    leftBar.position.set(-(d.width / 2 + d.thickness / 2), 0, 0.01);
    group.add(leftBar);

    var rightBar = new THREE.Mesh(vBarGeo, goldMat);
    rightBar.position.set(d.width / 2 + d.thickness / 2, 0, 0.01);
    group.add(rightBar);

    this.el.setObject3D('gold-frame', group);
  }
});

// Banca de museo (madera oscura + cojín vinotinto)
AFRAME.registerComponent('museum-bench', {
  init: function () {
    var group = new THREE.Group();
    var woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.7 });
    var cushionMat = new THREE.MeshStandardMaterial({ color: 0x7a1c1c, roughness: 0.8 });
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.6, roughness: 0.35 });

    // Asiento tapizado
    var seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.72), cushionMat);
    seat.position.set(0, 0.48, 0);
    group.add(seat);

    // Base de madera
    var base = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.08, 0.78), woodMat);
    base.position.set(0, 0.38, 0);
    group.add(base);

    // 4 patas con remate dorado
    var legPositions = [[-0.95, 0.19, -0.28], [0.95, 0.19, -0.28], [-0.95, 0.19, 0.28], [0.95, 0.19, 0.28]];
    for (var i = 0; i < legPositions.length; i++) {
      var p = legPositions[i];
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.1), woodMat);
      leg.position.set(p[0], p[1], p[2]);
      group.add(leg);
      var foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.11), goldMat);
      foot.position.set(p[0], 0.025, p[2]);
      group.add(foot);
    }

    this.el.setObject3D('mesh', group);
  }
});

// Barrera de museo: 2 postes dorados + cordón rojo curvo
AFRAME.registerComponent('velvet-rope', {
  schema: { width: { type: 'number', default: 2.4 } },
  init: function () {
    var w = this.data.width;
    var group = new THREE.Group();
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.7, roughness: 0.25 });
    var ropeMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 });

    var xs = [-w / 2, w / 2];
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i];
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 16), goldMat);
      base.position.set(x, 0.025, 0);
      group.add(base);

      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 12), goldMat);
      pole.position.set(x, 0.46, 0);
      group.add(pole);

      var knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 12), goldMat);
      knob.position.set(x, 0.92, 0);
      group.add(knob);
    }

    // Cordón curvo (catenaria)
    var curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-w / 2, 0.82, 0),
      new THREE.Vector3(0, 0.56, 0),
      new THREE.Vector3(w / 2, 0.82, 0)
    );
    var ropeGeo = new THREE.TubeGeometry(curve, 16, 0.024, 8, false);
    group.add(new THREE.Mesh(ropeGeo, ropeMat));

    this.el.setObject3D('mesh', group);
  }
});

// Maceta decorativa de museo (low-poly, muy ligera para VR)
AFRAME.registerComponent('museum-plant', {
  init: function () {
    var group = new THREE.Group();
    var potMat = new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.6 });
    var rimMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.6, roughness: 0.35 });
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    var leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.8 });
    var leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3b7a33, roughness: 0.8 });

    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.52, 12), potMat);
    pot.position.set(0, 0.26, 0);
    group.add(pot);

    var rim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 12), rimMat);
    rim.position.set(0, 0.52, 0);
    group.add(rim);

    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.7, 8), trunkMat);
    trunk.position.set(0, 0.82, 0);
    group.add(trunk);

    var foliage1 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 8), leafMat1);
    foliage1.position.set(0, 1.2, 0);
    group.add(foliage1);

    var foliage2 = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.65, 8), leafMat2);
    foliage2.position.set(0, 1.55, 0);
    group.add(foliage2);

    this.el.setObject3D('mesh', group);
  }
});

// Guirnalda festiva multicolor (colores de Latacunga y la wiphala)
AFRAME.registerComponent('festive-garland', {
  schema: {
    width: { type: 'number', default: 26 },
    flags: { type: 'number', default: 24 },
    sag: { type: 'number', default: 0.75 }
  },
  init: function () {
    var d = this.data;
    var group = new THREE.Group();
    var colors = [0xdc2626, 0xfacc15, 0x2563eb, 0x16a34a, 0xf97316, 0x9333ea, 0xf8fafc];
    var ropeMat = new THREE.MeshBasicMaterial({ color: 0xd4af37 });

    var curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-d.width / 2, 0, 0),
      new THREE.Vector3(0, -d.sag, 0),
      new THREE.Vector3(d.width / 2, 0, 0)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.015, 6, false), ropeMat));

    var shape = new THREE.Shape();
    shape.moveTo(-0.24, 0);
    shape.lineTo(0.24, 0);
    shape.lineTo(0, -0.52);
    shape.closePath();
    var flagGeo = new THREE.ShapeGeometry(shape);

    for (var i = 1; i <= d.flags; i++) {
      var t = i / (d.flags + 1);
      var pt = curve.getPoint(t);
      var mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide
      });
      var flag = new THREE.Mesh(flagGeo, mat);
      flag.position.copy(pt);
      group.add(flag);
    }

    this.el.setObject3D('mesh', group);
  }
});

// Rotación suave para el tótem central
AFRAME.registerComponent('spin-slow', {
  tick: function (time, delta) {
    this.el.object3D.rotation.y += (delta / 1000) * 0.45;
  }
});

// Tótem pentagonal giratorio con las 5 fotos de los personajes en sus 5 caras
AFRAME.registerComponent('totem-personajes', {
  init: function () {
    var group = new THREE.Group();
    var loader = new THREE.TextureLoader();

    var darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1613, roughness: 0.6 });
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xe6be3a, metalness: 0.7, roughness: 0.28 });

    // Núcleo pentagonal oscuro y tapas doradas arriba/abajo
    var core = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.76, 5), darkMat);
    core.rotation.y = Math.PI / 5;
    group.add(core);

    var capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 5), goldMat);
    capTop.position.y = 0.4;
    capTop.rotation.y = Math.PI / 5;
    group.add(capTop);

    var capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 5), goldMat);
    capBot.position.y = -0.4;
    capBot.rotation.y = Math.PI / 5;
    group.add(capBot);

    // Remate dorado elegante arriba del tótem
    var spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 5), goldMat);
    spire.position.y = 0.54;
    spire.rotation.y = Math.PI / 5;
    group.add(spire);

    // 5 caras con marco dorado y foto de cada personaje
    var images = [
      'img/mamanegra.jpg',
      'img/angeldelaestrella.jpg',
      'img/reymoro.jpg',
      'img/abanderado.jpg',
      'img/capitan.jpg'
    ];
    var apothem = 0.468;
    var frameGeo = new THREE.PlaneGeometry(0.64, 0.64);
    var photoGeo = new THREE.PlaneGeometry(0.58, 0.58);

    for (var i = 0; i < 5; i++) {
      var angle = (i * 2 * Math.PI) / 5;
      var faceGroup = new THREE.Group();
      faceGroup.rotation.y = angle;

      var frameMesh = new THREE.Mesh(frameGeo, goldMat);
      frameMesh.position.z = apothem;
      faceGroup.add(frameMesh);

      var tex = loader.load(images[i]);
      tex.colorSpace = THREE.SRGBColorSpace;
      var photoMat = new THREE.MeshBasicMaterial({ map: tex });
      var photoMesh = new THREE.Mesh(photoGeo, photoMat);
      photoMesh.position.z = apothem + 0.008;
      faceGroup.add(photoMesh);

      group.add(faceGroup);
    }

    this.el.setObject3D('mesh', group);
  }
});

// Vitrina 3D #1 (Segundo Piso Izq.): Maqueta del Volcán Cotopaxi nevado
AFRAME.registerComponent('cotopaxi-display', {
  init: function () {
    var group = new THREE.Group();
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x221d1a, roughness: 0.6 });
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.65, roughness: 0.3 });
    var grassMat = new THREE.MeshStandardMaterial({ color: 0x3f6b35, roughness: 0.9 });
    var rockMat = new THREE.MeshStandardMaterial({ color: 0x5c534c, roughness: 0.9 });
    var snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    var glassMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.2
    });

    // Base y pedestal
    var plinth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 1.45), darkMat);
    plinth.position.y = 0.475;
    group.add(plinth);

    var trim = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 1.52), goldMat);
    trim.position.y = 0.96;
    group.add(trim);

    // Base verde andina
    var terrain = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.08, 16), grassMat);
    terrain.position.y = 1.03;
    group.add(terrain);

    // Cono volcánico del Cotopaxi (parte rocosa + cumbre nevada)
    var rockCone = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.72, 16), rockMat);
    rockCone.position.y = 1.42;
    group.add(rockCone);

    var snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.36, 16), snowMat);
    snowCap.position.y = 1.61;
    group.add(snowCap);

    // Pequeño cráter en la cima
    var crater = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.03, 12), darkMat);
    crater.position.y = 1.785;
    group.add(crater);

    // Vitrina de cristal con borde superior dorado
    var glassBox = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.98, 1.32), glassMat);
    glassBox.position.y = 1.48;
    group.add(glassBox);

    var topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.04, 1.36), goldMat);
    topTrim.position.y = 1.98;
    group.add(topTrim);

    this.el.setObject3D('mesh', group);
  }
});

// Vitrina 3D #2 (Segundo Piso Der.): La Ashanga auténtica de Latacunga (torre de ofrendas con brazos, frutas, botellas y banderas)
AFRAME.registerComponent('ashanga-display', {
  init: function () {
    var group = new THREE.Group();
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x221d1a, roughness: 0.6 });
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.65, roughness: 0.3 });
    var woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.85 });
    var wickerMat = new THREE.MeshStandardMaterial({ color: 0x26263a, roughness: 0.8 });
    var roastMat = new THREE.MeshStandardMaterial({ color: 0xc86420, roughness: 0.6 });
    var bottleMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.25, metalness: 0.2 });
    var orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
    var redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    var yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    var blueMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8, side: THREE.DoubleSide });
    var flagRedMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, side: THREE.DoubleSide });
    var flagYelMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    var glassMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.2,
      roughness: 0.1,
      metalness: 0.2
    });

    // Pedestal de museo
    var plinth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 1.45), darkMat);
    plinth.position.y = 0.475;
    group.add(plinth);

    var trim = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 1.52), goldMat);
    trim.position.y = 0.96;
    group.add(trim);

    // 1. Base envuelta de la Ashanga rodeada de botellas en círculo
    var baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.24, 14), wickerMat);
    baseCyl.position.y = 1.11;
    group.add(baseCyl);

    var baseRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.25, 0.04, 14), goldMat);
    baseRibbon.position.y = 1.15;
    group.add(baseRibbon);

    for (var b = 0; b < 8; b++) {
      var ba = (b * Math.PI * 2) / 8;
      var bx = Math.cos(ba) * 0.28;
      var bz = Math.sin(ba) * 0.28;
      var bot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.17, 8), bottleMat);
      bot.position.set(bx, 1.13, bz);
      group.add(bot);
      var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.08, 8), goldMat);
      neck.position.set(bx, 1.24, bz);
      group.add(neck);
    }

    // 2. Armazón central vertical de madera (torre de la Ashanga)
    var mainPole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.92, 10), woodMat);
    mainPole.position.y = 1.62;
    group.add(mainPole);

    var crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.035), woodMat);
    crossBar.position.y = 1.72;
    group.add(crossBar);

    // Ofrenda central dorada (chancho hornado / aves asadas estilizadas en el eje)
    var roastBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.42, 12), roastMat);
    roastBody.position.set(0, 1.48, 0.03);
    group.add(roastBody);

    var roastTop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), roastMat);
    roastTop.position.set(0, 1.69, 0.03);
    group.add(roastTop);

    // 3. Brazos radiales de madera en abanico cargados de sartas de frutas (naranjas, manzanas, plátanos)
    var fruitMats = [orangeMat, redMat, yellowMat];
    for (var armIdx = 0; armIdx < 6; armIdx++) {
      var armAngle = (armIdx * Math.PI * 2) / 6;
      var armGroup = new THREE.Group();
      armGroup.position.set(0, 1.32, 0);
      armGroup.rotation.y = armAngle;

      var stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.62, 6), woodMat);
      stick.position.set(0.18, 0.27, 0);
      stick.rotation.z = -0.58;
      armGroup.add(stick);

      // Sartas de frutas colgando a lo largo del brazo
      for (var f = 1; f <= 5; f++) {
        var frac = f / 5.5;
        var fruit = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 8, 8),
          fruitMats[(armIdx + f) % fruitMats.length]
        );
        fruit.position.set(0.05 + frac * 0.34, 0.04 + frac * 0.48, 0.03);
        armGroup.add(fruit);
      }

      group.add(armGroup);
    }

    // 4. Banderas festivas en lo alto (bandera de Ecuador y de Latacunga)
    // Bandera izquierda (tricolor Ecuador)
    var flagPoleL = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6), woodMat);
    flagPoleL.position.set(-0.24, 1.88, 0);
    flagPoleL.rotation.z = 0.3;
    group.add(flagPoleL);

    var ecYel = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), flagYelMat);
    ecYel.position.set(-0.36, 1.98, 0.01);
    group.add(ecYel);
    var ecBlu = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.035), blueMat);
    ecBlu.position.set(-0.36, 1.93, 0.01);
    group.add(ecBlu);
    var ecRed = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.035), flagRedMat);
    ecRed.position.set(-0.36, 1.895, 0.01);
    group.add(ecRed);

    // Bandera derecha (Latacunga azul y rojo)
    var flagPoleR = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6), woodMat);
    flagPoleR.position.set(0.24, 1.88, 0);
    flagPoleR.rotation.z = -0.3;
    group.add(flagPoleR);

    var latRed = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.065), flagRedMat);
    latRed.position.set(0.36, 1.97, 0.01);
    group.add(latRed);
    var latBlu = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.065), blueMat);
    latBlu.position.set(0.36, 1.905, 0.01);
    group.add(latBlu);

    // Remate dorado en la punta superior
    var topCrown = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), goldMat);
    topCrown.position.y = 2.09;
    group.add(topCrown);

    // Vitrina de cristal un poco más alta para lucir toda la torre de la Ashanga
    var glassBox = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.18, 1.32), glassMat);
    glassBox.position.y = 1.58;
    group.add(glassBox);

    var topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.04, 1.36), goldMat);
    topTrim.position.y = 2.18;
    group.add(topTrim);

    this.el.setObject3D('mesh', group);
  }
});

// Personaje guía 3D estilizado: El Loero auténtico de la Mama Negra (Latacunga)
AFRAME.registerComponent('loero-guide', {
  init: function () {
    var root = new THREE.Group();
    var bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    this.bodyGroup = bodyGroup;

    var skinMat = new THREE.MeshStandardMaterial({ color: 0xdfb088, roughness: 0.7 });
    var blackMat = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.65 });
    var facePaintMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.55 });
    var magentaMat = new THREE.MeshStandardMaterial({ color: 0xd91b6b, roughness: 0.45, metalness: 0.15 });
    var whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xe6be3a, metalness: 0.7, roughness: 0.28 });
    var glassMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, metalness: 0.85, roughness: 0.15 });
    var bottleGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.25, metalness: 0.2 });

    // Piernas y zapatos negros
    var legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.62, 10);
    var leftLeg = new THREE.Mesh(legGeo, blackMat);
    leftLeg.position.set(-0.12, 0.34, 0);
    bodyGroup.add(leftLeg);

    var rightLeg = new THREE.Mesh(legGeo, blackMat);
    rightLeg.position.set(0.12, 0.34, 0);
    bodyGroup.add(rightLeg);

    var shoeGeo = new THREE.BoxGeometry(0.14, 0.1, 0.24);
    var leftShoe = new THREE.Mesh(shoeGeo, blackMat);
    leftShoe.position.set(-0.12, 0.05, 0.04);
    bodyGroup.add(leftShoe);

    var rightShoe = new THREE.Mesh(shoeGeo, blackMat);
    rightShoe.position.set(0.12, 0.05, 0.04);
    bodyGroup.add(rightShoe);

    // Camisa satinada fucsia/magenta (típica de los loeros)
    var torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.28), magentaMat);
    torso.position.set(0, 0.99, 0);
    bodyGroup.add(torso);

    // Pechera / escapulario negro con borde dorado al frente y atrás
    var bibFront = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.03), blackMat);
    bibFront.position.set(0, 0.98, 0.145);
    bodyGroup.add(bibFront);

    var bibBorderTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.038), goldMat);
    bibBorderTop.position.set(0, 1.26, 0.15);
    bodyGroup.add(bibBorderTop);

    var bibBorderBot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.038), goldMat);
    bibBorderBot.position.set(0, 0.7, 0.15);
    bodyGroup.add(bibBorderBot);

    var bibBorderL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.038), goldMat);
    bibBorderL.position.set(-0.18, 0.98, 0.15);
    bodyGroup.add(bibBorderL);

    var bibBorderR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.038), goldMat);
    bibBorderR.position.set(0.18, 0.98, 0.15);
    bodyGroup.add(bibBorderR);

    // Medallón dorado central en la pechera (alusión a la Virgen)
    var emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 14), goldMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 1.0, 0.165);
    bodyGroup.add(emblem);

    // Escapulario trasero
    var bibBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.54, 0.03), blackMat);
    bibBack.position.set(0, 0.98, -0.145);
    bodyGroup.add(bibBack);

    // Cuello y cabeza
    var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10), skinMat);
    neck.position.set(0, 1.38, 0);
    bodyGroup.add(neck);

    var head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 16), skinMat);
    head.position.set(0, 1.54, 0);
    bodyGroup.add(head);

    // Parte inferior de la cara pintada de negro con detalles dorados (clásico del Loero)
    var blackMask = new THREE.Mesh(
      new THREE.SphereGeometry(0.179, 16, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
      facePaintMat
    );
    blackMask.position.set(0, 1.54, 0.005);
    bodyGroup.add(blackMask);

    // Detalles dorados en las mejillas pintadas
    var cheekDotL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), goldMat);
    cheekDotL.position.set(-0.085, 1.5, 0.155);
    bodyGroup.add(cheekDotL);

    var cheekDotR = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), goldMat);
    cheekDotR.position.set(0.085, 1.5, 0.155);
    bodyGroup.add(cheekDotR);

    // Gafas de sol negras
    var lensL = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.06, 0.03), glassMat);
    lensL.position.set(-0.06, 1.57, 0.165);
    bodyGroup.add(lensL);

    var lensR = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.06, 0.03), glassMat);
    lensR.position.set(0.06, 1.57, 0.165);
    bodyGroup.add(lensR);

    var bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.025), goldMat);
    bridge.position.set(0, 1.58, 0.17);
    bodyGroup.add(bridge);

    // Quepis / gorra militar negra con visera, ribete dorado y estrella dorada
    var capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.16, 16), blackMat);
    capCrown.position.set(0, 1.72, 0);
    bodyGroup.add(capCrown);

    var capTopTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.178, 0.025, 16), goldMat);
    capTopTrim.position.set(0, 1.795, 0);
    bodyGroup.add(capTopTrim);

    var capBotTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.028, 16), goldMat);
    capBotTrim.position.set(0, 1.655, 0);
    bodyGroup.add(capBotTrim);

    // Visera negra hacia adelante
    var visor = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.022, 14, 1, false, -Math.PI / 2, Math.PI), blackMat);
    visor.position.set(0, 1.645, 0.08);
    visor.rotation.x = 0.15;
    bodyGroup.add(visor);

    // Estrella dorada al frente del quepis
    var capStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), goldMat);
    capStar.position.set(0, 1.725, 0.175);
    bodyGroup.add(capStar);

    // Brazos con mangas fucsias y guantes blancos
    var armGeo = new THREE.CylinderGeometry(0.06, 0.055, 0.44, 8);
    var leftArm = new THREE.Mesh(armGeo, magentaMat);
    leftArm.position.set(-0.29, 1.04, 0.12);
    leftArm.rotation.x = -0.85;
    leftArm.rotation.z = 0.18;
    bodyGroup.add(leftArm);

    var leftGlove = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), whiteMat);
    leftGlove.position.set(-0.24, 1.02, 0.33);
    bodyGroup.add(leftGlove);

    var rightArm = new THREE.Mesh(armGeo, magentaMat);
    rightArm.position.set(0.29, 1.04, 0.14);
    rightArm.rotation.x = -0.95;
    rightArm.rotation.z = -0.18;
    bodyGroup.add(rightArm);

    var rightGlove = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), whiteMat);
    rightGlove.position.set(0.24, 1.04, 0.35);
    bodyGroup.add(rightGlove);

    // Botella adornada (con falda fucsia/negra y cinta dorada, icónica del Loero)
    var bottleGroup = new THREE.Group();
    bottleGroup.position.set(0.18, 1.02, 0.39);
    var bottleSkirt = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 12), magentaMat);
    bottleSkirt.position.set(0, -0.02, 0);
    bottleGroup.add(bottleSkirt);
    var bottleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.04, 10), goldMat);
    bottleCollar.position.set(0, 0.08, 0);
    bottleGroup.add(bottleCollar);
    var bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 0.16, 10), bottleGreenMat);
    bottleNeck.position.set(0, 0.16, 0);
    bottleGroup.add(bottleNeck);
    bodyGroup.add(bottleGroup);

    // Cartel flotante sobre El Loero (nombre + loa actual)
    var canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 256;
    this.loaCanvas = canvas;
    this.loaTexture = new THREE.CanvasTexture(canvas);
    this.loaTexture.colorSpace = THREE.SRGBColorSpace;

    var signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.56),
      new THREE.MeshBasicMaterial({ map: this.loaTexture, side: THREE.DoubleSide })
    );
    signMesh.position.set(0, 2.38, 0);
    root.add(signMesh);
    this.signMesh = signMesh;

    this.el.setObject3D('mesh', root);
    this.setLoa('¡Bienvenidos al Museo de la Mama Negra! Síganme por las salas.');
  },
  setLoa: function (text) {
    var canvas = this.loaCanvas;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#181412';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.fillStyle = '#f5d76e';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('EL LOERO — Guía Tradicional', canvas.width / 2, 22);

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'italic 30px Arial, sans-serif';
    var words = text.split(' ');
    var line = '';
    var y = 84;
    var maxWidth = canvas.width - 64;
    for (var i = 0; i < words.length; i++) {
      var testLine = line + (line ? ' ' : '') + words[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, canvas.width / 2, y);
        line = words[i];
        y += 40;
      } else {
        line = testLine;
      }
    }
    if (line) ctx.fillText(line, canvas.width / 2, y);
    this.loaTexture.needsUpdate = true;
  },
  tick: function (time) {
    // Balanceo suave festivo
    if (this.bodyGroup) {
      this.bodyGroup.position.y = Math.abs(Math.sin(time * 0.005)) * 0.05;
    }
    // El cartel de la loa siempre mira hacia el visitante
    if (this.signMesh && player && player.object3D) {
      var target = getPlayerWorldPos();
      this.signMesh.lookAt(target.x, this.signMesh.getWorldPosition(new THREE.Vector3()).y, target.z);
    }
  }
});

// Componente de locomoción WebXR universal (compatible con HTC Vive Cosmos, Quest, Index, etc.)
AFRAME.registerComponent('vr-locomotion', {
  schema: {
    speed: { type: 'number', default: 3.5 },
    turnSpeed: { type: 'number', default: 1.5 }
  },
  init: function () {
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
  },
  tick: function (time, delta) {
    var scene = this.el.sceneEl;
    if (!scene || !scene.is('vr-mode')) return;

    var session = scene.renderer && scene.renderer.xr && scene.renderer.xr.getSession();
    if (!session) return;

    var dt = Math.min(delta / 1000, 0.1);
    var moveX = 0;
    var moveY = 0;
    var turnX = 0;

    for (var i = 0; i < session.inputSources.length; i++) {
      var source = session.inputSources[i];
      if (!source.gamepad || !source.gamepad.axes) continue;

      var axes = source.gamepad.axes;
      // WebXR estándar: thumbstick suele estar en axes[2], axes[3] (y touchpad en [0], [1])
      var ax = (axes.length >= 4 && (Math.abs(axes[2]) > 0.1 || Math.abs(axes[3]) > 0.1)) ? axes[2] : (axes[0] || 0);
      var ay = (axes.length >= 4 && (Math.abs(axes[2]) > 0.1 || Math.abs(axes[3]) > 0.1)) ? axes[3] : (axes[1] || 0);

      if (Math.abs(ax) < 0.15) ax = 0;
      if (Math.abs(ay) < 0.15) ay = 0;

      if (source.handedness === 'left') {
        moveX = ax;
        moveY = ay;
      } else if (source.handedness === 'right') {
        turnX = ax;
        if (moveY === 0 && Math.abs(ay) > 0.15) moveY = ay;
      }
    }

    if (turnX !== 0) {
      this.el.object3D.rotation.y -= turnX * this.data.turnSpeed * dt;
    }

    if (moveX !== 0 || moveY !== 0) {
      var camera = scene.camera;
      camera.getWorldDirection(this.forward);
      this.forward.y = 0;
      this.forward.normalize();

      this.right.crossVectors(this.forward, THREE.Object3D.DEFAULT_UP).normalize();

      this.el.object3D.position.addScaledVector(this.forward, -moveY * this.data.speed * dt);
      this.el.object3D.position.addScaledVector(this.right, moveX * this.data.speed * dt);
    }
  }
});

function objToStr(object) {
  var output = "";
  for (var property in object) {
    if (object.hasOwnProperty(property)) {
      if (property === "x" || property === "y" || property === "z") {
        output = (property !== "z") ? output.concat(object[property], " ") : output.concat(object[property]);
      } else {
        output = output.concat(property, ":", object[property], ";");
      }
    }
  }
  return output;
}
