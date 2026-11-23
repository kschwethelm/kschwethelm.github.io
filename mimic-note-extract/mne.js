(function () {
  'use strict';

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function onMotionChange(listener) {
    if (motion.addEventListener) motion.addEventListener('change', listener);
    else motion.addListener(listener);
  }

  // Steps through frames 0..last while the figure is on screen and the page has focus.
  // Without JavaScript, or with reduced motion, the figure shows its final state.
  function createPlayback({ root, last, render, delay, hold }) {
    const controls = root.querySelector('.component-controls');
    const toggleButton = root.querySelector('[data-demo-toggle]');
    const replayButton = root.querySelector('[data-demo-replay]');
    let frame = last;
    let started = false;
    let playing = false;
    let userPaused = false;
    let visible = !('IntersectionObserver' in window);
    let timer = null;

    function active() {
      return playing && visible && !document.hidden;
    }

    function schedule() {
      clearTimeout(timer);
      timer = null;
      toggleButton.textContent = playing ? 'Pause' : 'Play';
      if (!active()) return;
      timer = setTimeout(() => show(frame === last ? 0 : frame + 1), frame === last ? hold : delay(frame));
    }

    function show(next) {
      frame = next;
      root.dataset.frame = String(frame);
      render(frame);
      schedule();
    }

    function replay() {
      started = true;
      playing = true;
      userPaused = false;
      show(0);
    }

    function toggle() {
      if (playing) {
        playing = false;
        userPaused = true;
        schedule();
      } else if (!started || frame === last) {
        replay();
      } else {
        playing = true;
        userPaused = false;
        schedule();
      }
    }

    root.dataset.animated = 'true';
    root.dataset.frame = String(frame);
    render(frame);
    controls.hidden = false;
    toggleButton.textContent = 'Play';
    toggleButton.addEventListener('click', toggle);
    replayButton.addEventListener('click', replay);
    document.addEventListener('visibilitychange', schedule);
    onMotionChange(() => {
      if (motion.matches && playing) toggle();
    });

    // Playback runs while any part of the figure is on screen; autostart waits until it is well inside the viewport.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        schedule();
      }).observe(root);
      new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && !started && !userPaused && !motion.matches) replay();
      }, { rootMargin: '-15% 0px -15% 0px' }).observe(root);
    } else if (!motion.matches) {
      replay();
    }
  }

  // Extraction: 0 raw note, 1 note split into sections, 2 sections extracted into method-tagged tables.
  const extractDemo = document.getElementById('extract-demo');
  if (extractDemo) {
    const extractDelays = [1800, 2800];
    createPlayback({
      root: extractDemo,
      last: 2,
      render() {},
      delay: (frame) => extractDelays[frame],
      hold: 6000,
    });
  }

  // Agent: frame 0 is the presentation, then a call frame and a result frame per tool call,
  // and the diagnosis as the last frame.
  const agentDemo = document.getElementById('agent-demo');
  if (agentDemo) {
    const calls = [...agentDemo.querySelectorAll('.agent-trace li')];
    const tools = new Map([...agentDemo.querySelectorAll('.tool[data-tool]')].map((tool) => [tool.dataset.tool, tool]));
    const last = calls.length * 2 + 1;

    createPlayback({
      root: agentDemo,
      last,
      render(frame) {
        const index = frame >= 1 && frame < last ? Math.floor((frame - 1) / 2) : -1;
        const phase = index < 0 ? (frame === last ? 'done' : 'idle') : (frame % 2 === 1 ? 'call' : 'result');
        const current = calls[index];

        agentDemo.dataset.phase = phase;
        agentDemo.dataset.done = String(frame === last);
        tools.forEach((tool) => tool.classList.remove('is-active'));
        if (current) {
          const tool = tools.get(current.dataset.tool);
          tool.classList.add('is-active');
          tool.querySelector('[data-tool-request]').textContent = current.dataset.request;
        }
        calls.forEach((call, i) => {
          const resultFrame = 2 * i + 2;
          call.classList.toggle('is-shown', frame >= resultFrame);
          call.classList.toggle('is-current', i === index && phase === 'result');
        });
      },
      delay: (frame) => (frame === 0 ? 1400 : frame % 2 === 1 ? 1300 : 1700),
      hold: 6000,
    });
  }

  // Dataset numbers count up once when they first scroll into view.
  const counters = [...document.querySelectorAll('[data-count]')];
  if (counters.length && 'IntersectionObserver' in window && !motion.matches) {
    const format = (el, value) => `${el.dataset.prefix || ''}${value}${el.dataset.suffix || ''}`;
    let finished = false;
    const finish = () => {
      finished = true;
      counters.forEach((el) => { el.textContent = format(el, el.dataset.count); });
    };
    counters.forEach((el) => {
      const label = document.createElement('span');
      label.className = 'sr-only';
      label.textContent = format(el, el.dataset.count);
      el.after(label);
      el.setAttribute('aria-hidden', 'true');
      el.textContent = format(el, 0);
    });
    window.addEventListener('beforeprint', finish);
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      const start = performance.now();
      const duration = 1400;
      (function tick(now) {
        if (finished) return;
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        counters.forEach((el) => { el.textContent = format(el, Math.round(Number(el.dataset.count) * eased)); });
        if (progress < 1) requestAnimationFrame(tick);
      })(start);
    }, { rootMargin: '-10% 0px -10% 0px' });
    observer.observe(counters[0].closest('.key-figures'));
  }
})();
