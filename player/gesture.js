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
let navCandidate = '', navSince = 0, navLatched = false, navNeutralSince = 0, navMessage = '';
function extended(l, tip, pip, mcp) { return l[tip].y < l[pip].y && l[pip].y < l[mcp].y; }
function navDirection(l) {
    if (!l) return '';
    const index = extended(l, 8, 6, 5), middle = extended(l, 12, 10, 9);
    const ring = extended(l, 16, 14, 13), pinky = extended(l, 20, 18, 17);
    if (!index || ring || pinky) return '';
    return middle ? 'prev' : 'next';
}
    function navigateScene(step) { const items = Array.from(document.querySelectorAll('.thumb-item')); const i = items.findIndex(e => e.querySelector('.thumb-solid-a')); const target = items[i + step]; if (i < 0 || !target) return false; const r = target.getBoundingClientRect(); const o = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0, buttons: 1, detail: 1 }; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) target.dispatchEvent(new MouseEvent(t, o)); return true; }
function resetNav() { navCandidate = ''; navSince = 0; navLatched = false; navNeutralSince = 0; navMessage = ''; }
function releaseNav(now) { navCandidate = ''; navSince = 0; if (navLatched) { if (!navNeutralSince) navNeutralSince = now; if (now - navNeutralSince >= 500) { navLatched = false; navNeutralSince = 0; } } }
function triggerNav(nav) { const moved = navigateScene(nav === 'next' ? 1 : -1); navLatched = true; navMessage = moved ? (nav === 'next' ? '已前进，放下手重置' : '已后退，放下手重置') : '已到边界，放下手重置'; }
function updateNav(l, now) { const nav = navDirection(l); if (!nav) { releaseNav(now); return false; } candidate = ''; count = 0; setDirection(''); navNeutralSince = 0; if (nav !== navCandidate) { navCandidate = nav; navSince = now; } if (!navLatched && now - navSince >= 900) triggerNav(nav); status.textContent = navLatched ? navMessage : (nav === 'next' ? '保持数字一：前进' : '保持数字二：后退'); return true; }
function updateRotation(l) { const next = direction(l); if (!next) { candidate = ''; count = 0; setDirection(''); } else { count = next === candidate ? count + 1 : 1; candidate = next; if (count >= 3) setDirection(next); } status.textContent = held ? (held === 'ArrowLeft' ? '向左旋转' : '向右旋转') : '食指左右旋转；数字一前进、数字二后退（保持一秒）'; }
function loop() { if (!running) return; try { if (video.currentTime !== lastTime) { lastTime = video.currentTime; const now = performance.now(); const result = detector.detectForVideo(video, now); const l = result.landmarks[0]; if (!updateNav(l, now)) updateRotation(l); } frame = requestAnimationFrame(loop); } catch (e) { stop(); box.hidden = false; status.textContent = '识别失败：' + e.message; } }
button.addEventListener('click', resetNav);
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
