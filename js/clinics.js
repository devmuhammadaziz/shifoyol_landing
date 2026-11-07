(function () {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function bindWow() {
        const track = document.getElementById('wowTrack');
        if (!track) return;
        const scenes = [...track.querySelectorAll('[data-wow]')];
        if (!scenes.length) return;

        const narrow = () => window.matchMedia('(max-width: 900px)').matches;

        const show = (index) => {
            scenes.forEach((scene, i) => {
                const on = reduce || narrow() || i === index;
                scene.classList.toggle('is-on', on);
            });
            const dots = document.querySelectorAll('[data-wow-dot]');
            dots.forEach((dot, i) => dot.classList.toggle('is-on', !reduce && !narrow() && i === index));
        };

        const update = () => {
            if (reduce || narrow()) {
                show(0);
                return;
            }
            const rect = track.getBoundingClientRect();
            const total = Math.max(track.offsetHeight - window.innerHeight, 1);
            const passed = Math.min(Math.max(-rect.top, 0), total);
            const index = Math.min(scenes.length - 1, Math.floor((passed / total) * scenes.length));
            show(index);
        };

        show(0);
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        update();
    }

    function bindFlow() {
        const root = document.getElementById('bookingFlow');
        if (!root) return;
        const shots = [...root.querySelectorAll('[data-flow]')];
        const tabs = [...root.querySelectorAll('[data-flow-tab]')];
        if (!shots.length) return;

        const show = (name) => {
            shots.forEach(shot => shot.classList.toggle('is-on', shot.getAttribute('data-flow') === name));
            tabs.forEach(tab => {
                const on = tab.getAttribute('data-flow-tab') === name;
                tab.classList.toggle('is-on', on);
                tab.setAttribute('aria-selected', on ? 'true' : 'false');
            });
        };

        tabs.forEach(tab => {
            tab.addEventListener('click', () => show(tab.getAttribute('data-flow-tab')));
        });
        show(tabs[0]?.getAttribute('data-flow-tab') || shots[0].getAttribute('data-flow'));
    }

    document.addEventListener('DOMContentLoaded', () => {
        bindWow();
        bindFlow();
    });
})();
