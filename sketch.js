let video;
let faceModel;
let faces = [];
let modelReady = false;
let productProfile;
let lastProfileUpdate = 0;
let activeCaptureMessage = '';
let captureMessageUntil = 0;
let lastCaptureUpdate = 0;
let videoDisplay = {
  offsetX: 0,
  offsetY: 0,
  drawW: 0,
  drawH: 0
};

const profileRefreshFrames = 180;
const captureRefreshFrames = 240;
const captureMessageDuration = 150;

const productPools = {
  brows: [
    'Shu Uemura Brow Pencil',
    'Benefit Goof Proof Pencil',
    'Anastasia Beverly Hills Brow Gel',
  ],
  eyes: [
    'Charlotte Tilbury Eyeshadow',
    'HUDA BEAUTY Pretty Grunge Palette',
    'PAT McGrath LABS Palette'
  ],
  lips: [
    'Bobbi Brown Luxe Lipstick',
    'Guerlain Lipstick',
    'Charlotte Tilbury Lipstick'
  ],
  highlighter: [
    'Charlotte Tilbury Beauty Light Wand',
    'Rare Beauty Highlighter',
    'Dior Backstage Glow',
  ],
  skin: [
    'NARS Soft Matte Complete Foundation',
    'Clé de Peau Foundation',
    'Guerlain Parure Gold Skin Matte'
  ],
  persona: [
    'disciplined body',
    'performed coolness',
  ],
  accessory: [
    'sunglasses detected',
    'shielded gaze',
    'reflective barrier',
    'opaque attention'
  ],
  systemQualifiers: [
    'under surveillance',
    'media value high'
  ],
  captureMessages: [
    'scan retained',
    'subject rendered',
    'surface archived',
    'gesture converted to image',
    'presence extracted',
    'body value stored'
  ]
};

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);

  video = createCapture({
    video: {
      facingMode: 'user'
    },
    audio: false
  });
  video.size(640, 480);
  video.elt.setAttribute('playsinline', '');
  video.elt.muted = true;
  video.elt.onloadedmetadata = () => {
    video.elt.play();
  };
  video.hide();

  faceModel = ml5.facemesh(video, onModelReady);
  faceModel.on('predict', results => {
    faces = results;
  });

  textFont('Arial');
  updateProductProfile();
}

function onModelReady() {
  modelReady = true;
}

function draw() {
  background(5);
  drawVideoFrame();
  refreshAutonomousSystem();

  const features = getFeatureBoxes();
  if (features.face) {
    drawFaceScanner(features);
  } else {
    drawIdleState();
  }

  drawStatus();
}

function drawVideoFrame() {
  const videoAspect = video.width / video.height;
  const canvasAspect = width / height;
  let drawW;
  let drawH;
  let offsetX;
  let offsetY;

  if (canvasAspect > videoAspect) {
    drawW = width;
    drawH = width / videoAspect;
    offsetX = 0;
    offsetY = (height - drawH) / 2;
  } else {
    drawH = height;
    drawW = height * videoAspect;
    offsetX = (width - drawW) / 2;
    offsetY = 0;
  }

  videoDisplay = {
    offsetX,
    offsetY,
    drawW,
    drawH
  };

  push();
  translate(width, 0);
  scale(-1, 1);
  image(video, width - offsetX - drawW, offsetY, drawW, drawH);
  pop();

  fill(0, 140);
  rect(0, 0, width, height);
}

function drawFaceScanner(features) {
  const boxes = [
    { key: 'leftBrow', label: 'BROW', value: productProfile.brows },
    { key: 'rightBrow', label: 'BROW', value: productProfile.brows },
    { key: 'leftEye', label: 'EYE', value: productProfile.eyes },
    { key: 'rightEye', label: 'EYE', value: productProfile.eyes },
    { key: 'nose', label: 'HIGHLIGHT', value: productProfile.highlighter },
    { key: 'mouth', label: 'LIP', value: productProfile.lips },
    { key: 'face', label: 'SKIN', value: productProfile.skin }
  ];

  for (const item of boxes) {
    const box = features[item.key];
    if (!box) {
      continue;
    }
    drawFeatureBox(box, item.label, item.value);
  }

  drawPersonaPanel(features.face);

  if (detectSunglasses(features)) {
    drawAccessoryTag(features.face, productProfile.accessory);
  }
}

function drawStatus() {
  fill(255, 70, 70);
  circle(width - 28, 28, 10);
  fill(220);
  textAlign(RIGHT, CENTER);
  textSize(11);
  text('LIVE SCAN', width - 42, 28);

  if (location.protocol === 'file:') {
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(14);
    text('WEBCAM MAY BE BLOCKED ON file:// — USE LOCALHOST OR HTTPS', width / 2, height - 48);
  }

  if (!modelReady) {
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(14);
    text('LOADING TRACKING MODELS...', width / 2, height - 24);
  }

  if (activeCaptureMessage && frameCount < captureMessageUntil) {
    drawCaptureMessage();
  }
}

function getFeatureBoxes() {
  const features = {};
  const face = faces[0];

  if (face) {
    const faceBox = getFaceBox(face);
    if (faceBox) {
      features.face = expandBox(faceBox, 18);
    }

    if (face.annotations) {
      features.leftBrow = boxFromPoints([
        ...(face.annotations.leftEyebrowUpper || []),
        ...(face.annotations.leftEyebrowLower || [])
      ], 16);
      features.rightBrow = boxFromPoints([
        ...(face.annotations.rightEyebrowUpper || []),
        ...(face.annotations.rightEyebrowLower || [])
      ], 16);
      features.leftEye = boxFromPoints([
        ...(face.annotations.leftEyeUpper0 || []),
        ...(face.annotations.leftEyeLower0 || [])
      ], 18);
      features.rightEye = boxFromPoints([
        ...(face.annotations.rightEyeUpper0 || []),
        ...(face.annotations.rightEyeLower0 || [])
      ], 18);
      features.mouth = boxFromPoints([
        ...(face.annotations.lipsUpperInner || []),
        ...(face.annotations.lipsLowerInner || []),
        ...(face.annotations.lipsUpperOuter || []),
        ...(face.annotations.lipsLowerOuter || [])
      ], 22);
      features.nose = boxFromPoints([
        ...(face.annotations.noseTip || []),
        ...(face.annotations.noseBottom || [])
      ], 24);
    }
  }

  return features;
}

function getFaceBox(face) {
  if (!face.boundingBox || !face.boundingBox.topLeft || !face.boundingBox.bottomRight) {
    return null;
  }

  const topLeft = face.boundingBox.topLeft[0];
  const bottomRight = face.boundingBox.bottomRight[0];

  return clampBox({
    x: topLeft[0],
    y: topLeft[1],
    w: bottomRight[0] - topLeft[0],
    h: bottomRight[1] - topLeft[1]
  });
}

function boxFromPoints(points, padding = 20) {
  if (!points || !points.length) {
    return null;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const pt of points) {
    const x = pt[0];
    const y = pt[1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  return clampBox({
    x: minX - padding,
    y: minY - padding,
    w: (maxX - minX) + padding * 2,
    h: (maxY - minY) + padding * 2
  });
}

function expandBox(box, amount) {
  return clampBox({
    x: box.x - amount,
    y: box.y - amount,
    w: box.w + amount * 2,
    h: box.h + amount * 2
  });
}

function clampBox(box) {
  return {
    x: constrain(box.x, 0, (video.width || 640) - 20),
    y: constrain(box.y, 0, (video.height || 480) - 20),
    w: constrain(box.w, 20, (video.width || 640) - box.x),
    h: constrain(box.h, 20, (video.height || 480) - box.y)
  };
}

function drawFeatureBox(box, sectionLabel, productText) {
  const mapped = mapBoxToCanvas(box);
  noFill();
  stroke(255, 255, 255, 180);
  strokeWeight(1.2);
  rect(mapped.x, mapped.y, mapped.w, mapped.h);

  const tagWidth = max(150, textWidth(productText.toUpperCase()) + 28);
  fill(0, 180);
  noStroke();
  rect(mapped.x, mapped.y - 34, min(tagWidth, width - mapped.x - 10), 28);
  fill(255);
  textAlign(LEFT, CENTER);
  textSize(11);
  text(`${sectionLabel}: ${productText}`.toUpperCase(), mapped.x + 10, mapped.y - 20);
}

function drawPersonaPanel(faceBox) {
  const mapped = mapBoxToCanvas(faceBox);
  const panelW = min(520, width - 120);
  const panelX = width - panelW - 90;
  const panelY = 56;

  fill(0, 185);
  rect(panelX, panelY, panelW, 128);
  fill(255);
  textAlign(LEFT, TOP);
  textSize(12);
  text('PERSONA GENERATED', panelX + 16, panelY + 14);
  textSize(22);
  text(productProfile.persona.toUpperCase(), panelX + 16, panelY + 36);
  textSize(12);
  text(`FACE ROUTED TO AD SYSTEM`, panelX + 16, panelY + 84);
  text(`FACE VALUE INDEX: ${nf(mapped.w * mapped.h / 1000, 1, 1)}`, panelX + 16, panelY + 102);
}

function drawAccessoryTag(faceBox, accessoryText) {
  const mapped = mapBoxToCanvas(faceBox);
  const x = mapped.x;
  const y = min(height - 56, mapped.y + mapped.h + 14);

  fill(255, 110, 110, 190);
  rect(x, y, 220, 30);
  fill(0);
  textAlign(LEFT, CENTER);
  textSize(11);
  text(`ACCESSORY: ${accessoryText}`.toUpperCase(), x + 10, y + 15);
}

function drawIdleState() {
  fill(0, 170);
  rect(width / 2 - 210, height / 2 - 34, 420, 68);
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(16);
  text('ALIGN FACE TO CAMERA FOR PRODUCT MAPPING', width / 2, height / 2);
}

function drawCaptureMessage() {
  const messageWidth = min(width - 40, 280);
  const x = 20;
  const y = height - 82;
  fill(255, 80, 80, 210);
  rect(x, y, messageWidth, 38);
  fill(0);
  textAlign(LEFT, CENTER);
  textSize(12);
  text(activeCaptureMessage.toUpperCase(), x + 12, y + 19);
}

function mapBoxToCanvas(box) {
  return {
    x: videoDisplay.offsetX + videoDisplay.drawW - (((box.x + box.w) / video.width) * videoDisplay.drawW),
    y: videoDisplay.offsetY + (box.y / video.height) * videoDisplay.drawH,
    w: (box.w / video.width) * videoDisplay.drawW,
    h: (box.h / video.height) * videoDisplay.drawH
  };
}

function updateProductProfile() {
  productProfile = {
    brows: buildTaggedLabel(productPools.brows),
    eyes: buildTaggedLabel(productPools.eyes),
    lips: buildTaggedLabel(productPools.lips),
    highlighter: buildTaggedLabel(productPools.highlighter),
    skin: buildTaggedLabel(productPools.skin),
    persona: buildPersonaText(),
    accessory: randomChoice(productPools.accessory)
  };
  lastProfileUpdate = frameCount;
}

function refreshAutonomousSystem() {
  if (frameCount - lastProfileUpdate > profileRefreshFrames) {
    updateProductProfile();
  }

  if (frameCount - lastCaptureUpdate > captureRefreshFrames) {
    activeCaptureMessage = randomChoice(productPools.captureMessages);
    captureMessageUntil = frameCount + captureMessageDuration;
    lastCaptureUpdate = frameCount;
  }
}

function randomChoice(items) {
  return items[floor(random(items.length))];
}

function buildTaggedLabel(items) {
  const base = randomChoice(items);
  const qualifier = randomChoice(productPools.systemQualifiers);
  return `${base} / ${qualifier}`;
}

function buildPersonaText() {
  const persona = randomChoice(productPools.persona);
  const qualifier = randomChoice(productPools.systemQualifiers);
  return `${persona} / ${qualifier}`;
}

function detectSunglasses(features) {
  if (!features.leftEye || !features.rightEye) {
    return false;
  }

  const leftBrightness = averageBrightness(features.leftEye);
  const rightBrightness = averageBrightness(features.rightEye);
  return leftBrightness < 55 && rightBrightness < 55;
}

function averageBrightness(box) {
  const sx = floor(constrain(box.x, 0, video.width - 2));
  const sy = floor(constrain(box.y, 0, video.height - 2));
  const sw = floor(constrain(box.w, 4, video.width - sx));
  const sh = floor(constrain(box.h, 4, video.height - sy));
  const sample = video.get(sx, sy, sw, sh);
  sample.loadPixels();

  let total = 0;
  const pixelCount = sample.pixels.length / 4;
  if (!pixelCount) {
    return 255;
  }

  for (let i = 0; i < sample.pixels.length; i += 4) {
    total += (sample.pixels[i] + sample.pixels[i + 1] + sample.pixels[i + 2]) / 3;
  }

  return total / pixelCount;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
