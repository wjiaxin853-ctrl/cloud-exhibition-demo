const panel = document.createElement('div');
panel.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483647;background:rgba(20,25,35,.9);color:white;padding:10px;border-radius:10px;font:14px sans-serif;max-width:220px';
panel.innerHTML = '<button type="button" style="padding:8px;cursor:pointer">开启手势控制</button><div hidden><video autoplay playsinline muted style="display:block;width:200px;margin-top:8px;transform:scaleX(-1);border-radius:6px"></video><p style="margin:8px 0 0">食指水平指向左或右，放下停止</p></div>';
document.body.append(panel);
const button = panel.querySelector('button'), box = panel.querySelector('div'), video = panel.querySelector('video'), status = panel.querySelector('p');
let detector, stream, running = false, held = '', frame = 0, lastTime = -1, candidate = '', count = 0;
function keyEvent(type, key) { document.getElementById('show-main-panoId')?.focus({preventScroll:true}); document.dispatchEvent(new KeyboardEvent(type, {key, code:key, keyCode:key === 'ArrowLeft' ? 37 : 39, which:key === 'ArrowLeft' ? 37 : 39, bubbles:true})); }
let pulseTimer = null, releaseTimer = null; function setDirection(next) { if (held === next) return; clearInterval(pulseTimer); clearTimeout(releaseTimer); if (held) keyEvent('keyup', held); held = next; if (held) { const pulse = () => { const key = held; if (!key) return; keyEvent('keydown', key); releaseTimer = setTimeout(() => keyEvent('keyup', key), 20); }; pulse(); pulseTimer = setInterval(pulse, 500); } }
function stop() { running = false; cancelAnimationFrame(frame); setDirection(''); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; button.textContent = '开启手势控制'; box.hidden = true; candidate = ''; count = 0; lastTime = -1; }
function direction(l) { if (!l) return ''; const dx = l[8].x - l[5].x, dy = l[8].y - l[5].y, palm = Math.hypot(l[5].x-l[17].x, l[5].y-l[17].y); if (Math.abs(dx) < palm * 0.65 || Math.abs(dx) < Math.abs(dy) * 1.3) return ''; return dx > 0 ? 'ArrowLeft' : 'ArrowRight'; }
function loop() { if (!running) return; try { if (video.currentTime !== lastTime) { lastTime = video.currentTime; const result = detector.detectForVideo(video, performance.now()); const next = direction(result.landmarks[0]); if (!next) { candidate = ''; count = 0; setDirection(''); } else { count = next === candidate ? count + 1 : 1; candidate = next; if (count >= 3) setDirection(next); } status.textContent = held ? (held === 'ArrowLeft' ? '向左旋转' : '向右旋转') : '食指水平指向左或右，放下停止'; } frame = requestAnimationFrame(loop); } catch (e) { stop(); box.hidden = false; status.textContent = '识别失败：' + e.message; } }
    button.addEventListener('click', () => { if (running) stop(); else start(); });
async function start() {
    button.disabled = true;
    box.hidden = false;
    status.textContent = '正在加载模型和摄像头…';
    try {
        if (!detector) {
            const api = await import('./mediapipe/vision_bundle.mjs');
            const files = await api.FilesetResolver.forVisionTasks('./mediapipe/wasm');
            detector = await api.HandLandmarker.createFromOptions(files, {
                baseOptions: {modelAssetPath: './mediapipe/hand_landmarker.task'},
                runningMode: 'VIDEO',
                numHands: 1
            });
        }
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'user'}, audio: false});
        video.srcObject = stream;
        await video.play();
        running = true;
        button.textContent = '关闭手势控制';
        status.textContent = '食指水平指向左或右，放下停止';
        frame = requestAnimationFrame(loop);
    } catch (e) {
        stop();
        box.hidden = false;
        status.textContent = '无法启动：' + e.message; }
    finally { button.disabled = false; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && running) stop(); });
window.addEventListener('pagehide', stop);
