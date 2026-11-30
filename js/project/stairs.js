function updateStairsHeight(worldPos) {
  if (!rig || !rig.object3D) return;
  var rigPos = rig.object3D.position;

  // Zona de escaleras: x entre 10.75 y 14.5, z entre -9.5 y 0.25
  if (worldPos.x >= 10.75 && worldPos.x <= 14.5 && worldPos.z <= 0.25 && worldPos.z >= -9.5) {
    // Interpolación suave entre planta baja (rig y = 2.5) y mezzanine (rig y = 5.0)
    var progress = Math.min(1, Math.max(0, (0.25 - worldPos.z) / 5.0));
    rigPos.y = 2.5 + progress * 2.5;
  } else if (worldPos.x < 10.75 && worldPos.z < 0 && rigPos.y > 4.0) {
    // En el mezzanine (segundo piso)
    rigPos.y = 5.0;
  } else if (worldPos.z > 0.25 || rigPos.y <= 4.0) {
    // Planta baja
    rigPos.y = 2.5;
  }
}
