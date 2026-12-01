// Keyboard, mouse (pointer lock) and touch input merged into one state object.
export function createInput(canvas) {
  const keys = new Set(), pressed = new Set(), released = new Set();
  const state = {
    move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, locked: false, touch: false,
    down: k => keys.has(k), pressed: k => pressed.has(k), released: k => released.has(k),
    endFrame() { pressed.clear(); released.clear(); state.look.x = state.look.y = 0; },
    enabled: true,
  };
  const norm = e => (e.code === 'Space' ? 'Space' : e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Shift') ? 'Shift' : e.code);
  addEventListener('keydown', e => {
    if (!state.enabled || e.target.closest?.('input,textarea')) return;
    const k = norm(e); if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k); keys.add(k);
  });
  addEventListener('keyup', e => { const k = norm(e); keys.delete(k); released.add(k); });
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousedown', e => {
    if (!state.enabled) return;
    if (!state.locked && !state.touch) { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { } }
    const k = e.button === 0 ? 'Mouse0' : e.button === 2 ? 'Mouse2' : 'Mouse1'; keys.add(k); pressed.add(k);
  });
  addEventListener('mouseup', e => { const k = e.button === 0 ? 'Mouse0' : e.button === 2 ? 'Mouse2' : 'Mouse1'; keys.delete(k); released.add(k); });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { state.locked = document.pointerLockElement === canvas; });
  addEventListener('mousemove', e => { if (state.locked) { state.look.x += e.movementX; state.look.y += e.movementY; } });
  // Drag-to-look when the pointer is not locked (also used as a fallback on desktop).
  let drag = null;
  canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || !state.locked) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', e => { if (drag && drag.id === e.pointerId) { state.look.x += (e.clientX - drag.x) * 1.4; state.look.y += (e.clientY - drag.y) * 1.4; drag.x = e.clientX; drag.y = e.clientY; } });
  addEventListener('pointerup', e => { if (drag?.id === e.pointerId) drag = null; });

  state.readMove = () => {
    let x = 0, y = 0;
    if (keys.has('W') || keys.has('ArrowUp')) y += 1;
    if (keys.has('S') || keys.has('ArrowDown')) y -= 1;
    if (keys.has('A') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('D') || keys.has('ArrowRight')) x += 1;
    x += state.move.x; y += state.move.y;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  };

  // Touch controls: joystick + buttons that map onto virtual keys.
  state.bindTouch = root => {
    state.touch = true; root.hidden = false;
    const stick = root.querySelector('.stick'), knob = stick.querySelector('i');
    let sid = null, cx = 0, cy = 0;
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; stick.setPointerCapture(e.pointerId); e.stopPropagation(); });
    stick.addEventListener('pointermove', e => {
      if (e.pointerId !== sid) return; let dx = e.clientX - cx, dy = e.clientY - cy; const m = 46, l = Math.hypot(dx, dy); if (l > m) { dx *= m / l; dy *= m / l; }
      knob.style.transform = `translate(${dx}px,${dy}px)`; state.move.x = dx / m; state.move.y = -dy / m;
      if (l > m * 0.92) keys.add('Shift'); else keys.delete('Shift');
    });
    const end = e => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = ''; state.move.x = state.move.y = 0; keys.delete('Shift'); };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
    root.querySelectorAll('[data-key]').forEach(b => {
      const k = b.dataset.key;
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); keys.add(k); pressed.add(k); b.classList.add('on'); });
      const up = () => { keys.delete(k); released.add(k); b.classList.remove('on'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    });
  };
  return state;
}
