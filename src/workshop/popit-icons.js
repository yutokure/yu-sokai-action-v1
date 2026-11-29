export function drawPopitIcon(context, icon, x, y, size, color) {
  context.save();
  context.translate(x, y);
  context.scale(size / 24, size / 24);
  context.strokeStyle = color;
  context.lineWidth = 1.65;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  switch (icon) {
    case "cursor":
      context.arc(12, 12, 8.5, 0, Math.PI * 2);
      context.moveTo(15.5, 12);
      context.arc(12, 12, 3.5, 0, Math.PI * 2);
      break;
    case "goodies":
      context.moveTo(8, 8);
      context.lineTo(5, 3.5);
      context.lineTo(19, 3.5);
      context.lineTo(16, 8);
      context.bezierCurveTo(25, 15, 21, 21, 17, 21);
      context.lineTo(7, 21);
      context.bezierCurveTo(3, 21, -1, 15, 8, 8);
      context.lineTo(16, 8);
      break;
    case "decoration":
      context.moveTo(12, 2);
      context.quadraticCurveTo(13, 10.5, 22, 12);
      context.quadraticCurveTo(13, 13.5, 12, 22);
      context.quadraticCurveTo(11, 13.5, 2, 12);
      context.quadraticCurveTo(11, 10.5, 12, 2);
      break;
    case "tools":
      context.rect(2.5, 8, 19, 12);
      context.moveTo(8, 8);
      context.lineTo(8, 4);
      context.lineTo(16, 4);
      context.lineTo(16, 8);
      context.moveTo(3, 13.5);
      context.lineTo(21, 13.5);
      context.moveTo(12, 12);
      context.lineTo(12, 16);
      break;
    case "hero":
      context.arc(12, 7, 4, 0, Math.PI * 2);
      context.moveTo(3.5, 21);
      context.bezierCurveTo(3.5, 11, 20.5, 11, 20.5, 21);
      context.closePath();
      break;
    case "scene":
      context.rect(2.5, 3.5, 19, 17);
      context.moveTo(3, 17);
      context.lineTo(8.5, 10);
      context.lineTo(13, 15.5);
      context.lineTo(16, 12.5);
      context.lineTo(21, 17.5);
      context.moveTo(18.75, 8.5);
      context.arc(17, 8.5, 1.75, 0, Math.PI * 2);
      break;
  }
  context.stroke();
  context.restore();
}
