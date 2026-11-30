var rig = document.querySelector('#rig');
var player = document.querySelector('#player');
var animation = true;
var tux = document.querySelector('#Tux');
var points = document.getElementsByClassName("point");

var old_el = null;
var old_z = 0;
var old_y = 0;

function getPlayerWorldPos() {
  var pos = new THREE.Vector3();
  if (player && player.object3D) {
    player.object3D.getWorldPosition(pos);
  }
  return pos;
}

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
