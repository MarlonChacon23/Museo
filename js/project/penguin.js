var speed = 0.09;
var index = 0;
var Tux = document.querySelector('#Tux');

var LOAS_POR_PERSONAJE = {
  img1: '«¡Viva el Ángel de la Estrella, que con versos de oro a la Virgen destella!»',
  img2: '«¡Paso al gran Rey Moro, con su capa bordada y corona de oro!»',
  img3: '«¡Que flamee el Abanderado, con la wiphala en alto y orgullo sagrado!»',
  img4: '«¡Firme viene el Capitán, guiando la comparsa con sable y afán!»',
  img13: '«¡Salve a la Mama Negra de Latacunga, reina de la fe y nuestra cultura!»',
  player: '«¡Gracias por visitar el museo! Que viva Latacunga y la Mama Negra.»'
};

function actualizarLoa(lookatId) {
  if (Tux && Tux.components && Tux.components['loero-guide'] && LOAS_POR_PERSONAJE[lookatId]) {
    Tux.components['loero-guide'].setLoa(LOAS_POR_PERSONAJE[lookatId]);
  }
}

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

      var lookatId = target.getAttribute("lookat");
      if (lookatId) {
        actualizarLoa(lookatId);
      }

      clearInterval(myTimer);
      index++;
      if (index >= elements.length) {
        index = 0;
      }
      var t = (waiting !== "NO") ? 8000 : 0;
      setTimeout(function () { movethepinguin(points); }, t);
    } else {
      cp.x += (dx / dist) * speed;
      cp.z += (dz / dist) * speed;
      cp.y = tp.y - 0.5;
    }
  }, 50);
}
