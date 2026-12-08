/* ============================================
   Missing Piece — JavaScript
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  // --- Navbar scroll effect ---
  const navbar = document.querySelector('.navbar');
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
  });

  // --- Mobile nav toggle ---
  const toggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');
  if (toggle) {
    toggle.addEventListener('click', () => {
      toggle.classList.toggle('open');
      navLinks.classList.toggle('open');
    });

    // Close mobile nav on link click
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        toggle.classList.remove('open');
        navLinks.classList.remove('open');
      });
    });
  }

  // --- Scroll reveal ---
  const reveals = document.querySelectorAll('.reveal');
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  reveals.forEach(el => revealObserver.observe(el));

  // --- Smooth scroll for anchor links ---
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.querySelector(anchor.getAttribute('href'));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // --- Active nav link on scroll ---
  const sections = document.querySelectorAll('section[id]');
  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY + 100;
    sections.forEach(section => {
      const top = section.offsetTop;
      const height = section.offsetHeight;
      const id = section.getAttribute('id');
      const link = document.querySelector(`.nav-links a[href="#${id}"]`);
      if (link) {
        link.classList.toggle('active', scrollY >= top && scrollY < top + height);
      }
    });
  });

  // --- Audio-only YouTube podcast players ---
  const podcastEpisodes = document.querySelectorAll('.podcast-episode[data-youtube-id]');
  if (podcastEpisodes.length > 0) {
    const formatTime = (secs) => {
      if (!Number.isFinite(secs) || secs < 0) return '0:00';
      const total = Math.floor(secs);
      const hrs = Math.floor(total / 3600);
      const mins = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const pad = (n) => String(n).padStart(2, '0');
      return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(s)}` : `${mins}:${pad(s)}`;
    };

    const controllers = [];

    const setupPlayers = () => {
      podcastEpisodes.forEach((ep) => {
        const videoId = ep.getAttribute('data-youtube-id');
        const hostDiv = ep.querySelector('.podcast-yt-host > div');
        const toggleBtn = ep.querySelector('[data-yt-toggle]');
        const iconPlay = ep.querySelector('.icon-play');
        const iconPause = ep.querySelector('.icon-pause');
        const seekBar = ep.querySelector('[data-yt-seek]');
        const progressEl = ep.querySelector('[data-yt-progress]');
        const timeEl = ep.querySelector('[data-yt-time]');
        const statusEl = ep.querySelector('[data-yt-status]');
        const durationLabel = ep.querySelector('[data-duration-label]');

        if (!videoId || !hostDiv || !toggleBtn) return;

        let player = null;
        let ready = false;
        let pendingPlay = false;
        let timer = null;

        const setPlayingUI = (playing) => {
          iconPlay.style.display = playing ? 'none' : 'block';
          iconPause.style.display = playing ? 'block' : 'none';
          toggleBtn.setAttribute('aria-label', playing ? 'Pause audio' : 'Play audio');
        };

        const updateProgress = () => {
          if (!player || !ready || typeof player.getDuration !== 'function') return;
          const dur = player.getDuration();
          const cur = player.getCurrentTime();
          if (dur > 0) {
            const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
            progressEl.style.width = `${pct}%`;
            seekBar.setAttribute('aria-valuenow', String(Math.round(pct)));
            timeEl.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
          }
        };

        const stopTimer = () => {
          if (timer) {
            clearInterval(timer);
            timer = null;
          }
        };

        const pauseOthers = () => {
          controllers.forEach((ctrl) => {
            if (ctrl !== api && ctrl.isPlaying()) {
              ctrl.pause();
            }
          });
        };

        const api = {
          isPlaying: () => ready && player && player.getPlayerState() === window.YT.PlayerState.PLAYING,
          pause: () => {
            if (ready && player) player.pauseVideo();
          },
        };
        controllers.push(api);

        const playerVars = {
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
        };
        if (window.location.protocol.startsWith('http')) {
          playerVars.origin = window.location.origin;
        }

        player = new window.YT.Player(hostDiv.id, {
          height: '200',
          width: '200',
          videoId,
          playerVars,
          events: {
            onReady: () => {
              ready = true;
              const dur = player.getDuration();
              if (dur > 0) {
                timeEl.textContent = `0:00 / ${formatTime(dur)}`;
                if (durationLabel) {
                  const mins = Math.max(1, Math.round(dur / 60));
                  durationLabel.textContent = `🎧 ${mins} min`;
                }
              }
              if (pendingPlay) {
                pendingPlay = false;
                pauseOthers();
                player.playVideo();
              }
            },
            onStateChange: (event) => {
              const YTState = window.YT.PlayerState;
              if (event.data === YTState.PLAYING) {
                setPlayingUI(true);
                if (statusEl) statusEl.textContent = 'Playing audio';
                updateProgress();
                stopTimer();
                timer = setInterval(updateProgress, 250);
              } else if (event.data === YTState.PAUSED) {
                setPlayingUI(false);
                if (statusEl) statusEl.textContent = 'Paused';
                stopTimer();
              } else if (event.data === YTState.ENDED) {
                setPlayingUI(false);
                if (statusEl) statusEl.textContent = 'Finished';
                stopTimer();
                updateProgress();
              } else if (event.data === YTState.BUFFERING) {
                if (statusEl) statusEl.textContent = 'Loading audio...';
              }
            },
            onError: () => {
              setPlayingUI(false);
              stopTimer();
              if (statusEl) statusEl.textContent = 'Unable to stream inline — use "Open on YouTube →"';
            },
          },
        });

        toggleBtn.addEventListener('click', () => {
          if (!ready) {
            pendingPlay = true;
            if (statusEl) statusEl.textContent = 'Loading audio...';
            return;
          }
          if (player.getPlayerState() === window.YT.PlayerState.PLAYING) {
            player.pauseVideo();
          } else {
            pauseOthers();
            if (statusEl) statusEl.textContent = 'Loading audio...';
            player.playVideo();
          }
        });

        const seekToFraction = (fraction) => {
          if (!ready || !player) return;
          const dur = player.getDuration();
          if (dur > 0) {
            const target = Math.min(dur, Math.max(0, dur * fraction));
            player.seekTo(target, true);
            updateProgress();
          }
        };

        seekBar.addEventListener('click', (e) => {
          const rect = seekBar.getBoundingClientRect();
          if (rect.width > 0) {
            seekToFraction((e.clientX - rect.left) / rect.width);
          }
        });

        seekBar.addEventListener('keydown', (e) => {
          if (!ready || !player) return;
          const dur = player.getDuration();
          if (dur <= 0) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            player.seekTo(Math.min(dur, player.getCurrentTime() + 10), true);
            updateProgress();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            player.seekTo(Math.max(0, player.getCurrentTime() - 10), true);
            updateProgress();
          }
        });
      });
    };

    if (window.YT && window.YT.Player) {
      setupPlayers();
    } else {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === 'function') prevReady();
        setupPlayers();
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
  }
});
