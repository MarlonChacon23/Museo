var lightflag = true;
var lightEntity = document.querySelector('#light');

// Audio de fondo de la Mama Negra iniciando desde el segundo 3 (pre-posicionado para 0 retraso)
var AUDIO_START_SEC = 3;
var bgAudio = new Audio('sounds/audiomamanegra.mp3');
bgAudio.volume = 0.6;
bgAudio.preload = 'auto';

bgAudio.addEventListener('loadedmetadata', function () {
  try { bgAudio.currentTime = AUDIO_START_SEC; } catch (e) {}
});

// Al terminar la canción, vuelve automáticamente al segundo 3 en bucle
bgAudio.addEventListener('ended', function () {
  bgAudio.currentTime = AUDIO_START_SEC;
  bgAudio.play().catch(function () {});
});

function playMusicFrom3() {
  if (bgAudio.currentTime < AUDIO_START_SEC) {
    try { bgAudio.currentTime = AUDIO_START_SEC; } catch (e) {}
  }
  bgAudio.play().catch(function () {});
}

// Desbloquear audio en Chrome/Edge al primer clic o tecla
function unlockAudio() {
  if (!lightflag && bgAudio.paused) {
    playMusicFrom3();
  }
}
window.addEventListener('click', unlockAudio);
window.addEventListener('keydown', unlockAudio);

setInterval(function () {
  if (!player || !player.object3D || !lightEntity) return;
  var z = getPlayerWorldPos().z;

  if (z < 10 && lightflag) {
    lightflag = false;
    playMusicFrom3();
    setTimeout(function () { lightEntity.setAttribute('light', 'type: ambient; color: #CCC'); }, 300);
    setTimeout(function () { lightEntity.setAttribute('light', 'type: ambient; color: #444'); }, 500);
    setTimeout(function () {
      lightEntity.setAttribute('light', 'type: ambient; color: #DDD');
      if (animation) {
        movethepinguin(points);
        animation = false;
      }
    }, 800);
  } else if (z > 10 && !lightflag) {
    lightflag = true;
    setTimeout(function () {
      lightEntity.setAttribute('light', 'type: ambient; color: #777');
      bgAudio.pause();
    }, 300);
  }
}, 150);
