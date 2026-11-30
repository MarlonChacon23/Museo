var speed = 0.2;
var index = 0;
var Tux = document.querySelector('#Tux');

function computeangle(character, target) {
  var tp = target.object3D.position;
  var cp = character.object3D.position;
  var dx = tp.x - cp.x;
  var dz = tp.z - cp.z;
  return Math.atan2(dx, dz) * (180 / Math.PI);
}

function movethepinguin(elements) {
  if (!Tux || !elements || elements.length === 0) return;

  var target = elements[index];
  var waiting = target.getAttribute("waiting");
  var teleportation = (target.getAttribute("teleportation") === 'true');
  var tp = target.object3D.position;

  var myTimer = setInterval(function () {
    if (!Tux.object3D || !target.object3D) {
      clearInterval(myTimer);
      return;
    }

    var cp = Tux.object3D.position;
    var dx = tp.x - cp.x;
    var dz = tp.z - cp.z;
    var dist = Math.sqrt(dx * dx + dz * dz);

    var angle = computeangle(Tux, target);
    Tux.setAttribute('rotation', { x: 0, y: angle, z: 0 });

    if (teleportation || dist <= speed) {
      cp.x = tp.x;
      cp.y = tp.y - 0.5;
      cp.z = tp.z;

      clearInterval(myTimer);
      index++;
      if (index < elements.length) {
        var t = (waiting !== "NO") ? 6000 : 0;
        setTimeout(function () { movethepinguin(points); }, t);
      } else {
        index = 0;
        animation = true;
      }
    } else {
      cp.x += (dx / dist) * speed;
      cp.z += (dz / dist) * speed;
      cp.y = tp.y - 0.5;
    }
  }, 50);
}
