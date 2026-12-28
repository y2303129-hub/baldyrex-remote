const roomInput = document.getElementById("room");
const controllerBtn = document.getElementById("controller");
const guestBtn = document.getElementById("guest");
const cameraPanel = document.getElementById("cameraPanel");
const startCameraBtn = document.getElementById("startCamera");
const stopCameraBtn = document.getElementById("stopCamera");
const remoteVideo = document.getElementById("remoteVideo");
const statusText = document.getElementById("status");

let ws;
let pc;
let localStream;
let role;

const config = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

function connect(selectedRole) {
  const room = roomInput.value.trim();

  if (!room) {
    statusText.textContent = "Код комнаты енгіз!";
    return;
  }

  role = selectedRole;
  ws = new WebSocket(
    `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`
  );

  ws.onopen = () => {
    ws.send(JSON.stringify({ type: "join", room }));
    statusText.textContent = "Бөлмеге қосылдың!";
    if (role === "guest") cameraPanel.hidden = false;
  };

  ws.onmessage = async event => {
    const msg = JSON.parse(event.data);

    if (msg.type === "offer" && role === "controller") {
      await createPeer();
      await pc.setRemoteDescription(msg.offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send({ type: "answer", answer });
    }

    if (msg.type === "answer" && role === "guest") {
      await pc.setRemoteDescription(msg.answer);
    }

    if (msg.type === "candidate" && pc) {
      try {
        await pc.addIceCandidate(msg.candidate);
      } catch (error) {
        console.log(error);
      }
    }
  };

  ws.onclose = () => {
    statusText.textContent = "Байланыс үзілді.";
  };
}

function send(data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

async function createPeer() {
  pc = new RTCPeerConnection(config);

  pc.onicecandidate = event => {
    if (event.candidate) {
      send({ type: "candidate", candidate: event.candidate });
    }
  };

  pc.ontrack = event => {
    remoteVideo.srcObject = event.streams[0];
  };
}

controllerBtn.onclick = () => connect("controller");
guestBtn.onclick = () => connect("guest");

startCameraBtn.onclick = async () => {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });

    await createPeer();

    localStream.getTracks().forEach(track => {
      pc.addTrack(track, localStream);
    });

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    send({ type: "offer", offer });

    statusText.textContent = "Камера қосылды, видео жіберіліп жатыр.";
    stopCameraBtn.disabled = false;
  } catch (error) {
    statusText.textContent = "Камераға рұқсат берілмеді немесе қолжетімсіз.";
  }
};

stopCameraBtn.onclick = () => {
  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localStream = null;
  }

  if (pc) {
    pc.close();
    pc = null;
  }

  statusText.textContent = "Камера тоқтатылды.";
  stopCameraBtn.disabled = true;
};