var lightflag = true;
var soundEntity = document.querySelector('#furelise');
var lightEntity = document.querySelector('#light');

setInterval(function () {
  if (!player || !player.object3D || !lightEntity) return;
  var z = getPlayerWorldPos().z;

  if (z < 10 && lightflag) {
    lightflag = false;
    setTimeout(function () { lightEntity.setAttribute('light', 'type: ambient; color: #CCC'); }, 300);
    setTimeout(function () { lightEntity.setAttribute('light', 'type: ambient; color: #444'); }, 500);
    setTimeout(function () {
      lightEntity.setAttribute('light', 'type: ambient; color: #DDD');
      if (animation) {
        movethepinguin(points);
        animation = false;
      }
      if (soundEntity && soundEntity.components && soundEntity.components.sound) {
        try { soundEntity.components.sound.playSound(); } catch (e) {}
      }
    }, 800);
  } else if (z > 10 && !lightflag) {
    lightflag = true;
    setTimeout(function () {
      lightEntity.setAttribute('light', 'type: ambient; color: #777');
      if (soundEntity && soundEntity.components && soundEntity.components.sound) {
        try { soundEntity.components.sound.pauseSound(); } catch (e) {}
      }
    }, 300);
  }
}, 150);
