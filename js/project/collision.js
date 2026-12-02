// Límites suaves de paredes, barandas, salas y pedestal (funciona en VR 90Hz y en PC)
var lastValidPos = { x: 0, z: 12 };

function clampPlayerBounds() {
  if (!rig || !rig.object3D || !player || !player.object3D) return;

  var pos = getPlayerWorldPos();
  var x = pos.x;
  var z = pos.z;
  var onMezzanine = rig.object3D.position.y >= 4.0;

  // 1. Límites exteriores de la plataforma y paredes del museo
  if (z > 9.5) {
    // Afuera en la plataforma de entrada
    x = Math.max(-15.5, Math.min(15.5, x));
    z = Math.min(12.0, z);
  } else {
    // Dentro del museo
    x = Math.max(-13.6, Math.min(13.6, x));
    z = Math.max(-8.4, z);
  }

  // 2. Pared frontal de cristal (z = 9.5): solo dejar cruzar por la puerta central (x entre -1.35 y 1.35)
  if (Math.abs(x) > 1.35 && z > 8.85 && z < 10.15) {
    z = (lastValidPos.z >= 9.5) ? 10.15 : 8.85;
  }

  // 3. Segundo piso (Mezzanine): evitar atravesar la baranda de cristal en z = 0
  if (onMezzanine && x < 10.75 && z > -0.55) {
    z = -0.55;
  }

  // 4. Planta baja: paredes divisorias de las 4 salas y pedestal central
  if (!onMezzanine) {
    // Paredes divisorias verticales entre salas (z < -0.3)
    if (z < -0.3) {
      var dividers = [-8.3125, -2.125, 4.0625, 10.25];
      var halfThick = 0.72;
      for (var i = 0; i < dividers.length; i++) {
        var wx = dividers[i];
        if (Math.abs(x - wx) < halfThick) {
          x = (lastValidPos.x >= wx) ? (wx + halfThick) : (wx - halfThick);
        }
      }
    }

    // Pedestal central del vestíbulo (x = 0, z = 5.2, base 2x2 m)
    var pedHalf = 1.25;
    if (Math.abs(x) < pedHalf && Math.abs(z - 5.2) < pedHalf) {
      var dxPed = pedHalf - Math.abs(x);
      var dzPed = pedHalf - Math.abs(z - 5.2);
      if (dxPed < dzPed) {
        x = (x >= 0) ? pedHalf : -pedHalf;
      } else {
        z = (z >= 5.2) ? (5.2 + pedHalf) : (5.2 - pedHalf);
      }
    }
  }

  // Aplicar corrección suavemente moviendo el rig
  var corrX = x - pos.x;
  var corrZ = z - pos.z;
  if (Math.abs(corrX) > 0.0001 || Math.abs(corrZ) > 0.0001) {
    rig.object3D.position.x += corrX;
    rig.object3D.position.z += corrZ;
  }

  lastValidPos.x = x;
  lastValidPos.z = z;
}

setInterval(function () {
  if (!player || !player.object3D) return;
  clampPlayerBounds();
  var pos = getPlayerWorldPos();

  // Abrir puerta automáticamente al acercarse a la entrada (z ≈ 9.5, x entre -4 y 4)
  if (Math.abs(pos.z - 9.5) < 3.5 && Math.abs(pos.x) < 4) {
    openandclosethedoor();
  }

  // Ajustar altura al subir/bajar las escaleras (zona x: 10.7..14.5, z: -10..0.5)
  updateStairsHeight(pos);
}, 20);
