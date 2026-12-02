var lock = false;

function openandclosethedoor() {
  if (!lock) {
    lock = true;
    // Iniciar la música justo en el instante en que empiezan a abrirse las puertas
    if (typeof playMusicFrom3 === 'function' && typeof bgAudio !== 'undefined' && bgAudio.paused) {
      playMusicFrom3();
    }
    var leftDoor = document.querySelector('#the-front-wall-door .left');
    var rightDoor = document.querySelector('#the-front-wall-door .right');
    if (!leftDoor || !rightDoor) {
      lock = false;
      return;
    }

    var openTimer = setInterval(function () {
      if (openDoor(leftDoor, rightDoor, 4.51)) {
        clearInterval(openTimer);

        setTimeout(function () {
          var closeTimer = setInterval(function () {
            if (closeDoor(leftDoor, rightDoor, 1.51)) {
              clearInterval(closeTimer);
              lock = false;
            }
          }, 50);
        }, 3000);
      }
    }, 50);
  }
}

function openDoor(left, right, stop) {
  var lp = left.object3D.position;
  var rp = right.object3D.position;

  lp.x = Math.max(-stop, lp.x - 0.06);
  rp.x = Math.min(stop, rp.x + 0.06);

  return rp.x === stop && lp.x === -stop;
}

function closeDoor(left, right, stop) {
  var lp = left.object3D.position;
  var rp = right.object3D.position;

  lp.x = Math.min(-stop, lp.x + 0.06);
  rp.x = Math.max(stop, rp.x - 0.06);

  return lp.x === -stop && rp.x === stop;
}
