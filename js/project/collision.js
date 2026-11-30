setInterval(function () {
  if (!player || !player.object3D) return;
  var pos = getPlayerWorldPos();

  // Abrir puerta automáticamente al acercarse a la entrada (z ≈ 9.5, x entre -4 y 4)
  if (Math.abs(pos.z - 9.5) < 3.5 && Math.abs(pos.x) < 4) {
    openandclosethedoor();
  }

  // Ajustar altura al subir/bajar las escaleras (zona x: 10.7..14.5, z: -10..0.5)
  updateStairsHeight(pos);
}, 50);
